import { CHAOS, POWERS, type Chaos, type Power, type Settings } from './catalog'
import type { Dish, MatchEvent, MatchState, PlayerId, Position } from './model'
import { DISHES, HZ, MENU, ROUND_TICKS, TICKET_TICKS } from './rules'
import { hasUltimate, isFever, isVoyage, voyageMenu } from './voyage'
import { campaignActive, campaignLevel, campaignServed } from './voyage-campaign'
import { waveAt } from './wave'

type Combo = { count: number, last: number }
type ChefEffects = {
  dash: { velocity: Position, until: number } | null
  dashReady: number
  boots: number
  magnet: number
  shield: number
  blocked: string[]
  pan: boolean
  double: boolean
  drift: Position
  emote: { id: number, at: number } | null
}
export type Transaction = { id: number, tick: number, player: PlayerId, dish: Dish, base: number, multiplier: number,
  source: 'captain' | 'double' | null, combo: number, quality?: number, relay?: number, fever?: number, wave?: boolean, dark?: boolean, points: number }
export type Expansion = {
  settings: Settings
  seed: number
  random: number
  phase: 'regular' | 'decider-countdown' | 'decider' | 'done'
  phaseUntil: number
  deciding: boolean
  deciderSwap: boolean
  regulationEnd: number
  winner?: PlayerId | null
  hearts: number
  missed: number
  burnt: number
  bestCombo: number
  customers: Partial<Record<Dish, number>>
  combo: Record<PlayerId, Combo>
  transactions: Transaction[]
  effects: Record<PlayerId, ChefEffects>
  captain: { dish: Dish, until: number } | null
  captainPending: number
  freezeCook: boolean
  ice: { target: PlayerId, position: Position, starts: number, until: number } | null
  powerOrder: Power[]
  power: { kind: Power, position: Position, appears: number, until: number } | null
  chaos: { kind: Chaos, starts: number, until: number, direction: -1 | 1 } | null
  lastChaos: Chaos | null
  magnetOwners: Record<number, PlayerId>
  floats: Record<number, { wave: number, direction: number, bounced: boolean, stopped: boolean }>
  practiceDish: Dish
}

const customers = { pickle: 16, grilledFish: 22, shrimpSatay: 26 }
const blankCombo = (): Combo => ({ count: 0, last: -1_000_000_000 })
const blankEffects = (): ChefEffects => ({
  dash: null, dashReady: 0, boots: 0, magnet: 0, shield: 0, blocked: [], pan: false, double: false,
  drift: { x: 0, y: 0 }, emote: null,
})
export function randomIndex(exp: Expansion, length: number) {
  exp.random = (Math.imul(exp.random, 1664525) + 1013904223) >>> 0
  return Math.floor(exp.random / 2 ** 32 * length)
}
export function createExpansion(settings: Settings, seed: number): Expansion {
  const expansion: Expansion = {
    settings: { ...settings }, seed, random: seed >>> 0, phase: 'regular', phaseUntil: 0, deciding: false,
    deciderSwap: false, regulationEnd: 0,
    hearts: 3, missed: 0, burnt: 0, bestCombo: 0,
    customers: { pickle: 16 * HZ, grilledFish: 22 * HZ, shrimpSatay: 26 * HZ },
    combo: { 1: blankCombo(), 2: blankCombo() }, transactions: [],
    effects: { 1: blankEffects(), 2: blankEffects() },
    captain: null, captainPending: -1, freezeCook: false, ice: null,
    powerOrder: Object.keys(POWERS) as Power[], power: null, chaos: null, lastChaos: null,
    magnetOwners: {}, floats: {}, practiceDish: 'pickle',
  }
  for (let i = expansion.powerOrder.length - 1; i > 0; i -= 1) {
    const j = randomIndex(expansion, i + 1)
    ;[expansion.powerOrder[i], expansion.powerOrder[j]] = [expansion.powerOrder[j], expansion.powerOrder[i]]
  }
  return expansion
}

export function activePlayers(state: MatchState): readonly PlayerId[] {
  return state.expansion?.settings.mode === 'practice' ? [1] : [1, 2]
}

export function roundLimit(state: MatchState) {
  if (state.party) return state.party.endsAt
  if (campaignActive(state)) return campaignLevel(state).seconds * HZ
  return state.expansion?.settings.mode === 'speed' ? 180 * HZ : ROUND_TICKS
}

export function servedCount(state: MatchState, player: PlayerId) {
  return Object.values(state.chefs[player].served).reduce((sum, count) => sum + count, 0)
}

export function dashEnabled(state: MatchState) {
  const expansion = state.expansion
  return expansion?.phase === 'regular' && (expansion.settings.arcade || expansion.settings.mode === 'speed')
}

export function comboFor(expansion: Expansion, player: PlayerId) {
  return expansion.combo[expansion.settings.mode === 'coop' || expansion.settings.mode === 'duet'
    || expansion.settings.mode === 'campaign' ? 1 : player]
}

export function ticketValue(state: MatchState, player: PlayerId, dish: Dish) {
  const exp = state.expansion
  const base = MENU[dish].points
  if (!exp?.settings.arcade || exp.phase !== 'regular') return { base, multiplier: 1, source: null, combo: 0, points: base }
  const source = exp.captain?.dish === dish && exp.captain.until > state.tick ? 'captain'
    : exp.effects[player].double ? 'double' : null
  const multiplier = source ? 2 : 1
  const chain = comboFor(exp, player)
  const combo = state.tick - chain.last <= 10 * HZ ? Math.min(chain.count * 10, 30) : 0
  if (isVoyage(state)) {
    const food = state.chefs[player].quality
    const quality = food?.stars === 3 ? 25 : food?.stars === 2 ? 10 : 0
    const relay = food?.cooks === 3 && (exp.settings.mode === 'duet' || exp.settings.mode === 'campaign') ? 20 : 0
    const fever = isFever(state) ? base / 2 : 0
    return { base, multiplier, source, combo, quality, relay, fever, wave: food?.wave === true,
      points: base * multiplier + combo + quality + relay + fever } as const
  }
  return { base, multiplier, source, combo, points: base * multiplier + combo } as const
}

export function recordDish(state: MatchState, player: PlayerId, dish: Dish, events: MatchEvent[]) {
  const exp = state.expansion
  if (exp?.phase === 'decider') {
    exp.winner = player
    return
  }
  state.chefs[player].served[dish] = (state.chefs[player].served[dish] ?? 0) + 1
  state.opensAt[dish] = state.tick + TICKET_TICKS
  if (!exp) {
    events.push({ kind: 'served', player, dish })
    return
  }
  const value = ticketValue(state, player, dish)
  if (hasUltimate(state)) {
    const effect = state.voyage!.effects[player]
    effect.meter = Math.min(100, effect.meter + 25 + (state.chefs[player].quality?.stars === 3 ? 10 : 0))
  }
  const dark = exp.settings.map === 'ghost' && waveAt(state.round, state.tick)?.phase === 'tilt'
  exp.transactions.push({ ...value, id: exp.transactions.length + 1, tick: state.tick, player, dish, ...(dark ? { dark } : {}) })
  campaignServed(state)
  if (value.source === 'double') exp.effects[player].double = false
  if (value.source === 'captain') exp.captain = null
  if (exp.settings.arcade) {
    const chain = comboFor(exp, player)
    chain.count = state.tick - chain.last <= 10 * HZ ? chain.count + 1 : 1
    chain.last = state.tick
    exp.bestCombo = Math.max(exp.bestCombo, chain.count)
  }
  if (exp.settings.mode === 'coop') exp.customers[dish] = 0
  events.push({ kind: 'served', player, dish, points: value.points, multiplier: value.multiplier, combo: value.combo })
}

export function updateOrders(state: MatchState, exp: Expansion, events: MatchEvent[]) {
  if (exp.phase !== 'regular' || campaignActive(state)) return
  if (exp.settings.mode === 'coop') {
    for (const dish of DISHES) {
      const deadline = exp.customers[dish]
      if (deadline && state.tick >= deadline) {
        exp.customers[dish] = 0
        exp.hearts = Math.max(0, exp.hearts - 1)
        exp.missed += 1
        exp.combo[1] = blankCombo()
        state.opensAt[dish] = state.tick + TICKET_TICKS
        if (exp.captain?.dish === dish) exp.captain = null
        events.push({ kind: 'special', message: 'Pelanggan ' + MENU[dish].name + ' pergi' })
      } else if (!deadline && state.tick >= (state.opensAt[dish] ?? 0)) {
        const reduction = Math.min(4, Math.floor(state.tick / (40 * HZ)) * 2)
        exp.customers[dish] = state.tick + ((customers[dish as keyof typeof customers] ?? 22) - reduction) * HZ
      }
    }
  }
  if (exp.captain && exp.captain.until <= state.tick) exp.captain = null
  if (exp.settings.arcade && [20 * HZ, 55 * HZ, 90 * HZ].includes(state.tick % ROUND_TICKS)) {
    exp.captainPending = state.tick + 4 * HZ
  }
  if (exp.captainPending >= state.tick && startCaptain(state, exp, events)) exp.captainPending = -1
}

export function startCaptain(state: MatchState, exp: Expansion, events: MatchEvent[]) {
  const open = voyageMenu(state).filter(dish => (state.opensAt[dish] ?? 0) <= state.tick)
  const patient = open.filter(dish => (exp.customers[dish] ?? 0) - state.tick >= 12 * HZ)
  const eligible = exp.settings.mode === 'coop' && patient.length ? patient : open
  if (!eligible.length) return false
  const dish = eligible[randomIndex(exp, eligible.length)]
  exp.captain = { dish, until: state.tick + 12 * HZ }
  events.push({ kind: 'special', message: 'Pesanan kapten · ' + MENU[dish].name })
  return true
}

export function startChaos(exp: Expansion, kind: Chaos, starts: number) {
  exp.chaos = { kind, starts, until: starts + HZ * ({ storm: 4, spin: 3, stove: 5 }[kind]),
    direction: randomIndex(exp, 2) === 0 ? -1 : 1 }
  exp.lastChaos = kind
}

export function scheduleChaos(state: MatchState, exp: Expansion, events: MatchEvent[]) {
  const starts = state.tick + 2 * HZ
  if (exp.settings.mode !== 'chaos' || starts >= ROUND_TICKS || state.tick < 13 * HZ || starts % (15 * HZ)) return
  const candidates = (Object.keys(CHAOS) as Chaos[]).filter(kind => kind !== exp.lastChaos)
  const kind = candidates[randomIndex(exp, candidates.length)]
  startChaos(exp, kind, starts)
  events.push({ kind: 'special', message: CHAOS[kind] + ' dalam 2 detik' })
}
