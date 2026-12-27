import { canPlaceItem, distanceSquared, floorPosition } from './arena'
import type { FrameInput, MatchEvent, MatchState, PlayerId } from './model'
import { FLOOR_TICKS, HZ, PLAYERS } from './rules'
import { stationsFor } from './voyage'
import { campaignActive, campaignLevel } from './voyage-campaign'

const STOVE = { x: 7.5, y: 4.5 }
const opposite = (player: PlayerId): PlayerId => player === 1 ? 2 : 1

export function respawn(state: MatchState, player: PlayerId, events: MatchEvent[]) {
  const voyage = state.voyage!
  const fall = voyage.falls[player]
  if (!fall) return
  state.chefs[player].position = { x: fall.position.x < 7.5 ? 4.5 : 10.5, y: 5.5 }
  voyage.effects[player].shield = state.tick + 2 * HZ
  delete voyage.falls[player]
  events.push({ kind: 'special', message: 'Kembali ke dek', player })
}

export function offerCarry(state: MatchState, player: PlayerId) {
  const carry = state.voyage?.carry
  if (!carry || carry.delivered) return
  if (carry.moving) {
    carry.ready = {}
    carry.drops++
    carry.moving = false
    return
  }
  carry.ready[player] = state.tick + 2 * HZ
  if ((carry.ready[opposite(player)] ?? -1) > state.tick) carry.moving = true
}

export function activeFire(state: MatchState) {
  const hazard = state.voyage?.hazard
  return hazard?.kind === 'fire' && state.tick >= hazard.starts && state.tick < hazard.ends
}

export function putOutFire(state: MatchState, player: PlayerId, events: MatchEvent[]) {
  if (!activeFire(state)) return
  state.voyage!.hazard = null
  state.voyage!.campaign!.fires++
  events.push({ kind: 'special', player, message: 'Api padam!' })
}

function handleCarry(state: MatchState, input: FrameInput, events: MatchEvent[]) {
  const carry = state.voyage!.carry
  if (!carry?.moving || carry.delivered) return
  if (PLAYERS.some(player => distanceSquared(state.chefs[player].position, carry.at) > 1.65 ** 2)) {
    carry.ready = {}
    carry.moving = false
    carry.drops++
    return
  }
  const sameX = input[1].horizontal === input[2].horizontal ? input[1].horizontal : 0
  const sameY = input[1].vertical === input[2].vertical ? input[1].vertical : 0
  const x = sameX + 2 * sameY
  const y = -sameX + 2 * sameY
  const length = Math.hypot(x, y)
  if (!length) return
  const speed = .0433 / length
  carry.at.x = Math.max(1, Math.min(14, carry.at.x + x * speed))
  carry.at.y = Math.max(1, Math.min(8, carry.at.y + y * speed))
  if (distanceSquared(carry.at, carry.destination) <= .65 ** 2) {
    carry.delivered = true
    carry.moving = false
    events.push({ kind: 'special', message: 'Peti sampai!' })
  }
}

export function updateCampaignHazards(state: MatchState, input: FrameInput, events: MatchEvent[]) {
  if (!campaignActive(state)) return
  const voyage = state.voyage!
  const progress = voyage.campaign!
  const level = campaignLevel(state)
  const type = level.hazard
  const firePhase = type === 'fire' && level.phases && progress.phase === 1 && progress.startedFires === 0
  if (type && type !== 'crack' && !voyage.hazard
    && (firePhase || state.tick === 24 * HZ || state.tick === 58 * HZ || (level.phases && state.tick === 94 * HZ))) {
    const at = type === 'fire' ? STOVE : state.tick % (24 * HZ) === 0 ? { x: 6.5, y: 5.5 } : { x: 8.5, y: 2.5 }
    voyage.hazard = { kind: type, at, starts: state.tick + 2 * HZ, ends: state.tick + (type === 'fire' ? 7 : 6) * HZ, hit: [] }
    if (type === 'fire') progress.startedFires++
  }
  for (const player of PLAYERS) {
    const fall = voyage.falls[player]
    if (fall && state.tick >= fall.until) respawn(state, player, events)
  }
  const hazard = voyage.hazard
  if (hazard && state.tick >= hazard.ends) voyage.hazard = null
  if (activeFire(state) && state.stove.kind === 'occupied') {
    state.stove.readyAt += Number(state.tick <= state.stove.readyAt)
    state.stove.burnAt++
  }
  if (hazard && hazard.kind !== 'fire' && state.tick >= hazard.starts && state.tick < hazard.ends) {
    const radius = hazard.kind === 'flood' ? 2.7 : hazard.kind === 'cannon' ? 1.25 : 1.05
    for (const player of PLAYERS) {
      const chef = state.chefs[player]
      if (hazard.hit.includes(player) || voyage.effects[player].shield > state.tick
        || distanceSquared(chef.position, hazard.at) > radius ** 2) continue
      hazard.hit.push(player)
      progress.hits++
      if (hazard.kind === 'holes') {
        voyage.falls[player] = { position: { ...chef.position }, until: state.tick + 5 * HZ }
        delete voyage.prep[player]
        const position = floorPosition({ x: chef.position.x < 7.5 ? 4.5 : 10.5, y: 5.5 })
        if (chef.held && canPlaceItem(position, state.floor, stationsFor(state))) {
          state.floor.push({ id: state.nextItemId++, item: chef.held, quality: chef.quality, position, expiresAt: state.tick + FLOOR_TICKS })
        }
        chef.held = null
        chef.quality = undefined
        events.push({ kind: 'special', player, message: 'Koki jatuh! Dekati untuk menolong' })
      } else {
        voyage.effects[player].slow = state.tick + HZ
        if (hazard.kind === 'tentacle' && chef.held) {
          const position = floorPosition({ x: chef.position.x + (chef.position.x < 7.5 ? 1 : -1), y: chef.position.y + 1 })
          if (canPlaceItem(position, state.floor, stationsFor(state))) {
            state.floor.push({ id: state.nextItemId++, item: chef.held, quality: chef.quality, position, expiresAt: state.tick + FLOOR_TICKS })
            chef.held = null
            chef.quality = undefined
            delete voyage.prep[player]
          }
        }
      }
    }
  }
  handleCarry(state, input, events)
}
