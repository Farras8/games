import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, parseSettings, type Settings } from '../src/sim/catalog'
import { createMatch, result, stepMatch } from '../src/sim/match'
import type { Controls, Dish, FrameInput, PlayerId, Position } from '../src/sim/model'
import { EMOTE_COOLDOWN_TICKS, HZ } from '../src/sim/rules'
import { hasSabotage, stationsFor, throwCargo, voyageMenu } from '../src/sim/voyage'
import { CAMPAIGN } from '../src/sim/voyage-campaign'
import { PARTY_GAMES, type PartyGame } from '../src/sim/party'
import { newSeries, recordRound, settingsForRound } from '../src/sim/series'

const neutral: Controls = { horizontal: 0, vertical: 0, interactPressed: false, dropPressed: false }
const idle: FrameInput = { 1: neutral, 2: neutral }
const action = (player: PlayerId, press: Partial<Controls> = { interactPressed: true }): FrameInput =>
  ({ ...idle, [player]: { ...neutral, ...press } })
const match = (settings: Partial<Settings>) => createMatch(1, parseSettings({ ...DEFAULT_SETTINGS, ...settings })!, 42)

describe('Party emotes', () => {
  it('displays emotes for both cooks and keeps separate cooldowns', () => {
    const state = match({ mode: 'party', party: 'chop' })
    stepMatch(state, { 1: { ...neutral, emote: 0 }, 2: { ...neutral, emote: 4 } })
    const effects = state.expansion!.effects
    expect(effects[1].emote).toEqual({ id: 0, at: 0 })
    expect(effects[2].emote).toEqual({ id: 4, at: 0 })
    stepMatch(state, action(2, { emote: 1 }))
    expect(effects[2].emote).toEqual({ id: 4, at: 0 })
    state.tick = EMOTE_COOLDOWN_TICKS
    stepMatch(state, action(2, { emote: 1 }))
    expect(effects[2].emote).toEqual({ id: 1, at: EMOTE_COOLDOWN_TICKS })
    expect(effects[1].emote).toEqual({ id: 0, at: 0 })
  })
})

describe('Grand Voyage cooking', () => {
  it('uses authoritative timing and applies a perfect pickup once', () => {
    const state = match({ mode: 'duet' })
    const chef = state.chefs[1]
    chef.held = 'cucumber'
    chef.position = { x: 3.5, y: 3.5 }
    stepMatch(state, action(1))
    expect(state.voyage?.prep[1]?.starts).toBe(18)
    state.tick = 45
    stepMatch(state, action(1))
    expect(chef.held).toBe('pickle')
    expect(chef.quality).toEqual({ stars: 3, cooks: 1 })

    state.stove = { kind: 'occupied', owner: 1, dish: 'grilledFish', readyAt: 70, burnAt: 250, quality: chef.quality }
    state.expansion!.effects[2].dashReady = 300
    state.tick = 70
    state.chefs[2].position = { x: 7.5, y: 3.5 }
    stepMatch(state, action(2))
    expect(state.chefs[2].quality).toEqual({ stars: 3, cooks: 3 })
    expect(state.expansion?.effects[2].dashReady).toBe(70)
    expect(state.stove.kind).toBe('empty')
  })

  it('accepts distinct assembly slots together and scores quality, relay and Fever on serving', () => {
    const state = match({ mode: 'duet' })
    state.tick = 110 * HZ
    state.chefs[1].held = 'bun'
    state.chefs[2].held = 'beefCooked'
    state.chefs[2].quality = { stars: 3, cooks: 2 }
    state.chefs[1].position = { x: 9.5, y: 2.5 }
    state.chefs[2].position = { x: 10.5, y: 3.5 }
    stepMatch(state, { 1: action(1)[1], 2: action(2)[2] })
    expect(state.voyage?.assembly['assembly-right']?.parts.map(part => part.item)).toEqual(['bun', 'beefCooked'])
    state.chefs[1].held = 'lettuceCut'
    state.chefs[1].quality = { stars: 3, cooks: 1 }
    stepMatch(state, action(1))
    stepMatch(state, action(1))
    const serve: Position = { x: 7.5, y: 1.5 }
    state.chefs[1].position = serve
    state.expansion!.captain = { dish: 'burger', until: state.tick + 100 }
    state.expansion!.effects[1].double = true
    stepMatch(state, action(1))
    expect(state.expansion?.transactions.at(-1)).toMatchObject({
      dish: 'burger', quality: 25, relay: 20, fever: 100, points: 545,
    })
    expect(state.expansion?.effects[1].double).toBe(true)
    expect(state.chefs[1].quality).toBeUndefined()
  })

  it('catches one airborne item once without dropping a duplicate', () => {
    const state = match({ mode: 'duet' })
    const first = state.chefs[1]
    first.position = { x: 5.5, y: 5.5 }
    first.held = 'beefCooked'
    first.quality = { stars: 3, cooks: 1 }
    state.chefs[2].position = { x: 8.5, y: 5.5 }
    expect(throwCargo(state, 1, 1, 0, [])).toBe(true)
    state.voyage!.catches[2] = 30
    for (let frame = 0; frame < 31; frame++) stepMatch(state, idle)
    expect(first.held).toBeNull()
    expect(state.chefs[2].held).toBe('beefCooked')
    expect(state.chefs[2].quality).toEqual({ stars: 3, cooks: 1 })
    expect(state.voyage?.caught[2]).toBe(1)
    expect(state.floor).toHaveLength(0)
    expect(state.voyage?.flights).toHaveLength(0)
  })
})

describe('Grand Voyage modes', () => {
  it('keeps sabotage opt-in and produces a star result in the first campaign level', () => {
    expect(hasSabotage(match({ mode: 'duel' }))).toBe(false)
    expect(hasSabotage(match({ mode: 'duel', sabotage: true }))).toBe(true)
    const state = match({ mode: 'campaign', level: 0 })
    for (const [tick, player] of [[0, 1], [4 * HZ + 1, 2], [8 * HZ + 1, 1]] as const) {
      state.tick = tick
      state.chefs[player].held = 'grilledFish'
      state.chefs[player].position = { x: 7.5, y: 1.5 }
      stepMatch(state, action(player))
    }
    expect(result(state).voyage).toMatchObject({ level: 0, reached: true, stars: 3 })
  })

  it('resolves Chop Master once and assigns a potato in flight to its sender', () => {
    const chop = match({ mode: 'party', party: 'chop' })
    chop.tick = chop.party!.timing[1] + 28
    stepMatch(chop, action(1))
    expect(chop.party?.score[1]).toBe(3)
    stepMatch(chop, action(1))
    expect(chop.party?.score[1]).toBe(3)
    const potato = match({ mode: 'party', party: 'potato' })
    potato.tick = 9 * HZ
    potato.party!.air = true
    stepMatch(potato, idle)
    expect(potato.party?.score).toEqual({ 1: -1, 2: 0 })
    expect(potato.party?.air).toBe(false)
  })

  it('provides all 35 stages and requires contributions from both cooks in the Kraken finale', () => {
    expect(CAMPAIGN).toHaveLength(35)
    expect(CAMPAIGN.filter(level => level.phases)).toHaveLength(7)
    const state = match({ mode: 'campaign', level: 29, map: 'space' })
    expect(stationsFor(state).some(station => station.kind === 'rack' && station.ingredient === 'rice')).toBe(true)
    const serve = (dish: Dish, cooks = 1) => {
      state.chefs[1].held = dish
      state.chefs[1].quality = { stars: 3, cooks }
      state.chefs[1].position = { x: 7.5, y: 1.5 }
      state.opensAt[dish] = 0
      stepMatch(state, action(1))
    }
    const transit = () => {
      const tick = state.tick
      for (let frame = 0; frame < 2 * HZ; frame++) stepMatch(state, idle)
      expect(state.tick).toBe(tick)
    }
    for (const dish of ['grilledFish', 'shrimpSatay', 'sushi'] as const) serve(dish)
    transit()
    expect(voyageMenu(state)).toEqual(['shrimpSatay', 'burger'])
    for (const dish of ['shrimpSatay', 'shrimpSatay', 'burger'] as const) serve(dish)
    transit()
    expect(voyageMenu(state)).toEqual(['seafood'])
    expect(stationsFor(state).some(station => station.kind === 'rack' && station.ingredient === 'squid')).toBe(true)
    serve('seafood')
    expect(state.chefs[1].held).toBe('seafood')
    serve('seafood', 3)
    expect(state.expansion?.phase).toBe('done')
    expect(result(state).voyage).toMatchObject({ reached: true, stars: 3 })
  })

  it.each(Object.keys(PARTY_GAMES) as PartyGame[])('reaches a result in %s without input', game => {
    const state = match({ mode: 'party', party: game })
    while (state.expansion!.phase !== 'done' && state.tick < 70 * HZ) stepMatch(state, idle)
    expect(state.expansion?.phase).toBe('done')
    expect(Number.isFinite(result(state).scores[1])).toBe(true)
  })

  it('keeps five different competitive games and closes the series on the third win', () => {
    const settings = parseSettings({ ...DEFAULT_SETTINGS, mode: 'party', partySeries: true })!
    const series = newSeries()
    for (let round = 1; round <= 3; round++) {
      const state = createMatch(round, settingsForRound(series, settings), 42)
      state.party!.score[1] = 2
      recordRound(series, state, settings)
    }
    expect(new Set(series.partyOrder).size).toBe(5)
    expect(series.partyOrder).not.toContain('blind')
    expect(series.rounds.map(round => round.game)).toEqual(series.partyOrder?.slice(0, 3))
    expect(series).toMatchObject({ complete: true, winner: 1, wins: { 1: 3, 2: 0 } })
  })
})
