import { resolveInteractions, type ActionHint } from './interaction'
import { activePlayers, createExpansion, roundLimit, scheduleChaos, servedCount, updateOrders } from './expansion'
import { mirrorGhostItems, moveExpandedChef, moveExpandedItems, pickPower, resetMotion, schedulePower } from './hazards'
import { EMOTES, type Settings } from './catalog'
import { finishProcesses, score } from './kitchen'
import type { Chef, FrameInput, MatchEvent, MatchState, PlayerId } from './model'
import { moveChefs } from './movement'
import { COUNTDOWN_TICKS, HZ, ROUND_TICKS } from './rules'
import { updateWave } from './wave'

function newChef(x: number): Chef {
  return {
    position: { x, y: 3.5 }, held: null, chopping: null,
    served: { pickle: 0, grilledFish: 0, shrimpSatay: 0 },
  }
}

export function createMatch(round: number, settings?: Settings, seed = Math.floor(Math.random() * 2 ** 32)): MatchState {
  const firstOnLeft = round % 2 === 1
  return {
    round, tick: 0, stove: { kind: 'empty' }, floor: [], nextItemId: 1,
    chefs: { 1: newChef(firstOnLeft ? 4.5 : 10.5), 2: newChef(firstOnLeft ? 10.5 : 4.5) },
    opensAt: { pickle: 0, grilledFish: 0, shrimpSatay: 0 }, priority: firstOnLeft ? 1 : 2,
    ...(settings ? { expansion: createExpansion(settings, seed) } : {}),
  }
}

export function stepMatch(state: MatchState, input: FrameInput, expected?: Partial<Record<PlayerId, ActionHint | null>>) {
  const events: MatchEvent[] = []
  const exp = state.expansion
  if (exp) return stepExpanded(state, exp, input, expected, events)
  if (state.tick >= ROUND_TICKS) return events
  finishProcesses(state, events)
  updateWave(state, events)
  moveChefs(state, input)
  resolveInteractions(state, input, events, expected)
  state.tick += 1
  if (state.tick === ROUND_TICKS) events.push({ kind: 'finished' })
  return events
}

function finish(state: MatchState, events: MatchEvent[]) {
  state.expansion!.phase = 'done'
  events.push({ kind: 'finished' })
  return events
}

function decider(state: MatchState, swap: boolean) {
  const exp = state.expansion!
  if (!exp.deciding) exp.regulationEnd = state.tick
  exp.deciding = true
  exp.phase = 'decider-countdown'
  exp.phaseUntil = state.tick + COUNTDOWN_TICKS
  if (swap) {
    state.priority = state.priority === 1 ? 2 : 1
    exp.deciderSwap = !exp.deciderSwap
  }
  for (const player of activePlayers(state)) {
    const chef = state.chefs[player]
    const x = (state.round % 2 === player % 2) !== exp.deciderSwap ? 4.5 : 10.5
    state.chefs[player] = { ...newChef(x), served: chef.served }
    exp.effects[player].dash = null
    exp.effects[player].boots = 0
  }
  exp.chaos = exp.captain = exp.power = exp.ice = null
  exp.freezeCook = false
  resetMotion(state)
  state.stove = { kind: 'empty' }
  state.floor = []
  state.opensAt = { pickle: state.tick, grilledFish: Number.MAX_SAFE_INTEGER, shrimpSatay: Number.MAX_SAFE_INTEGER }
}

function stepExpanded(state: MatchState, exp: NonNullable<MatchState['expansion']>, input: FrameInput,
  expected: Partial<Record<PlayerId, ActionHint | null>> | undefined, events: MatchEvent[]) {
  if (exp.phase === 'done') return events
  if (exp.phase === 'decider-countdown') {
    state.tick += 1
    if (state.tick >= exp.phaseUntil) {
      exp.phase = 'decider'
      exp.phaseUntil = state.tick + 30 * HZ
    }
    return events
  }
  finishProcesses(state, events)
  if (exp.phase === 'regular') {
    updateOrders(state, exp, events)
    if (exp.hearts === 0) return finish(state, events)
    scheduleChaos(state, exp, events)
    schedulePower(state, exp)
    mirrorGhostItems(state)
    updateWave(state, events, false)
    moveExpandedItems(state, exp)
  } else {
    state.floor = state.floor.filter(item => item.expiresAt > state.tick)
  }
  for (const player of activePlayers(state)) {
    const choice = input[player].emote
    const effect = exp.effects[player]
    if (choice !== undefined && EMOTES[choice] && (!effect.emote || state.tick - effect.emote.at >= 2 * HZ)) {
      effect.emote = { id: choice, at: state.tick }
    }
    moveExpandedChef(state, player, input[player])
  }
  if (exp.phase === 'regular') pickPower(state, exp, events)
  resolveInteractions(state, input, events, expected)
  state.tick += 1
  if (exp.phase === 'decider') {
    if (exp.winner) return finish(state, events)
    if (state.tick === exp.phaseUntil) decider(state, true)
    return events
  }
  const { mode, sudden } = exp.settings
  if (mode === 'practice') return events
  const speedEnd = mode === 'speed' && activePlayers(state).some(player => servedCount(state, player) >= 10)
  if (!speedEnd && state.tick < roundLimit(state)) return events
  exp.regulationEnd = state.tick
  if (mode !== 'coop' && sudden && result(state).winner === null) {
    decider(state, false)
    events.push({ kind: 'special', message: 'Pesanan penentu · Acar kilat' })
    return events
  }
  return finish(state, events)
}

export type Outcome = {
  scores: Record<PlayerId, number>, winner: PlayerId | null,
  team?: { survived: boolean, hearts: number, missed: number, bestCombo: number }, deciding?: boolean,
}
export function result(state: MatchState): Outcome {
  const scores = { 1: score(state, 1), 2: score(state, 2) }
  const exp = state.expansion
  if (exp?.settings.mode === 'coop') return {
    scores, winner: null, team: { survived: exp.hearts > 0, hearts: exp.hearts, missed: exp.missed, bestCombo: exp.bestCombo },
  }
  const first = exp?.settings.mode === 'speed' ? servedCount(state, 1) : scores[1]
  const second = exp?.settings.mode === 'speed' ? servedCount(state, 2) : scores[2]
  return { scores, winner: exp?.winner !== undefined ? exp.winner : first === second ? null : first > second ? 1 : 2,
    ...(exp?.deciding ? { deciding: true } : {}) }
}
