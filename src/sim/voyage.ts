import { canPlaceItem, COLUMNS, distanceSquared, floorPosition, ROWS, STATIONS, type Station } from './arena'
import type { CookingDish, Dish, FoodQuality, Ingredient, Item, MatchEvent, MatchState, PlayerId, Position } from './model'
import type { Profile } from './catalog'
import { FLOOR_TICKS, HZ, isDish, ITEMS, PLAYERS, REACH, ROUND_TICKS } from './rules'
import { campaignActive, campaignLevel, campaignMenu, type CampaignState } from './voyage-campaign'

export type Cargo = { item: Item, quality?: FoodQuality }
type Flight = Cargo & { id: number, owner: PlayerId, from: Position, to: Position, start: number, end: number }
type Prep = { station: string, result: Item, starts: number, misses: number, automatic: boolean }
type Assembly = { dish: Dish, parts: Cargo[] }
type Recipe = { parts: readonly Item[], result: Item, label: string }

export const DUET_MENU = ['pickle', 'grilledFish', 'burger'] as const
export const ASSEMBLY: Partial<Record<Dish, Recipe>> = {
  burger: { parts: ['bun', 'beefCooked', 'lettuceCut'], result: 'burger', label: 'Susun' },
  sushi: { parts: ['rice', 'fishCut', 'seaweed'], result: 'sushi', label: 'Gulung' },
  pizza: { parts: ['dough', 'cheese', 'tomatoCut'], result: 'pizzaReady', label: 'Susun' },
  friedRice: { parts: ['rice', 'egg', 'chickenCut'], result: 'riceReady', label: 'Campur' },
  fruitIce: { parts: ['fruitCut', 'milk', 'ice'], result: 'fruitIce', label: 'Campur' },
  seafood: { parts: ['shrimpSatay', 'grilledFish', 'squidCooked'], result: 'seafood', label: 'Susun' },
}

export const CUTS: Partial<Record<Item, Item>> = {
  cucumber: 'pickle', shrimp: 'skeweredShrimp', lettuce: 'lettuceCut', fish: 'fishCut',
  tomato: 'tomatoCut', chicken: 'chickenCut', fruit: 'fruitCut',
}

export const COOKS: Partial<Record<Item, CookingDish>> = {
  fish: 'grilledFish', skeweredShrimp: 'shrimpSatay', beef: 'beefCooked', squid: 'squidCooked',
  pizzaReady: 'pizza', riceReady: 'friedRice',
}

export const isVoyage = (state: MatchState) => Boolean(state.voyage
  && (state.expansion?.phase === 'regular' || (state.expansion?.phase === 'done' && !state.expansion.deciding)))
export const isFever = (state: MatchState) => isVoyage(state)
  && (state.expansion?.settings.mode === 'duet' || state.expansion?.settings.mode === 'duel')
  && state.tick >= 100 * HZ && state.tick < ROUND_TICKS

export const ABILITIES = ['Captain Chef · Captain’s Order', 'Ninja Chef · Shadow Dash', 'Magic Chef · Food Summon',
  'Pirate Chef · Plunder', 'Robot Chef · Auto Cook', 'Frost Chef · Frozen Deck', 'Fire Chef · Flame Master']
export const SABOTAGE = ['Banana Peel', 'Tomato Bomb', 'Baby Octopus', 'Super Chili',
  'Food Magnet', 'Swap Potion', 'Seagull', 'Bubble Trap'] as const
type Sabotage = typeof SABOTAGE[number]
const sabotageIcons = ['🍌', '🍅', '🐙', '🌶️', '🧲', '🌀', '🐦', '🫧']
export const sabotageIcon = (item: Sabotage) => sabotageIcons[SABOTAGE.indexOf(item)]
const other = (player: PlayerId): PlayerId => player === 1 ? 2 : 1
export const hasSabotage = (state: MatchState) => isVoyage(state) && state.expansion?.settings.mode === 'duel'
  && state.expansion.settings.sabotage === true
export const hasUltimate = (state: MatchState) => isVoyage(state) && ((state.expansion?.settings.mode === 'duel'
  && state.expansion.settings.ultimate !== false) || (state.expansion?.settings.mode === 'campaign' && (state.expansion.settings.level ?? 0) >= 10))
export const teamKitchen = (state: MatchState) => ['coop', 'duet', 'campaign'].includes(state.expansion?.settings.mode ?? '')

export function voyageMenu(state: MatchState): readonly Dish[] {
  if (state.party) return []
  if (campaignActive(state)) return campaignMenu(state)
  if (!isVoyage(state)) return ['pickle', 'grilledFish', 'shrimpSatay']
  return state.tick >= 20 * HZ || state.expansion?.settings.mode === 'practice' ? DUET_MENU : DUET_MENU.slice(0, 2)
}

const rack = (ingredient: Ingredient, x: number, y: number): Station =>
  ({ kind: 'rack', ingredient, position: { x, y }, id: 'voyage-' + ingredient })
export const VOYAGE_STATIONS: readonly Station[] = [
  rack('bun', 14.5, 3.5), rack('beef', 0.5, 3.5), rack('lettuce', 14.5, 6.5),
  { id: 'assembly-left', kind: 'assembly', position: { x: 5.5, y: 3.5 } },
  { id: 'assembly-right', kind: 'assembly', position: { x: 9.5, y: 3.5 } },
]
const duetStations = [...STATIONS.filter(station => station.kind !== 'rack' || station.ingredient !== 'shrimp'), ...VOYAGE_STATIONS]
const recipes: Record<Dish, readonly Ingredient[]> = {
  pickle: ['cucumber'], grilledFish: ['fish'], shrimpSatay: ['shrimp'], burger: ['bun', 'beef', 'lettuce'],
  sushi: ['rice', 'fish', 'seaweed'], pizza: ['dough', 'cheese', 'tomato'], friedRice: ['rice', 'egg', 'chicken'],
  fruitIce: ['fruit', 'milk', 'ice'], seafood: ['shrimp', 'fish', 'squid'],
}
const campaignStations = new Map<string, readonly Station[]>()
export function stationsFor(state: MatchState): readonly Station[] {
  if (state.party) return []
  if (!isVoyage(state)) return STATIONS
  if (!campaignActive(state)) return duetStations
  const menu = campaignMenu(state)
  const ingredients = [...new Set(menu.flatMap(dish => recipes[dish]))]
  const key = ingredients.join(',')
  const prior = campaignStations.get(key)
  if (prior) return prior
  const racks = ingredients.map((ingredient, index) => {
    const x = index % 2 ? 14.5 : 0.5
    const y = 1.5 + Math.floor(index / 2) * 1.15
    return { ...rack(ingredient, x, y), id: 'campaign-' + ingredient + '-' + index }
  })
  const stations = [...STATIONS.filter(station => station.kind !== 'rack'), ...racks,
    ...VOYAGE_STATIONS.filter(station => station.kind === 'assembly')]
  campaignStations.set(key, stations)
  return stations
}

export function createVoyage(profiles?: Record<PlayerId, Profile>, campaign?: CampaignState) {
  const effects = () => ({ meter: 0, ready: 0, slow: 0, trapped: 0, taps: 0, shield: 0, haste: 0, rush: 0, dashes: 0,
    box: undefined as Sabotage | undefined, stealReady: 0, stealing: 0 })
  return {
    campaign,
    prep: {} as Partial<Record<PlayerId, Prep>>, assembly: {} as Record<string, Assembly | undefined>,
    catches: { 1: 0, 2: 0 }, flights: [] as Flight[], caught: { 1: 0, 2: 0 },
    abilities: { 1: profiles?.[1].ability ?? 0, 2: profiles?.[2].ability ?? 1 },
    effects: { 1: effects(), 2: effects() },
    crate: null as { kind: Sabotage, position: Position, appears: number, until: number } | null,
    trap: null as { by: PlayerId, position: Position, until: number } | null,
    threat: null as { by: PlayerId, tick: number, kind: 'Swap Potion' | 'Seagull' } | null,
    hazard: null as { kind: 'holes' | 'fire' | 'tentacle' | 'cannon' | 'flood', at: Position, starts: number, ends: number, hit: PlayerId[] } | null,
    carry: null as { at: Position, destination: Position, ready: Partial<Record<PlayerId, number>>, delivered: boolean, drops: number, moving: boolean } | null,
    falls: {} as Partial<Record<PlayerId, { position: Position, until: number }>>,
  }
}
export type VoyageState = ReturnType<typeof createVoyage>

export function combineQuality(previous: FoodQuality | undefined, stars: FoodQuality['stars'], player: PlayerId): FoodQuality {
  return { stars: Math.min(previous?.stars ?? 3, stars) as FoodQuality['stars'], cooks: (previous?.cooks ?? 0) | (1 << (player - 1)) }
}

export function chopQuality(elapsed: number, relaxed: boolean): FoodQuality['stars'] {
  if (elapsed >= (relaxed ? 21 : 27) && elapsed < (relaxed ? 51 : 45)) return 3
  return elapsed >= 12 && elapsed < (relaxed ? 66 : 60) ? 2 : 1
}

export function perfectCook(state: MatchState) {
  return isVoyage(state) && state.stove.kind === 'occupied' && state.tick >= state.stove.readyAt
    && state.tick < state.stove.readyAt + (state.expansion?.settings.relaxed ? 1.5 : 1) * HZ
}

export function finishPrep(state: MatchState, player: PlayerId, stars: FoodQuality['stars'], events: MatchEvent[]) {
  const voyage = state.voyage!
  const prep = voyage.prep[player]!
  const chef = state.chefs[player]
  if (!chef.held) {
    const assembly = voyage.assembly[prep.station]
    if (!assembly) {
      delete voyage.prep[player]
      return
    }
    chef.quality = assemblyQuality(assembly, player)
    delete voyage.assembly[prep.station]
  }
  chef.held = prep.result
  chef.quality = combineQuality(chef.quality, prep.misses ? Math.min(stars, 2) as 1 | 2 : stars, player)
  delete voyage.prep[player]
  events.push({ kind: 'special', player, message: stars === 3 && !prep.misses ? 'Sempurna!' : 'Selesai mengolah' })
}

export function assemblyQuality(assembly: Assembly, player: PlayerId) {
  return assembly.parts.reduce((quality, part) => ({
    stars: Math.min(quality.stars, part.quality?.stars ?? 3) as FoodQuality['stars'],
    cooks: quality.cooks | (part.quality?.cooks ?? 0),
  }), combineQuality(undefined, 3, player))
}

export function crackPhase(state: MatchState) {
  if (!isVoyage(state) || state.party || state.expansion?.settings.mode === 'practice') return null
  if (campaignActive(state) && campaignLevel(state).hazard !== 'crack') return null
  if (state.tick >= 45 * HZ && state.tick < 48 * HZ) return 'warning'
  return state.tick >= 48 * HZ && state.tick < 54 * HZ ? 'active' : null
}

export function onCrack(position: Position) {
  return position.x >= 7 && position.x < 8 && position.y >= 2 && position.y < 7
}

export function flightPosition(flight: Flight, tick: number) {
  const fraction = Math.min(1, Math.max(0, (tick - flight.start) / (flight.end - flight.start)))
  return { x: flight.from.x + (flight.to.x - flight.from.x) * fraction,
    y: flight.from.y + (flight.to.y - flight.from.y) * fraction }
}

export function throwDestination(state: MatchState, player: PlayerId, x: number, y: number) {
  const length = Math.hypot(x, y)
  const from = state.chefs[player].position
  if (!length) return from
  const stations = stationsFor(state)
  let end = from
  for (let distance = 0.25; distance <= 4; distance += 0.25) {
    const next = { x: from.x + distance * x / length, y: from.y + distance * y / length }
    if (stations.some(station => (station.kind === 'rack' || station.kind === 'stove' || station.kind === 'serve')
      && Math.abs(station.position.x - next.x) < .45 && Math.abs(station.position.y - next.y) < .45)) break
    end = next
  }
  return end
}

export function throwCargo(state: MatchState, player: PlayerId, x: number, y: number, events: MatchEvent[]) {
  const chef = state.chefs[player]
  if (!chef.held || !state.voyage || !Math.hypot(x, y)) return false
  const from = { ...chef.position }
  const to = throwDestination(state, player, x, y)
  const distance = Math.hypot(to.x - from.x, to.y - from.y)
  if (distance < .5) return false
  state.voyage.flights.push({ id: state.nextItemId++, owner: player, item: chef.held, quality: chef.quality, from, to,
    start: state.tick, end: state.tick + Math.round(distance * HZ / 8) })
  chef.held = null
  chef.quality = undefined
  events.push({ kind: 'special', player, message: 'Oper!' })
  return true
}

export function updateVoyage(state: MatchState, events: MatchEvent[], stations: readonly Station[]) {
  const voyage = state.voyage!
  if (state.expansion?.settings.mode === 'practice' && state.tick % (8 * HZ) === 5 * HZ) {
    voyage.flights.push({ id: state.nextItemId++, owner: 2, item: 'bun', from: { x: 11.5, y: 5.5 }, to: { x: 7.5, y: 5.5 },
      start: state.tick, end: state.tick + HZ / 2 })
    events.push({ kind: 'special', player: 1, message: 'Latihan tangkap di tengah dek' })
  }
  for (const player of PLAYERS) {
    const prep = voyage.prep[player]
    if (!prep) continue
    const station = stations.find(target => target.id === prep.station)
    if (!station || distanceSquared(station.position, state.chefs[player].position) > REACH ** 2) {
      delete voyage.prep[player]
    } else if (prep.automatic && state.tick >= prep.starts + 48) finishPrep(state, player, 1, events)
    else if (!prep.automatic && state.tick >= prep.starts + 78) missPrep(state, player, events)
  }

  voyage.flights = voyage.flights.filter(flight => {
    const position = flightPosition(flight, state.tick)
    const order: PlayerId[] = [state.priority, state.priority === 1 ? 2 : 1]
    const eligible = order.filter(player => voyage.catches[player] > state.tick && !state.chefs[player].held
      && distanceSquared(state.chefs[player].position, position) <= 0.9 ** 2)
    const catcher = eligible[0]
    if (catcher) {
      if (eligible.length === 2) state.priority = eligible[1]
      const chef = state.chefs[catcher]
      chef.held = flight.item
      chef.quality = flight.quality
      voyage.catches[catcher] = 0
      voyage.caught[catcher]++
      if (voyage.campaign && crackPhase(state) === 'active') voyage.campaign.caughtOnCrack++
      events.push({ kind: 'special', player: catcher, message: 'Tertangkap! ' + ITEMS[flight.item].name })
      return false
    }
    if (state.tick < flight.end) return true
    const tile = floorPosition(position)
    if (tile.x < 0 || tile.x >= COLUMNS || tile.y < 0 || tile.y >= ROWS || (crackPhase(state) === 'active' && onCrack(tile))) return false
    const landing = [tile, { x: tile.x - 1, y: tile.y }, { x: tile.x + 1, y: tile.y },
      { x: tile.x, y: tile.y - 1 }, { x: tile.x, y: tile.y + 1 }].find(place =>
      (crackPhase(state) !== 'active' || !onCrack(place)) && canPlaceItem(place, state.floor, stations))
    if (landing) {
      state.floor.push({ id: flight.id, item: flight.item, quality: flight.quality, position: landing, expiresAt: state.tick + FLOOR_TICKS })
    } else {
      events.push({ kind: 'special', player: flight.owner, message: 'Tempat mendarat penuh' })
    }
    return false
  })
  updateSabotage(state, events, stations)
  if (campaignActive(state) && state.expansion?.settings.level === 4) captainParrot(state, events, stations)
}

function captainParrot(state: MatchState, events: MatchEvent[], stations: readonly Station[]) {
  const voyage = state.voyage!
  if (voyage.campaign?.phase !== 1 || voyage.threat) {
    const warning = voyage.threat
    if (!warning || state.tick < warning.tick) return
    voyage.threat = null
    const chef = state.chefs[other(warning.by)]
    if (!chef.held || isDish(chef.held) || voyage.prep[other(warning.by)]) return
    const position = { x: 7.5, y: 2.5 }
    if (!canPlaceItem(position, state.floor, stations)) return
    state.floor.push({ id: state.nextItemId++, item: chef.held, quality: chef.quality, position, expiresAt: state.tick + FLOOR_TICKS })
    chef.held = null
    chef.quality = undefined
    voyage.campaign!.thefts++
    events.push({ kind: 'special', player: other(warning.by), message: 'Kapten Paruh mengambil bahan' })
    return
  }
  if (state.tick % (12 * HZ) === 0) {
    const target = PLAYERS.find(player => state.chefs[player].held && !isDish(state.chefs[player].held!))
    if (target) voyage.threat = { by: other(target), kind: 'Seagull', tick: state.tick + 72 }
  }
}

export function missPrep(state: MatchState, player: PlayerId, events: MatchEvent[]) {
  const prep = state.voyage!.prep[player]!
  prep.misses++
  prep.starts = state.tick + (prep.misses >= 2 ? 0 : 18)
  prep.automatic = prep.misses >= 2
  events.push({ kind: 'special', player, message: prep.automatic ? 'Bantuan memasak' : 'Coba lagi' })
}

function hinder(state: MatchState, by: PlayerId, effect: 'slow' | 'trapped', ticks: number) {
  const target = state.voyage!.effects[other(by)]
  if (target.shield > state.tick) return false
  target[effect] = state.tick + ticks
  target.shield = state.tick + ticks + 3 * HZ
  target.taps = 0
  return true
}

function updateSabotage(state: MatchState, events: MatchEvent[], stations: readonly Station[]) {
  if (!hasSabotage(state)) return
  const voyage = state.voyage!
  for (const player of PLAYERS) {
    const effect = voyage.effects[player]
    if (!effect.stealing || effect.stealing > state.tick) continue
    effect.stealing = 0
    const chef = state.chefs[player]
    const target = state.chefs[other(player)]
    if (chef.held || effect.box || !target.held || isDish(target.held) || voyage.prep[other(player)]
      || distanceSquared(chef.position, target.position) > 1 || !hinder(state, player, 'slow', 12)) continue
    chef.held = target.held
    chef.quality = target.quality
    target.held = null
    target.quality = undefined
    events.push({ kind: 'special', player, message: 'Bahan direbut' })
  }
  const second = state.tick / HZ
  if (second >= 16 && second < 110 && (second + 2) % 18 === 0) {
    const index = (Math.floor(second / 18) + state.expansion!.seed % SABOTAGE.length) % SABOTAGE.length
    voyage.crate = { kind: SABOTAGE[index], position: { x: 7.5, y: 2.5 }, appears: state.tick + 2 * HZ, until: state.tick + 10 * HZ }
  }
  if (voyage.crate && voyage.crate.until <= state.tick) voyage.crate = null
  const trap = voyage.trap
  if (trap) {
    if (state.tick >= trap.until) voyage.trap = null
    else if (distanceSquared(state.chefs[other(trap.by)].position, trap.position) < .64) {
      hinder(state, trap.by, 'slow', 42)
      voyage.trap = null
    }
  }
  const threat = voyage.threat
  if (!threat || state.tick < threat.tick) return
  voyage.threat = null
  const from = state.chefs[threat.by]
  const peer = state.chefs[other(threat.by)]
  if (voyage.effects[other(threat.by)].shield > state.tick) return
  if (threat.kind === 'Swap Potion') {
    if (voyage.prep[1] || voyage.prep[2] || crackPhase(state) === 'active') return
    ;[from.position, peer.position] = [peer.position, from.position]
    hinder(state, threat.by, 'slow', 18)
  } else if (peer.held && !isDish(peer.held) && !voyage.prep[other(threat.by)]) {
    const center = { x: 7.5, y: 2.5 }
    if (!canPlaceItem(center, state.floor, stations) || crackPhase(state) === 'active') return
    state.floor.push({ id: state.nextItemId++, item: peer.held, quality: peer.quality, position: center, expiresAt: state.tick + FLOOR_TICKS })
    peer.held = null
    peer.quality = undefined
    hinder(state, threat.by, 'slow', 12)
    events.push({ kind: 'special', player: other(threat.by), message: 'Camar menjatuhkan bahan ke dek' })
  }
}

export function stealAttempt(state: MatchState, player: PlayerId, events: MatchEvent[]) {
  const effect = state.voyage!.effects[player]
  if (!hasSabotage(state) || effect.stealReady > state.tick) return
  effect.stealing = state.tick + 36
  effect.stealReady = state.tick + 12 * HZ
  events.push({ kind: 'special', player: other(player), message: 'Lawan mau merebut bahanmu!' })
}

export function useSabotage(state: MatchState, player: PlayerId, events: MatchEvent[]) {
  const voyage = state.voyage!
  const effect = voyage.effects[player]
  const item = effect.box
  if (!item) return
  const chef = state.chefs[player]
  const peer = state.chefs[other(player)]
  const near = distanceSquared(chef.position, peer.position) <= 9
  let success = true
  switch (item) {
    case 'Banana Peel':
      voyage.trap = { by: player, position: floorPosition(chef.position), until: state.tick + 6 * HZ }
      break
    case 'Tomato Bomb':
    case 'Baby Octopus':
    case 'Super Chili':
    case 'Bubble Trap':
      success = near && hinder(state, player, item === 'Bubble Trap' ? 'trapped' : 'slow',
        item === 'Tomato Bomb' ? 90 : item === 'Super Chili' ? 36 : 120)
      break
    case 'Food Magnet': {
      const items = state.floor.filter(entry => distanceSquared(chef.position, entry.position) <= 9)
        .sort((a, b) => distanceSquared(chef.position, a.position) - distanceSquared(chef.position, b.position) || a.id - b.id)
      const nearest = items[0]
      success = Boolean(nearest && !chef.held)
      if (nearest && success) {
        chef.held = nearest.item
        chef.quality = nearest.quality
        state.floor = state.floor.filter(entry => entry !== nearest)
      }
      break
    }
    case 'Swap Potion':
    case 'Seagull':
      success = !voyage.threat
      if (success) voyage.threat = { by: player, kind: item, tick: state.tick + (item === 'Seagull' ? 72 : HZ) }
      break
  }
  if (success) effect.box = undefined
  events.push(success ? { kind: 'special', player, message: item } : { kind: 'rejected', player, message: 'Sasaran belum tersedia' })
}

export function useUltimate(state: MatchState, player: PlayerId, events: MatchEvent[]) {
  const voyage = state.voyage!
  const effect = voyage.effects[player]
  if (!hasUltimate(state) || effect.meter < 100 || effect.ready > state.tick) return
  const ability = voyage.abilities[player]
  const chef = state.chefs[player]
  const peer = state.chefs[other(player)]
  const stove = state.stove
  const owned = stove.kind === 'occupied' && (stove.owner === player || teamKitchen(state))
  let success = true
  switch (ability) {
    case 0: effect.haste = state.tick + 6 * HZ; break
    case 1:
      effect.rush = state.tick + 5 * HZ
      effect.dashes = 3
      state.expansion!.effects[player].dashReady = state.tick
      break
    case 2:
    case 3: {
      if (chef.held || effect.box) { success = false; break }
      const steal = ability === 3 && hasSabotage(state) && peer.held && !isDish(peer.held)
        && !voyage.prep[other(player)] && voyage.effects[other(player)].shield <= state.tick
        && distanceSquared(chef.position, peer.position) <= 4
      if (steal) {
        chef.held = peer.held
        chef.quality = peer.quality
        peer.held = null
        peer.quality = undefined
        hinder(state, player, 'slow', 12)
      } else if (ability === 3 && hasSabotage(state)) success = false
      else chef.held = voyageMenu(state).includes('burger') ? 'beef' : 'fish'
      break
    }
    case 4:
      success = owned && !chef.held && !effect.box
      if (success && stove.kind === 'occupied') {
        chef.held = stove.dish
        chef.quality = combineQuality(stove.quality, 2, player)
        state.stove = { kind: 'empty' }
      }
      break
    case 5:
      if (hasSabotage(state)) success = distanceSquared(chef.position, peer.position) <= 2.25 && hinder(state, player, 'slow', 180)
      else {
        success = owned && stove.kind === 'occupied' && !stove.extended
        if (success && stove.kind === 'occupied') {
          stove.burnAt += 4 * HZ
          stove.extended = true
        }
      }
      break
    case 6:
      success = owned && stove.kind === 'occupied' && stove.readyAt > state.tick
      if (success && stove.kind === 'occupied') {
        stove.readyAt = state.tick
        stove.burnAt = state.tick + 3 * HZ
      }
      break
  }
  if (!success) {
    events.push({ kind: 'rejected', player, message: 'Syarat Ultimate belum terpenuhi' })
    return
  }
  effect.meter = 0
  effect.ready = state.tick + 15 * HZ
  events.push({ kind: 'special', player, message: ABILITIES[ability].split(' · ')[1] })
}
