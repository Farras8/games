import { resolveInteractions, type ActionHint } from './interaction'
import { activePlayers, createExpansion, roundLimit, scheduleChaos, servedCount, updateOrders } from './expansion'
import { mirrorGhostItems, moveExpandedChef, moveExpandedItems, pickPower, resetMotion, schedulePower } from './hazards'
import { EMOTES, type Profile, type Settings } from './catalog'
import { finishProcesses, score } from './kitchen'
import type { Chef, FrameInput, MatchEvent, MatchState, PlayerId } from './model'
import { moveChefs } from './movement'
import { COUNTDOWN_TICKS, EMOTE_COOLDOWN_TICKS, HZ, ROUND_TICKS } from './rules'
import { updateWave } from './wave'
import { createVoyage, isFever, stationsFor, updateVoyage } from './voyage'
import { campaignActive, campaignBoss, campaignLevel, campaignStars } from './voyage-campaign'
import { createParty, updateParty } from './party'
import { updateCampaignHazards } from './voyage-hazards'

function newChef(x: number): Chef {
  return {
    position: { x, y: 3.5 }, held: null, chopping: null,
    served: { pickle: 0, grilledFish: 0, shrimpSatay: 0 },
  }
}

export function createMatch(round: number, settings?: Settings, seed = Math.floor(Math.random() * 2 ** 32),
  profiles?: Record<PlayerId, Profile>): MatchState {
  const firstOnLeft = round % 2 === 1
  return {
    round, tick: 0, stove: { kind: 'empty' }, floor: [], nextItemId: 1,
    chefs: { 1: newChef(firstOnLeft ? 4.5 : 10.5), 2: newChef(firstOnLeft ? 10.5 : 4.5) },
    opensAt: { pickle: 0, grilledFish: 0, shrimpSatay: 0 }, priority: firstOnLeft ? 1 : 2,
    ...(settings ? { expansion: createExpansion(settings, seed) } : {}),
    ...(settings?.mode === 'duet' || settings?.mode === 'duel' || settings?.mode === 'campaign' || settings?.mode === 'party'
      || (settings?.mode === 'practice' && settings.voyagePractice)
      ? { voyage: createVoyage(profiles, settings.mode === 'campaign'
        ? { phase: 0, before: 0, transition: 0, caughtOnCrack: 0, thefts: 0, hits: 0, rescuedCargo: 0,
          fires: 0, startedFires: 0, discarded: 0, served: 0 } : undefined) } : {}),
    ...(settings?.mode === 'party' ? { party: createParty(settings.party ?? 'tomato', firstOnLeft ? 1 : 2, seed) } : {}),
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
  if (state.voyage) state.voyage = createVoyage()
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
  const campaign = state.voyage?.campaign
  if (campaign?.transition) {
    campaign.transition--
    if (campaign.transition === 0) {
      state.opensAt = {}
      state.voyage!.threat = null
    }
    return events
  }
  for (const player of activePlayers(state)) {
    const choice = input[player].emote
    const effect = exp.effects[player]
    if (choice !== undefined && EMOTES[choice] && (!effect.emote || state.tick - effect.emote.at >= EMOTE_COOLDOWN_TICKS)) {
      effect.emote = { id: choice, at: state.tick }
    }
  }
  if (state.party) {
    if (state.party.game !== 'chop' && !state.party.tieBreak) {
      for (const player of activePlayers(state)) moveExpandedChef(state, player, input[player])
    }
    return updateParty(state, input, events) ? finish(state, events) : events
  }
  if (campaignActive(state) && campaignLevel(state).task === 'carry' && !state.voyage!.carry) {
    state.voyage!.carry = { at: { x: 7.5, y: 6.5 }, destination: { x: 7.5, y: 2.5 }, ready: {},
      delivered: false, drops: 0, moving: false }
  }
  updateCampaignHazards(state, input, events)
  finishProcesses(state, events)
  if (exp.phase === 'regular') {
    if (isFever(state) && state.tick === 100 * HZ) {
      for (const player of activePlayers(state)) exp.effects[player].dashReady = Math.min(exp.effects[player].dashReady, state.tick + 2 * HZ)
      events.push({ kind: 'special', message: 'Fever Time!' })
    }
    updateOrders(state, exp, events)
    if (exp.hearts === 0) return finish(state, events)
    scheduleChaos(state, exp, events)
    if (!campaign && !(exp.settings.mode === 'duel' && exp.settings.sabotage)) schedulePower(state, exp)
    mirrorGhostItems(state)
    updateWave(state, events, false)
    moveExpandedItems(state, exp)
  } else {
    state.floor = state.floor.filter(item => item.expiresAt > state.tick)
  }
  for (const player of activePlayers(state)) {
    moveExpandedChef(state, player, input[player])
  }
  if (exp.phase === 'regular') pickPower(state, exp, events)
  if (state.voyage && exp.phase === 'regular') updateVoyage(state, events, stationsFor(state))
  resolveInteractions(state, input, events, expected)
  state.tick += 1
  if (campaignBoss(state) && campaign!.phase >= 3 && campaignStars(state) > 0) return finish(state, events)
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
  voyage?: { served: number, target: number, reached: boolean, level?: number, stars?: number },
}
export function result(state: MatchState): Outcome {
  const scores = { 1: score(state, 1), 2: score(state, 2) }
  const exp = state.expansion
  if (state.party) {
    const party = state.party
    const scores = { ...party.score }
    if (party.game === 'blind') {
      const served = scores[1] + scores[2]
      return { scores, winner: null, voyage: { served, target: 3, reached: served >= 3 } }
    }
    const memory = party.game === 'memory' && !party.tieBreak && party.bestAt[1] !== party.bestAt[2]
    const winner = scores[1] !== scores[2] ? scores[1] > scores[2] ? 1 : 2
      : memory ? party.bestAt[1] < party.bestAt[2] ? 1 : 2 : null
    return { scores, winner }
  }
  if (campaignActive(state)) {
    const stars = campaignStars(state)
    return { scores, winner: null, voyage: { reached: stars > 0, stars, level: exp?.settings.level ?? 0,
      served: state.voyage!.campaign!.served, target: campaignLevel(state).served } }
  }
  if (exp?.settings.mode === 'duet') {
    const served = servedCount(state, 1) + servedCount(state, 2)
    return { scores, winner: null, voyage: { served, target: 6, reached: served >= 6 } }
  }
  if (exp?.settings.mode === 'coop') return {
    scores, winner: null, team: { survived: exp.hearts > 0, hearts: exp.hearts, missed: exp.missed, bestCombo: exp.bestCombo },
  }
  const first = exp?.settings.mode === 'speed' ? servedCount(state, 1) : scores[1]
  const second = exp?.settings.mode === 'speed' ? servedCount(state, 2) : scores[2]
  return { scores, winner: exp?.winner !== undefined ? exp.winner : first === second ? null : first > second ? 1 : 2,
    ...(exp?.deciding ? { deciding: true } : {}) }
}
