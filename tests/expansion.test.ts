import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, MAPS, MODES, parseSettings, type MapId, type Mode, type Settings } from '../src/sim/catalog'
import { createMatch, result, stepMatch } from '../src/sim/match'
import { score } from '../src/sim/kitchen'
import { applyPower, moveExpandedItems } from '../src/sim/hazards'
import { newSeries, recordRound } from '../src/sim/series'
import type { Controls, Dish, MatchState, PlayerId } from '../src/sim/model'
import { HZ, ROUND_TICKS } from '../src/sim/rules'

const rest: Controls = { horizontal: 0, vertical: 0, interactPressed: false, dropPressed: false }
const action: Controls = { ...rest, interactPressed: true }
const idle = { 1: rest, 2: rest }
const both = { 1: action, 2: action }
const create = (change: Partial<Settings> = {}) => createMatch(1, parseSettings({ ...DEFAULT_SETTINGS, ...change }, true)!, 1234)
function readyDish(state: MatchState, player: PlayerId, dish: Dish) {
  state.opensAt[dish] = 0
  state.chefs[player].position = { x: 7.5, y: 1.5 }
  state.chefs[player].held = dish
}

describe('expansion scoring and results', () => {
  it('applies the PRD example and saves Double Score on a captain order', () => {
    const state = create({ arcade: true })
    const exp = state.expansion!
    const serve = (second: number, dish: Dish) => {
      state.tick = second * HZ
      readyDish(state, 1, dish)
      stepMatch(state, { 1: action, 2: rest })
    }
    serve(17, 'pickle')
    exp.effects[1].double = true
    exp.captain = { dish: 'shrimpSatay', until: 32 * HZ }
    serve(24, 'shrimpSatay')
    expect(exp.effects[1].double).toBe(true)
    serve(32, 'grilledFish')
    expect(exp.effects[1].double).toBe(false)
    serve(44, 'pickle')
    expect(score(state, 1)).toBe(670)
    expect(exp.transactions.map(entry => [entry.id, entry.multiplier, entry.combo])).toEqual([
      [1, 1, 0], [2, 2, 10], [3, 2, 20], [4, 1, 0],
    ])
  })

  it('honors the combo boundary, breaks it on burning, and consumes Golden Pan on successful cooking only', () => {
    const state = create({ arcade: true })
    const exp = state.expansion!
    for (const tick of [0, 600, 1201]) {
      state.tick = tick
      readyDish(state, 1, 'pickle')
      stepMatch(state, { 1: action, 2: rest })
    }
    expect(exp.transactions.map(entry => entry.combo)).toEqual([0, 10, 0])
    state.priority = 2
    applyPower(state, 1, 'pan')
    for (const player of [1, 2] as const) {
      state.chefs[player].position = { x: 7.5, y: 3.5 }
      state.chefs[player].held = 'fish'
    }
    stepMatch(state, both)
    expect(exp.effects[1].pan).toBe(true)
    if (state.stove.kind !== 'occupied') throw new Error('Missing fish')
    state.stove.owner = 1
    state.tick = state.stove.burnAt
    const started = state.tick
    stepMatch(state, { 1: action, 2: rest })
    expect(exp.combo[1].count).toBe(0)
    expect(exp.effects[1].pan).toBe(false)
    expect(state.stove).toMatchObject({ kind: 'occupied', readyAt: started + 90, burnAt: started + 270 })
  })

  it('settles two tenth dishes in the same tick and awards a single decider', () => {
    const state = create({ mode: 'speed' })
    state.chefs[1].served.pickle = state.chefs[2].served.grilledFish = 9
    readyDish(state, 1, 'pickle')
    readyDish(state, 2, 'grilledFish')
    stepMatch(state, both)
    expect(state.expansion?.phase).toBe('decider-countdown')
    for (let i = 0; i < 180; i += 1) stepMatch(state, idle)
    readyDish(state, 1, 'pickle')
    readyDish(state, 2, 'pickle')
    stepMatch(state, both)
    expect(result(state)).toMatchObject({ winner: 1, deciding: true })
    expect(state.expansion?.transactions).toHaveLength(2)
    expect(stepMatch(state, both)).toEqual([])
  })

  it('records a best of three exactly once per round and ends at two wins', () => {
    const series = newSeries()
    const settings = { ...DEFAULT_SETTINGS, bestOf: 3 } as const
    for (const round of [1, 2, 3]) {
      const match = createMatch(round, settings)
      match.expansion!.winner = round === 2 ? 2 : 1
      recordRound(series, match, settings)
      recordRound(series, match, settings)
    }
    expect(series).toMatchObject({ wins: { 1: 2, 2: 1 }, winner: 1, complete: true })
    expect(series.rounds).toHaveLength(3)
  })
})

describe('expansion maps and abilities', () => {
  it('gives dash a fixed distance, a collision boundary and a five second cooldown', () => {
    const state = create({ arcade: true })
    applyPower(state, 1, 'boots')
    stepMatch(state, { 1: { ...rest, horizontal: 1, dashPressed: true }, 2: rest })
    for (let i = 0; i < 8; i += 1) stepMatch(state, idle)
    expect(state.chefs[1].position.x).toBeCloseTo(6)
    expect(state.expansion?.effects[1].dashReady).toBe(300)
    state.tick = 300
    state.chefs[1].position = { x: 6.4, y: 4.5 }
    for (let i = 0; i < 9; i += 1) stepMatch(state, { 1: { ...rest, horizontal: 1, dashPressed: i === 0 }, 2: rest })
    expect(state.chefs[1].position.x).toBeLessThanOrEqual(6.700001)
  })

  it('uses one Shield charge per distinct hazard and finishes a slide on ice', () => {
    const state = create({ map: 'frozen', arcade: true })
    const exp = state.expansion!
    state.chefs[1].position = { x: 4.5, y: 2.5 }
    applyPower(state, 1, 'shield')
    stepMatch(state, { 1: { ...rest, horizontal: 1 }, 2: rest })
    expect(exp.effects[1].blocked).toEqual(['frozen'])
    expect(exp.effects[1].shield).toBe(0)
    state.chefs[1].position = { x: 5, y: 3.5 }
    stepMatch(state, idle)
    expect(exp.effects[1].blocked).toEqual([])
    state.chefs[1].position.y = 2.5
    for (let i = 0; i < 25; i += 1) stepMatch(state, { 1: { ...rest, horizontal: 1 }, 2: rest })
    const x = state.chefs[1].position.x
    stepMatch(state, idle)
    expect(state.chefs[1].position.x).toBeGreaterThan(x)
    for (let i = 0; i < 21; i += 1) stepMatch(state, idle)
    expect(exp.effects[1].drift.x).toBe(0)
  })

  it('uses the same seeded schedule and announces seven distinct-in-sequence Chaos events', () => {
    const state = create({ mode: 'chaos' })
    const mirror = create({ mode: 'chaos' })
    for (let i = 0; i < ROUND_TICKS; i += 1) {
      const first = stepMatch(state, idle)
      const second = stepMatch(mirror, idle)
      if (first.length) expect(first).toEqual(second)
    }
    expect(state).toEqual(mirror)
    const events: string[] = []
    const replay = create({ mode: 'chaos' })
    for (let i = 0; i < ROUND_TICKS; i += 1) {
      const outcomes = stepMatch(replay, idle)
      events.push(...outcomes.flatMap(event => event.kind === 'special' && event.message.endsWith('dalam 2 detik') ? [event.message] : []))
    }
    expect(events).toHaveLength(7)
    expect(events.slice(1).every((value, index) => value !== events[index])).toBe(true)
  })

  it('moves Space items vertically and gives two competing magnets a single owner', () => {
    const space = create({ map: 'space' })
    space.tick = 30 * HZ
    space.floor.push({ id: 20, item: 'fish', position: { x: 5.5, y: 4.5 }, expiresAt: 2000 })
    stepMatch(space, idle)
    expect(space.floor[0].position.x).toBe(5.5)
    expect(space.floor[0].position.y).toBeLessThan(4.5)
    const state = create({ arcade: true })
    state.tick = 12 * HZ
    state.chefs[1].position = { x: 6, y: 6.5 }
    state.chefs[2].position = { x: 9, y: 6.5 }
    state.floor.push({ id: 10, item: 'fish', position: { x: 7.5, y: 6.5 }, expiresAt: 1600 })
    applyPower(state, 1, 'magnet')
    applyPower(state, 2, 'magnet')
    moveExpandedItems(state, state.expansion!)
    expect(state.expansion?.magnetOwners[10]).toBe(1)
    expect(state.floor[0].position.x).toBeLessThan(7.5)
  })

  it('pulls a spoiled round to an end before serving and supports shared stove pickup and team freeze', () => {
    const state = create({ mode: 'coop' })
    state.stove = { kind: 'occupied', owner: 1, dish: 'grilledFish', readyAt: 0, burnAt: 180 }
    state.chefs[2].position = { x: 7.5, y: 3.5 }
    applyPower(state, 2, 'ice')
    expect(state.stove).toMatchObject({ burnAt: 420 })
    stepMatch(state, { 1: rest, 2: action })
    expect(state.chefs[2].held).toBe('grilledFish')
    state.expansion!.hearts = 2
    state.expansion!.customers = { pickle: 10, grilledFish: 10, shrimpSatay: 40 }
    state.tick = 10
    readyDish(state, 1, 'pickle')
    expect(stepMatch(state, { 1: action, 2: rest }).some(event => event.kind === 'finished')).toBe(true)
    expect(result(state)).toMatchObject({ team: { survived: false, hearts: 0, missed: 2 } })
    expect(served(state)).toBe(0)
  })
})

function served(state: MatchState) {
  return state.expansion?.transactions.length
}

it.each(Object.keys(MODES).flatMap(mode => Object.keys(MAPS).map(map => [mode as Mode, map as MapId] as const)))(
  'runs %s on %s using the shared online-compatible state', (mode, map) => {
    const state = create({ mode, map })
    for (let i = 0; i < 900; i += 1) stepMatch(state, {
      1: { ...rest, horizontal: 1, vertical: i % 120 < 60 ? 1 : -1 }, 2: idle[2],
    })
    expect(state.tick).toBe(900)
    expect(state.chefs[1].position.x).toBeGreaterThanOrEqual(0.3)
    expect(state.chefs[1].position.x).toBeLessThanOrEqual(14.7)
    if (mode === 'practice') expect(state.chefs[2].position).toEqual({ x: 10.5, y: 3.5 })
    expect(JSON.parse(JSON.stringify(state)).expansion.settings.map).toBe(map)
  },
)
