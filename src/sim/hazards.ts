import { canPlaceItem, COLUMNS, distanceSquared, floorPosition, HATCH, ROWS } from './arena'
import { POWERS, type Power } from './catalog'
import { activePlayers, dashEnabled, randomIndex, type Expansion } from './expansion'
import type { FloorItem, FrameInput, MatchEvent, MatchState, PlayerId, Position } from './model'
import { moveAxis } from './movement'
import { CHEF_SPEED, EPSILON, HALF_BODY, HALF_ITEM, HZ, REACH, ROUND_TICKS } from './rules'
import { crackPhase, hasSabotage, isFever, isVoyage, onCrack, stationsFor } from './voyage'
import { waveAt } from './wave'

const mapDuration = { pirate: 2, frozen: 4, volcano: 4, ghost: 3, space: 4, beach: 2 }
const zero = (): Position => ({ x: 0, y: 0 })
const powerTimes = [8, 26, 44, 62, 80, 98].map(second => second * HZ)

export function mapWave(state: MatchState, tick = state.tick) {
  const exp = state.expansion
  if (!exp || exp.phase !== 'regular') return null
  return waveAt(state.round, tick, mapDuration[exp.settings.map] * HZ)
}

export function heatAreas(index: number) {
  return [{ x: 4, y: index % 2 ? 6 : 3 }, { x: 11, y: index % 2 ? 6 : 3 }]
}
export function beachRows(state: MatchState, index: number) {
  return (index + (state.round % 2 ? 0 : 1)) % 2 ? [4, 7] : [1, 4]
}
function inside(position: Position, center: Position, half: number) {
  return Math.abs(position.x - center.x) < half && Math.abs(position.y - center.y) < half
}

export function hotAt(state: MatchState, position: Position, wave = mapWave(state)) {
  return state.expansion?.settings.map === 'volcano' && wave?.phase === 'tilt'
    && heatAreas(wave.index).some(center => inside(position, center, 1))
}

function powerAvailable(state: MatchState, position: Position) {
  const wave = mapWave(state)
  const [low, high] = beachRows(state, wave?.index ?? 0)
  const beachHazard = state.expansion?.settings.map === 'beach' && wave?.phase === 'tilt' && position.y >= low && position.y < high
  return canPlaceItem(position, state.floor) && !hotAt(state, position, wave) && !beachHazard
    && distanceSquared(position, HATCH) > 0.1
    && !activePlayers(state).some(id => distanceSquared(position, state.chefs[id].position) < 0.64)
}

function powerPosition(state: MatchState, exp: Expansion) {
  const candidates = Array.from({ length: 35 }, (_, index) => ({ x: 4.5 + index % 7, y: 2.5 + Math.floor(index / 7) }))
    .filter(position => powerAvailable(state, position))
  return candidates.length ? candidates[randomIndex(exp, candidates.length)] : undefined
}
export function schedulePower(state: MatchState, exp: Expansion) {
  if (!exp.settings.arcade) return
  const tick = state.tick
  if (exp.power?.until && exp.power.until <= tick) exp.power = null
  const index = powerTimes.indexOf((tick + HZ) % ROUND_TICKS)
  if (index >= 0) {
    const position = powerPosition(state, exp)
    if (position) exp.power = { kind: exp.powerOrder[index], position, appears: tick + HZ, until: tick + 9 * HZ }
  }
  const power = exp.power
  if (power?.appears !== tick || powerAvailable(state, power.position)) return
  const alternate = powerPosition(state, exp)
  if (alternate) power.position = alternate
  else exp.power = null
}

export function applyPower(state: MatchState, player: PlayerId, power: Power) {
  const exp = state.expansion!
  const effect = exp.effects[player]
  switch (power) {
    case 'pan': effect.pan = true; break
    case 'double': effect.double = true; break
    case 'boots': effect.boots = state.tick + 5 * HZ; break
    case 'magnet': effect.magnet = state.tick + 6 * HZ; break
    case 'shield': effect.shield = state.tick + 8 * HZ; break
    case 'ice': {
      if (exp.settings.mode === 'coop' || exp.settings.mode === 'duet' || exp.settings.mode === 'practice') {
        if (state.stove.kind === 'occupied' && state.stove.readyAt <= state.tick) state.stove.burnAt += 4 * HZ
        else exp.freezeCook = true
      } else {
        const target = player === 1 ? 2 : 1
        exp.ice = { target, position: floorPosition(state.chefs[target].position),
          starts: state.tick + 45, until: state.tick + 45 + 4 * HZ }
      }
      break
    }
  }
}
export function pickPower(state: MatchState, exp: Expansion, events: MatchEvent[]) {
  const power = exp.power
  if (!power || state.tick < power.appears) return
  const players = activePlayers(state).filter(id => inside(state.chefs[id].position, power.position, 0.5))
  if (!players.length) return
  const player = players.length === 1 ? players[0] : state.priority
  if (players.length === 2) state.priority = player === 1 ? 2 : 1
  applyPower(state, player, power.kind)
  events.push({ kind: 'special', player, message: POWERS[power.kind].name })
  exp.power = null
}

function activeHazards(state: MatchState, exp: Expansion, player: PlayerId) {
  const { tick } = state
  const pos = state.chefs[player].position
  const wave = mapWave(state)
  const tilt = wave?.phase === 'tilt'
  const map = exp.settings.map
  const [low, high] = beachRows(state, wave?.index ?? 0)
  const storm = exp.chaos
  const ice = exp.ice
  return [
    { id: 'ice-' + ice?.starts, active: ice?.target === player && tick >= ice.starts && tick < ice.until && inside(pos, ice.position, 1.5) },
    { id: 'frozen', active: map === 'frozen' && (tilt || Math.floor(pos.y) === 2 || Math.floor(pos.y) === 5) },
    { id: 'heat-' + wave?.tick, active: hotAt(state, pos, wave) },
    { id: 'beach-' + wave?.tick, active: map === 'beach' && tilt && pos.y >= low && pos.y < high },
    { id: 'storm-' + storm?.starts, active: storm?.kind === 'storm' && tick >= storm.starts && tick < storm.until },
  ].filter(hazard => hazard.active).map(hazard => hazard.id)
}

export function moveExpandedChef(state: MatchState, player: PlayerId, controls: FrameInput[PlayerId], predict = false) {
  const exp = state.expansion!
  const chef = state.chefs[player]
  const effect = exp.effects[player]
  const duel = state.voyage?.effects[player]
  if ((duel && duel.trapped > state.tick) || state.voyage?.falls[player]) return
  if (chef.chopping) {
    effect.drift = zero()
    return
  }
  const { horizontal, vertical } = controls
  const xAxis = isVoyage(state) ? horizontal + vertical * 2 : horizontal
  const yAxis = isVoyage(state) ? -horizontal + vertical * 2 : vertical
  const mag = Math.hypot(xAxis, yAxis)
  const tick = state.tick
  const carry = state.voyage?.carry?.moving
  if (controls.dashPressed && !controls.interactPressed && !controls.dropPressed && !carry
    && dashEnabled(state) && mag && tick >= effect.dashReady) {
    effect.dash = { velocity: { x: xAxis / mag / 6, y: yAxis / mag / 6 }, until: tick + 9 }
    const rush = duel && tick < duel.rush && duel.dashes > 0
    if (rush) duel.dashes--
    effect.dashReady = tick + (rush && duel.dashes ? 0.4 : isFever(state) ? 2 : 5) * HZ
    effect.drift = zero()
  }
  if (effect.dash && tick >= effect.dash.until) effect.dash = null
  const hazards = exp.phase === 'regular' ? activeHazards(state, exp, player) : []
  effect.blocked = effect.blocked.filter(id => hazards.includes(id))
  const hit = hazards.find(id => !effect.blocked.includes(id))
  if (hit && effect.shield > tick) {
    effect.shield = 0
    effect.blocked.push(hit)
  }
  const applies = (prefix: string) => hazards.some(id => id.startsWith(prefix) && !effect.blocked.includes(id))
  const wave = mapWave(state)
  const push = applies('beach') ? wave!.direction : applies('storm') ? exp.chaos!.direction * 0.8 : 0
  const speed = (carry ? CHEF_SPEED * .65 : effect.boots > tick ? 5.2 : CHEF_SPEED)
    * (applies('heat') ? 0.6 : 1) * (duel && duel.slow > tick ? .65 : 1)
  const desired = mag ? { x: xAxis * speed / mag, y: yAxis * speed / mag } : zero()
  if (applies('ice') || applies('frozen')) {
    const change = (from: number, to: number) => from + Math.sign(to - from) * Math.min(Math.abs(to - from), speed / 21)
    effect.drift = { x: change(effect.drift.x, desired.x), y: change(effect.drift.y, desired.y) }
  } else effect.drift = desired
  const from = { ...chef.position }
  const dx = effect.dash?.velocity.x ?? ((effect.drift.x + push) / HZ)
  const dy = effect.dash?.velocity.y ?? (effect.drift.y / HZ)
  const stations = stationsFor(state)
  moveAxis(chef.position, 'x', dx, HALF_BODY, stations)
  moveAxis(chef.position, 'y', dy, HALF_BODY, stations)
  if (crackPhase(state) === 'active' && onCrack(chef.position)) {
    chef.position.x = from.x < 7.5 ? 7 - HALF_BODY : 8 + HALF_BODY
  }
  const hitX = Math.abs(chef.position.x - from.x - dx) > EPSILON
  const hitY = Math.abs(chef.position.y - from.y - dy) > EPSILON
  if (hitX) effect.drift.x = 0
  if (hitY) effect.drift.y = 0
  if (effect.dash && (hitX || hitY)) effect.dash.until = tick + 1
  if (!predict && effect.dash && hasSabotage(state)) {
    const peer = player === 1 ? 2 : 1
    const target = state.chefs[peer]
    const guard = state.voyage!.effects[peer]
    if (guard.shield <= tick && distanceSquared(chef.position, target.position) < .58 ** 2) {
      const speed = Math.hypot(dx, dy)
      if (speed) {
        const landing = { ...target.position }
        moveAxis(landing, 'x', dx / speed, HALF_BODY, stations)
        moveAxis(landing, 'y', dy / speed, HALF_BODY, stations)
        if (crackPhase(state) !== 'active' || !onCrack(landing)) target.position = landing
        guard.shield = tick + 3 * HZ
      }
    }
  }
}

function slide(state: MatchState, item: FloorItem, axis: 'x' | 'y', distance: number) {
  if (!distance) return false
  const from = item.position[axis]
  const other = axis === 'x' ? 'y' : 'x'
  const direction = Math.sign(distance)
  moveAxis(item.position, axis, distance, HALF_ITEM, stationsFor(state))
  for (const peer of state.floor) {
    if (item === peer || Math.abs(item.position[other] - peer.position[other]) >= 2 * HALF_ITEM - EPSILON) continue
    const max = peer.position[axis] * direction - 2 * HALF_ITEM
    if (peer.position[axis] * direction > from * direction && item.position[axis] * direction > max) {
      item.position[axis] = Math.max(from * direction, max) * direction
    }
  }
  return Math.abs(item.position[axis] - from - distance) > EPSILON
}

function magnetClaims(state: MatchState, exp: Expansion) {
  const claims = new Map<number, PlayerId>()
  const reserved = new Set<PlayerId>()
  const wave = mapWave(state)
  const [low, high] = beachRows(state, wave?.index ?? 0)
  const spin = exp.chaos?.kind === 'spin' && state.tick >= exp.chaos.starts && state.tick < exp.chaos.until
  for (const item of state.floor) {
    const owner = exp.magnetOwners[item.id]
    if (owner && exp.effects[owner].magnet > state.tick && distanceSquared(state.chefs[owner].position, item.position) <= 9) {
      claims.set(item.id, owner)
      reserved.add(owner)
    }
  }
  for (const player of activePlayers(state)) {
    if (reserved.has(player) || exp.effects[player].magnet <= state.tick) continue
    const pos = state.chefs[player].position
    const nearest = state.floor.filter(item => distanceSquared(pos, item.position) <= 9
      && (spin || (wave?.phase === 'tilt' && (exp.settings.map !== 'beach' || (item.position.y >= low && item.position.y < high)))))
      .sort((a, b) => distanceSquared(pos, a.position) - distanceSquared(pos, b.position) || a.id - b.id)[0]
    if (!nearest) continue
    const other = claims.get(nearest.id)
    if (!other) claims.set(nearest.id, player)
    else {
      const held = exp.magnetOwners[nearest.id]
      const diff = distanceSquared(pos, nearest.position) - distanceSquared(state.chefs[other].position, nearest.position)
      claims.set(nearest.id, held ?? (Math.abs(diff) <= EPSILON ? state.priority : diff < 0 ? player : other))
    }
  }
  exp.magnetOwners = Object.fromEntries(claims)
  return claims
}

export function mirrorGhostItems(state: MatchState) {
  if (state.expansion?.settings.map !== 'ghost' || mapWave(state)?.tick !== state.tick) return
  const occupied = state.floor.filter(item => item.expiresAt > state.tick).map(item => ({ ...item, position: { ...item.position } }))
  for (const item of [...state.floor].sort((a, b) => a.id - b.id)) {
    if (item.expiresAt <= state.tick) continue
    const destination = { x: COLUMNS - item.position.x, y: item.position.y }
    if (!canPlaceItem(destination, occupied)) continue
    item.position = destination
    occupied.push({ ...item })
  }
}

export function moveExpandedItems(state: MatchState, exp: Expansion) {
  const wave = mapWave(state)
  const active = wave?.phase === 'tilt' ? wave : null
  const map = exp.settings.map
  const chaos = exp.chaos
  const spinning = chaos?.kind === 'spin' && state.tick >= chaos.starts && state.tick < chaos.until
  const claims = magnetClaims(state, exp)
  const rotation = spinning ? Math.floor((state.tick - chaos.starts) / 45) : 0
  const axis = spinning ? rotation % 2 ? 'y' : 'x' : map === 'space' && (active?.index ?? 0) % 2 ? 'y' : 'x'
  const direction = spinning ? chaos.direction * (rotation < 2 ? 1 : -1) : active?.direction ?? 1
  for (const id of Object.keys(exp.floats).map(Number)) {
    if (!active || !state.floor.some(item => item.id === id)) delete exp.floats[id]
  }
  for (const item of [...state.floor].sort((a, b) => (b.position[axis] - a.position[axis]) * direction)) {
    const magnet = claims.get(item.id)
    if (magnet) {
      const target = state.chefs[magnet].position
      const x = target.x - item.position.x, y = target.y - item.position.y
      const length = Math.hypot(x, y)
      const amount = Math.max(0, Math.min(4 / HZ, length - REACH))
      if (amount) {
        slide(state, item, 'x', x / length * amount)
        slide(state, item, 'y', y / length * amount)
      }
    } else if (spinning) slide(state, item, axis, direction * 2 / HZ)
    else if (active && map === 'space') {
      const flight = exp.floats[item.id] ??= { wave: active.tick, direction, bounced: false, stopped: false }
      if (!flight.stopped && slide(state, item, axis, flight.direction * 1.5 / HZ)) {
        const atWall = item.position[axis] <= HALF_ITEM + EPSILON
          || item.position[axis] >= (axis === 'x' ? COLUMNS : ROWS) - HALF_ITEM - EPSILON
        if (atWall && !flight.bounced) {
          flight.direction *= -1
          flight.bounced = true
        } else flight.stopped = true
      }
    } else if (active && state.tick < active.tick + 2 * HZ) {
      const [low, high] = beachRows(state, active.index)
      if (map !== 'beach' || (item.position.y >= low && item.position.y < high)) slide(state, item, 'x', direction * 3 / HZ)
    }
  }
}

export function resetMotion(state: MatchState) {
  const exp = state.expansion
  if (exp) for (const effect of Object.values(exp.effects)) effect.drift = zero()
}
