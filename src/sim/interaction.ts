import { canPlaceItem, distanceSquared, floorPosition, type Station } from './arena'
import { activePlayers, recordDish, ticketValue } from './expansion'
import type { BoardId, CookingDish, Dish, FrameInput, Ingredient, Item, MatchEvent, MatchState, PlayerId, Position } from './model'
import { CHOP_TICKS, COOK_TICKS, FLOOR_TICKS, HZ, isDish, MENU, PLAYERS, REACH, READY_TICKS, TICKET_TICKS } from './rules'
import { ASSEMBLY, assemblyQuality, chopQuality, COOKS, combineQuality, crackPhase, CUTS, finishPrep, flightPosition,
  hasSabotage, isVoyage, missPrep, onCrack, perfectCook, stationsFor, stealAttempt, throwCargo, useSabotage, useUltimate, voyageMenu } from './voyage'
import { campaignTicketAllowed } from './voyage-campaign'
import { partyInstruction } from './party'
import { activeFire, offerCarry, putOutFire, respawn } from './voyage-hazards'

type Action =
  | { kind: 'rack', ingredient: Ingredient }
  | { kind: 'pickup', itemId: number }
  | { kind: 'drop', position: Position }
  | { kind: 'chop', board: BoardId }
  | { kind: 'prep', station: string, result: Item }
  | { kind: 'timing', lead?: number }
  | { kind: 'assemble', station: string, dish: Dish }
  | { kind: 'collect', station: string, dish: Dish }
  | { kind: 'unpack', station: string }
  | { kind: 'catch' }
  | { kind: 'throw', x: number, y: number }
  | { kind: 'unlock' | 'crate' | 'sabotage' | 'ultimate' | 'trashBox' }
  | { kind: 'carry' | 'fire' | 'steal' }
  | { kind: 'rescue', player: PlayerId }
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
      if (station.id.startsWith('voyage-') && !voyageMenu(state).includes('burger')) return null
      return held ? null : {
        ...target, priority: 2, label: 'Ambil bahan', action: { kind: 'rack', ingredient: station.ingredient },
      }
    case 'board':
      if (!held) return null
      if (isVoyage(state)) {
        const result = held === 'fish' && !voyageMenu(state).includes('sushi') ? undefined : CUTS[held]
        const busy = PLAYERS.some(id => state.voyage!.prep[id]?.station === station.id)
        if (!result || busy) return { ...target, label: 'Talenan', message: busy ? 'Talenan sedang dipakai' : 'Bahan ini tidak perlu dipotong' }
        return { ...target, label: 'Mulai potong', lock: station.id, action: { kind: 'prep', station: station.id, result } }
      }
      if (held !== 'cucumber' && held !== 'shrimp') return { ...target, label: 'Talenan', message: 'Bahan ini tidak perlu dipotong' }
      if (PLAYERS.some(id => state.chefs[id].chopping?.board === station.board)) {
        return { ...target, label: 'Talenan dipakai', message: 'Talenan sedang dipakai' }
      }
      return { ...target, label: 'Potong', lock: station.id, action: { kind: 'chop', board: station.board } }
    case 'stove': {
      const stove = state.stove
      if (activeFire(state)) return { ...target, label: 'Padamkan', action: { kind: 'fire' }, lock: 'fire' }
      if (stove.kind === 'occupied' && stove.owner !== player && state.expansion?.settings.mode !== 'coop'
        && state.expansion?.settings.mode !== 'duet' && state.expansion?.settings.mode !== 'campaign') {
        return { ...target, label: 'Kompor · P' + stove.owner, message: 'Kompor dipakai P' + stove.owner }
      }
      if (stove.kind === 'occupied') {
        if (held) return { ...target, label: 'Kompor terisi', message: 'Kosongkan tangan dulu' }
        if (state.tick < stove.readyAt) {
          const wait = Math.ceil((stove.readyAt - state.tick) / HZ)
          return { ...target, label: 'Tunggu ' + wait + ' dtk', message: 'Masih dimasak' }
        }
        return { ...target, label: perfectCook(state) ? '★ Angkat' : 'Angkat', lock: 'stove', action: { kind: 'lift', dish: stove.dish } }
      }
      if (!held) return null
      const dish = isVoyage(state) ? COOKS[held] : held === 'fish' ? 'grilledFish' : held === 'skeweredShrimp' ? 'shrimpSatay' : undefined
      if (dish) {
        const chaos = state.expansion?.chaos
        if (chaos?.kind === 'stove' && state.tick >= chaos.starts && state.tick < chaos.until) {
          return { ...target, label: 'Kompor rusak', message: 'Tunggu kompor diperbaiki' }
        }
        return { ...target, label: 'Masak', lock: 'stove', action: { kind: 'cook', dish } }
      }
      return { ...target, label: 'Kompor', message: held === 'shrimp' ? 'Potong udang dulu' : 'Bahan ini tidak perlu dimasak' }
    }
    case 'serve': {
      if (!held) return null
      if (!isDish(held)) return { ...target, label: 'Loket saji', message: 'Selesaikan resep dulu' }
      if (isVoyage(state) && !voyageMenu(state).includes(held)) return { ...target, label: 'Tiket belum ada', message: 'Sajikan sesuai tiket aktif' }
      if (!campaignTicketAllowed(state, held, state.chefs[player].quality?.cooks ?? 0, player)) {
        return { ...target, label: 'Bantu pasangan', message: 'Bagikan tugas pada pesanan terakhir' }
      }
      const remaining = Math.ceil(((state.opensAt[held] ?? 0) - state.tick) / HZ)
      if (remaining > 0) {
        const label = 'Tiket buka dalam ' + remaining + ' dtk'
        return { ...target, label, message: label }
      }
      const label = state.expansion?.phase === 'decider' ? 'Saji penentu' : 'Saji +' + ticketValue(state, player, held).points
      return { ...target, label, lock: 'ticket-' + held, action: { kind: 'serve', dish: held } }
    }
    case 'trash':
      return held ? { ...target, label: 'Buang', action: { kind: 'discard' } } : null
    case 'assembly': {
      if (state.expansion?.settings.mode === 'duel' && !station.id.endsWith(player === (state.round % 2 ? 1 : 2) ? 'left' : 'right')) return null
      const assembly = state.voyage?.assembly[station.id]
      const busy = PLAYERS.some(id => state.voyage?.prep[id]?.station === station.id)
      if (busy) return { ...target, label: 'Meja dipakai', message: 'Tunggu proses selesai' }
      const candidates = voyageMenu(state).filter(entry => held && ASSEMBLY[entry]?.parts.includes(held))
      const dish = assembly?.dish ?? candidates[station.id.endsWith('right') && candidates.length > 1 ? 1 : 0]
      const recipe = dish && ASSEMBLY[dish]
      if (!dish || !recipe) return null
      if (held && recipe.parts.includes(held) && !assembly?.parts.some(part => part.item === held)) {
        return { ...target, label: 'Tambah · ' + MENU[dish].name, lock: station.id + '-' + held,
          action: { kind: 'assemble', station: station.id, dish } }
      }
      if (!held && assembly?.parts.length === recipe.parts.length) {
        const action: Action = recipe.label === 'Susun' ? { kind: 'collect', station: station.id, dish }
          : { kind: 'prep', station: station.id, result: recipe.result }
        return { ...target, label: recipe.label === 'Susun' ? 'Ambil ' + MENU[dish].name : recipe.label, lock: station.id, action }
      }
      return { ...target, label: 'Meja susun', message: 'Lengkapi komponen ' + MENU[dish].name }
    }
  }
}

export function chooseTarget(state: MatchState, player: PlayerId): Target | null {
  const chef = state.chefs[player]
  if (state.voyage?.falls[player]) return null
  if (state.party) return { id: 'party', label: partyInstruction(state, player), position: chef.position,
    priority: 0, message: partyInstruction(state, player) }
  const dash = state.expansion?.effects[player].dash
  if (chef.chopping || (dash && state.tick < dash.until)) return null
  const nearby: Target[] = []
  const peer = player === 1 ? 2 : 1
  const rescue = state.voyage?.falls[peer]
  if (rescue && distanceSquared(chef.position, rescue.position) <= REACH ** 2) {
    return { id: 'rescue', position: rescue.position, label: 'Tolong Koki ' + peer, priority: -5, action: { kind: 'rescue', player: peer } }
  }
  const carry = state.voyage?.carry
  if (carry && !carry.delivered && !chef.held && distanceSquared(chef.position, carry.at) <= 1.5 ** 2) {
    return { id: 'carry', position: carry.at, label: carry.moving ? 'Turunkan peti' : 'Angkat bersama', priority: -2, action: { kind: 'carry' } }
  }
  const duel = state.voyage?.effects[player]
  const timing = { id: 'self', position: chef.position, priority: -4 }
  if (duel && duel.trapped > state.tick) return { ...timing, label: 'Bebaskan', action: { kind: 'unlock' } }
  if (duel?.box) return { ...timing, label: 'Gunakan ' + duel.box, action: { kind: 'sabotage' } }
  const crate = state.voyage?.crate
  if (crate && !chef.held && state.tick >= crate.appears && state.tick < crate.until
    && distanceSquared(chef.position, crate.position) <= REACH ** 2) {
    nearby.push({ id: 'crate', position: crate.position, label: 'Ambil peti', priority: -1, lock: 'crate', action: { kind: 'crate' } })
  }
  const stations = stationsFor(state)
  const prep = state.voyage?.prep[player]
  const tool = prep && stations.find(station => station.id === prep.station)
  if (prep && tool && distanceSquared(chef.position, tool.position) <= REACH ** 2) {
    const target = { id: prep.station, position: tool.position, priority: -2 }
    return prep.automatic ? { ...target, label: 'Mengolah…', message: 'Tunggu sebentar' }
      : { ...target, label: 'Tepatkan!', action: { kind: 'timing' } }
  }
  if (!chef.held && state.voyage?.flights.some(flight => distanceSquared(chef.position, flightPosition(flight, state.tick + 18)) <= 2.25)) {
    nearby.push({ id: 'catch', position: chef.position, label: 'Tangkap', priority: -1, action: { kind: 'catch' } })
  }
  for (const station of stations) {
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
    const opponent = state.chefs[peer]
    if (duel && hasSabotage(state) && duel.stealReady <= state.tick && opponent.held && !isDish(opponent.held)
      && distanceSquared(chef.position, opponent.position) <= 1) {
      nearby.push({ id: 'steal', label: 'Rebut', position: opponent.position, priority: 3, action: { kind: 'steal' } })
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
  if (!chef.held && state.voyage) {
    const station = stationsFor(state).find(tool => tool.kind === 'assembly' && distanceSquared(tool.position, chef.position) <= REACH ** 2
      && state.voyage!.assembly[tool.id]?.parts.length && !PLAYERS.some(id => state.voyage!.prep[id]?.station === tool.id))
    if (station) return { ...target, action: { kind: 'unpack', station: station.id }, lock: station.id }
  }
  if (!chef.held) return { ...target, message: 'Tangan kosong' }
  if ((crackPhase(state) === 'active' && onCrack(position)) || !canPlaceItem(position, state.floor, stationsFor(state))) {
    return { ...target, message: 'Tidak ada tempat aman' }
  }
  return { ...target, action: { kind: 'drop', position }, lock: id }
}

export function hasDropAction(state: MatchState, player: PlayerId) {
  return Boolean(state.chefs[player].held || state.voyage?.effects[player].box || 'action' in chooseDrop(state, player))
}

export function resolveInteractions(state: MatchState, input: FrameInput, events: MatchEvent[],
  expected?: Partial<Record<PlayerId, ActionHint | null>>) {
  const requests = PLAYERS.map((player): { action: Action, lock?: string } | { message: string } | null => {
    if (!activePlayers(state).includes(player)) return null
    const controls = input[player]
    if (state.voyage?.falls[player]) return null
    const dash = state.expansion?.effects[player].dash
    if (dash && state.tick < dash.until) {
      return expected && (controls.interactPressed || controls.dropPressed) ? { message: 'Sedang dash' } : null
    }
    if (state.chefs[player].chopping) {
      return expected && (controls.interactPressed || controls.dropPressed) ? { message: 'Masih memotong' } : null
    }
    const effect = state.voyage?.effects[player]
    if (effect && effect.trapped > state.tick && !controls.interactPressed) return null
    if (state.voyage?.prep[player] && !controls.interactPressed && (controls.dropPressed || controls.throwDirection || controls.ultimatePressed)) {
      return { message: 'Selesaikan proses atau tinggalkan alat' }
    }
    if (controls.ultimatePressed && isVoyage(state)) return { action: { kind: 'ultimate' } }
    if (controls.interactPressed) {
      const target = chooseTarget(state, player)
      const hint = actionHint(target)
      const prediction = expected?.[player]
      if (prediction !== undefined && (prediction?.id !== hint?.id || prediction?.kind !== hint?.kind)) {
        return { message: 'Sasaran berubah. Coba lagi' }
      }
      if (target && 'action' in target && target.action.kind === 'timing') {
        return { ...target, action: { ...target.action, lead: controls.timingLead } }
      }
      return target ?? { message: 'Dekati bahan atau stasiun' }
    }
    if (controls.throwDirection && isVoyage(state)) {
      const { horizontal: x, vertical: y } = controls.throwDirection
      return { action: { kind: 'throw', x: x + 2 * y, y: -x + 2 * y } }
    }
    if (controls.dropPressed && effect?.box) return { action: { kind: 'trashBox' } }
    return controls.dropPressed ? chooseDrop(state, player) : null
  })
  const [first, second] = requests
  const conflict = first && 'action' in first && first.lock
    && second && 'action' in second && first.lock === second.lock
  const winner = state.priority
  if (conflict) state.priority = winner === 1 ? 2 : 1

  const order: readonly PlayerId[] = state.voyage ? [winner, winner === 1 ? 2 : 1] : PLAYERS
  for (const player of order) {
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
    case 'carry':
      offerCarry(state, player)
      break
    case 'fire':
      putOutFire(state, player, events)
      break
    case 'rescue':
      respawn(state, action.player, events)
      break
    case 'steal':
      stealAttempt(state, player, events)
      break
    case 'unlock': {
      const target = state.voyage!.effects[player]
      if (++target.taps >= 2) target.trapped = state.tick
      break
    }
    case 'crate':
      state.voyage!.effects[player].box = state.voyage!.crate!.kind
      state.voyage!.crate = null
      break
    case 'sabotage':
      useSabotage(state, player, events)
      break
    case 'ultimate':
      useUltimate(state, player, events)
      break
    case 'trashBox':
      state.voyage!.effects[player].box = undefined
      break
    case 'rack':
      chef.held = action.ingredient
      chef.quality = undefined
      events.push({ kind: 'pickedUp', player })
      break
    case 'pickup': {
      const index = state.floor.findIndex(item => item.id === action.itemId)
      const [item] = state.floor.splice(index, 1)
      chef.held = item.item
      chef.quality = item.quality
      if (item.quality?.wave && !item.quality.alreadyRescued && state.voyage?.campaign) {
        state.voyage.campaign.rescuedCargo++
        chef.quality = { ...item.quality, alreadyRescued: true }
      }
      events.push({ kind: 'pickedUp', player })
      break
    }
    case 'drop':
      if (!chef.held) return
      state.floor.push({
        id: state.nextItemId++, item: chef.held, position: action.position,
        expiresAt: state.tick + FLOOR_TICKS, quality: chef.quality,
      })
      chef.held = null
      chef.quality = undefined
      events.push({ kind: 'dropped', player })
      break
    case 'discard':
      chef.held = null
      chef.quality = undefined
      if (state.voyage?.campaign) state.voyage.campaign.discarded++
      events.push({ kind: 'discarded', player })
      break
    case 'chop':
      chef.chopping = { board: action.board, finishAt: state.tick + CHOP_TICKS }
      break
    case 'prep':
      state.voyage!.prep[player] = { station: action.station, result: action.result, starts: state.tick + 18, misses: 0, automatic: false }
      break
    case 'timing': {
      const prep = state.voyage!.prep[player]!
      const elapsed = state.tick - prep.starts - (action.lead ?? 0)
      if (elapsed < 0) {
        events.push({ kind: 'rejected', player, message: 'Tunggu indikator mulai' })
        break
      }
      const stars = chopQuality(elapsed, state.expansion?.settings.relaxed === true)
      if (stars === 1) missPrep(state, player, events)
      else finishPrep(state, player, stars, events)
      break
    }
    case 'assemble': {
      const tables = state.voyage!.assembly
      const entry = tables[action.station] ??= { dish: action.dish, parts: [] }
      if (!chef.held || entry.dish !== action.dish) {
        events.push({ kind: 'rejected', player, message: 'Meja sedang menyiapkan resep lain' })
        break
      }
      entry.parts.push({ item: chef.held, quality: chef.quality })
      chef.held = null
      chef.quality = undefined
      break
    }
    case 'collect': {
      const table = state.voyage!.assembly[action.station]!
      chef.held = ASSEMBLY[action.dish]!.result
      chef.quality = assemblyQuality(table, player)
      delete state.voyage!.assembly[action.station]
      break
    }
    case 'unpack': {
      const assembly = state.voyage!.assembly[action.station]!
      const cargo = assembly.parts.pop()!
      chef.held = cargo.item
      chef.quality = cargo.quality
      if (!assembly.parts.length) delete state.voyage!.assembly[action.station]
      break
    }
    case 'catch':
      state.voyage!.catches[player] = state.tick + HZ / 2
      break
    case 'throw':
      if (!throwCargo(state, player, action.x, action.y, events)) {
        events.push({ kind: 'rejected', player, message: 'Pegang bahan dan bidik dulu' })
      }
      break
    case 'cook': {
      const bonus = state.expansion?.effects[player]
      const haste = (state.voyage?.effects[player].haste ?? 0) > state.tick
      const duration = Math.max(COOK_TICKS / 2, Math.round((bonus?.pan ? COOK_TICKS / 2 : COOK_TICKS) * (haste ? .7 : 1)))
      if (bonus) bonus.pan = false
      state.stove = {
        kind: 'occupied', owner: player, dish: action.dish,
        readyAt: state.tick + duration, burnAt: state.tick + duration + READY_TICKS,
        ...(isVoyage(state) ? { quality: combineQuality(chef.quality, 3, player) } : {}),
      }
      chef.held = null
      chef.quality = undefined
      events.push({ kind: 'cooking', player })
      break
    }
    case 'lift': {
      if (isVoyage(state) && state.stove.kind === 'occupied') {
        const perfect = perfectCook(state)
        chef.quality = combineQuality(state.stove.quality, perfect ? 3 : 2, player)
        if (perfect) {
          state.expansion!.effects[player].dashReady = state.tick
          events.push({ kind: 'special', player, message: 'Sempurna! Dash siap' })
        }
      }
      chef.held = action.dish
      state.stove = { kind: 'empty' }
      events.push({ kind: 'pickedUp', player })
      break
    }
    case 'serve':
      recordDish(state, player, action.dish, events)
      chef.held = null
      chef.quality = undefined
      break
  }
}
