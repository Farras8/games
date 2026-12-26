import { canPlaceItem, distanceSquared, floorPosition, STATIONS, type Station } from './arena'
import { activePlayers, recordDish, ticketValue } from './expansion'
import type { BoardId, CookingDish, Dish, FrameInput, Ingredient, MatchEvent, MatchState, PlayerId, Position } from './model'
import { CHOP_TICKS, COOK_TICKS, FLOOR_TICKS, HZ, isDish, MENU, PLAYERS, REACH, READY_TICKS, TICKET_TICKS } from './rules'

type Action =
  | { kind: 'rack', ingredient: Ingredient }
  | { kind: 'pickup', itemId: number }
  | { kind: 'drop', position: Position }
  | { kind: 'chop', board: BoardId }
  | { kind: 'cook', dish: CookingDish }
  | { kind: 'lift', dish: CookingDish }
  | { kind: 'serve', dish: Dish }
  | { kind: 'discard' }

type Target = {
  id: string
  position: Position
  label: string
  priority: number
} & ({ action: Action, lock?: string } | { message: string })

export type ActionHint = { id: string, kind: Action['kind'] }

export function actionHint(target: Target | null): ActionHint | null {
  return target && 'action' in target ? { id: target.id, kind: target.action.kind } : null
}

function stationTarget(state: MatchState, player: PlayerId, station: Station): Target | null {
  const held = state.chefs[player].held
  const target = { id: station.id, position: station.position, priority: 1 }
  switch (station.kind) {
    case 'rack':
      if (state.expansion?.phase === 'decider' && station.ingredient !== 'cucumber') return null
      return held ? null : {
        ...target, priority: 2, label: 'Ambil bahan', action: { kind: 'rack', ingredient: station.ingredient },
      }
    case 'board':
      if (!held) return null
      if (held !== 'cucumber' && held !== 'shrimp') return { ...target, label: 'Talenan', message: 'Bahan ini tidak perlu dipotong' }
      if (PLAYERS.some(id => state.chefs[id].chopping?.board === station.board)) {
        return { ...target, label: 'Talenan dipakai', message: 'Talenan sedang dipakai' }
      }
      return { ...target, label: 'Potong', lock: station.id, action: { kind: 'chop', board: station.board } }
    case 'stove': {
      const stove = state.stove
      if (stove.kind === 'occupied' && stove.owner !== player && state.expansion?.settings.mode !== 'coop') {
        return { ...target, label: 'Kompor · P' + stove.owner, message: 'Kompor dipakai P' + stove.owner }
      }
      if (stove.kind === 'occupied') {
        if (held) return { ...target, label: 'Kompor terisi', message: 'Kosongkan tangan dulu' }
        if (state.tick < stove.readyAt) {
          const wait = Math.ceil((stove.readyAt - state.tick) / HZ)
          return { ...target, label: 'Tunggu ' + wait + ' dtk', message: 'Masih dimasak' }
        }
        return { ...target, label: 'Angkat', lock: 'stove', action: { kind: 'lift', dish: stove.dish } }
      }
      if (!held) return null
      if (held === 'fish' || held === 'skeweredShrimp') {
        const chaos = state.expansion?.chaos
        if (chaos?.kind === 'stove' && state.tick >= chaos.starts && state.tick < chaos.until) {
          return { ...target, label: 'Kompor rusak', message: 'Tunggu kompor diperbaiki' }
        }
        return { ...target, label: 'Masak', lock: 'stove', action: { kind: 'cook', dish: held === 'fish' ? 'grilledFish' : 'shrimpSatay' } }
      }
      return { ...target, label: 'Kompor', message: held === 'shrimp' ? 'Potong udang dulu' : 'Bahan ini tidak perlu dimasak' }
    }
    case 'serve': {
      if (!held) return null
      if (!isDish(held)) return { ...target, label: 'Loket saji', message: 'Selesaikan resep dulu' }
      const remaining = Math.ceil((state.opensAt[held] - state.tick) / HZ)
      if (remaining > 0) {
        const label = 'Tiket buka dalam ' + remaining + ' dtk'
        return { ...target, label, message: label }
      }
      const label = state.expansion?.phase === 'decider' ? 'Saji penentu' : 'Saji +' + ticketValue(state, player, held).points
      return { ...target, label, lock: 'ticket-' + held, action: { kind: 'serve', dish: held } }
    }
    case 'trash':
      return held ? { ...target, label: 'Buang', action: { kind: 'discard' } } : null
  }
}

export function chooseTarget(state: MatchState, player: PlayerId): Target | null {
  const chef = state.chefs[player]
  const dash = state.expansion?.effects[player].dash
  if (chef.chopping || (dash && state.tick < dash.until)) return null
  const nearby: Target[] = []
  for (const station of STATIONS) {
    if (distanceSquared(chef.position, station.position) > REACH ** 2) continue
    const target = stationTarget(state, player, station)
    if (target) nearby.push(target)
  }
  if (!chef.held) {
    for (const item of state.floor) {
      if (item.expiresAt <= state.tick || distanceSquared(chef.position, item.position) > REACH ** 2) continue
      nearby.push({
        id: 'floor-' + item.id, label: 'Pungut', position: item.position, priority: 0,
        lock: 'pickup-' + item.id, action: { kind: 'pickup', itemId: item.id },
      })
    }
  }
  nearby.sort((a, b) => {
    const aValid = 'action' in a
    const bValid = 'action' in b
    return Number(bValid) - Number(aValid)
      || (aValid && bValid ? a.priority - b.priority : 0)
      || distanceSquared(chef.position, a.position) - distanceSquared(chef.position, b.position)
      || a.id.localeCompare(b.id)
  })
  return nearby[0] ?? null
}

function chooseDrop(state: MatchState, player: PlayerId): Target {
  const chef = state.chefs[player]
  const position = floorPosition(chef.position)
  const id = 'drop-' + position.x + '-' + position.y
  const target = { id, position, label: 'Taruh', priority: 0 }
  if (!chef.held) return { ...target, message: 'Tangan kosong' }
  if (!canPlaceItem(position, state.floor)) return { ...target, message: 'Lantai penuh' }
  return { ...target, action: { kind: 'drop', position }, lock: id }
}

export function resolveInteractions(state: MatchState, input: FrameInput, events: MatchEvent[],
  expected?: Partial<Record<PlayerId, ActionHint | null>>) {
  const requests = PLAYERS.map(player => {
    if (!activePlayers(state).includes(player)) return null
    const controls = input[player]
    const dash = state.expansion?.effects[player].dash
    if (dash && state.tick < dash.until) {
      return expected && (controls.interactPressed || controls.dropPressed) ? { message: 'Sedang dash' } : null
    }
    if (state.chefs[player].chopping) {
      return expected && (controls.interactPressed || controls.dropPressed) ? { message: 'Masih memotong' } : null
    }
    if (controls.interactPressed) {
      const target = chooseTarget(state, player)
      const hint = actionHint(target)
      const prediction = expected?.[player]
      if (prediction !== undefined && (prediction?.id !== hint?.id || prediction?.kind !== hint?.kind)) {
        return { message: 'Sasaran berubah. Coba lagi' }
      }
      return target ?? { message: 'Dekati bahan atau stasiun' }
    }
    return controls.dropPressed ? chooseDrop(state, player) : null
  })
  const [first, second] = requests
  const conflict = first && 'action' in first && first.lock
    && second && 'action' in second && first.lock === second.lock
  const winner = state.priority
  if (conflict) state.priority = winner === 1 ? 2 : 1

  for (const player of PLAYERS) {
    const request = requests[player - 1]
    if (!request) continue
    if (conflict && player !== winner) {
      events.push({ kind: 'rejected', player, message: 'P' + winner + ' lebih dulu!' })
    } else if ('message' in request) {
      events.push({ kind: 'rejected', player, message: request.message })
    } else {
      applyAction(state, player, request.action, events)
    }
  }
}

function applyAction(state: MatchState, player: PlayerId, action: Action, events: MatchEvent[]) {
  const chef = state.chefs[player]
  switch (action.kind) {
    case 'rack':
      chef.held = action.ingredient
      events.push({ kind: 'pickedUp', player })
      break
    case 'pickup': {
      const index = state.floor.findIndex(item => item.id === action.itemId)
      const [item] = state.floor.splice(index, 1)
      chef.held = item.item
      events.push({ kind: 'pickedUp', player })
      break
    }
    case 'drop':
      if (!chef.held) return
      state.floor.push({
        id: state.nextItemId++, item: chef.held, position: action.position,
        expiresAt: state.tick + FLOOR_TICKS,
      })
      chef.held = null
      events.push({ kind: 'dropped', player })
      break
    case 'discard':
      chef.held = null
      events.push({ kind: 'discarded', player })
      break
    case 'chop':
      chef.chopping = { board: action.board, finishAt: state.tick + CHOP_TICKS }
      break
    case 'cook': {
      const bonus = state.expansion?.effects[player]
      const duration = bonus?.pan ? COOK_TICKS / 2 : COOK_TICKS
      if (bonus) bonus.pan = false
      state.stove = {
        kind: 'occupied', owner: player, dish: action.dish,
        readyAt: state.tick + duration, burnAt: state.tick + duration + READY_TICKS,
      }
      chef.held = null
      events.push({ kind: 'cooking', player })
      break
    }
    case 'lift':
      chef.held = action.dish
      state.stove = { kind: 'empty' }
      events.push({ kind: 'pickedUp', player })
      break
    case 'serve':
      chef.held = null
      recordDish(state, player, action.dish, events)
      break
  }
}
