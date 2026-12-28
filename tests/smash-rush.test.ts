import { describe, expect, it } from 'vitest'
import { canSmashNow, continueSmash, createSmash, smashDemo, smashPracticePrompt, stepSmash, winningPoint,
  type SmashInput, type SmashState, type Technique }
  from '../src/games/smash-rush/sim'
import { DEFAULT_RULES } from '../src/games/smash-rush/rules'
import { medalFor } from '../src/games/smash-rush/tour'

function step(state: SmashState, playerOne?: Technique, playerTwo?: Technique) {
  stepSmash(state, { 1: { direction: 0, technique: playerOne }, 2: { direction: 0, technique: playerTwo } })
}

function advance(state: SmashState, steps: number) {
  for (let tick = 0; tick < steps; tick += 1) step(state)
}

describe('Smash Rush', () => {
  it('starts a single automatic serve after five seconds, then awards an untouched point once', () => {
    const match = createSmash()
    advance(match, 299)
    expect(match.phase).toBe('serve')
    step(match)
    expect(match.hits).toBe(1)
    expect(match.phase).toBe('rally')
    advance(match, 90)
    expect(match.phase).toBe('point')
    expect(match.score).toEqual({ 1: 1, 2: 0 })
    advance(match, 70)
    expect(match.phase).toBe('serve')
    expect(match.server).toBe(1)
    expect(match.score[1]).toBe(1)
  })

  it('keeps the target at seven with a two-point margin and caps deuce at ten', () => {
    expect(winningPoint(7, 5, 'classic')).toBe(true)
    expect(winningPoint(7, 6, 'classic')).toBe(false)
    expect(winningPoint(8, 6, 'classic')).toBe(true)
    expect(winningPoint(10, 9, 'classic')).toBe(true)
    expect(winningPoint(1, 0, 'point')).toBe(true)
  })

  it('waits between games, alternates first service and finishes a two-game sweep', () => {
    const match = createSmash('series')
    match.score[1] = 6
    step(match, 'hit')
    advance(match, 190)
    expect(match.phase).toBe('between')
    expect(match.wins[1]).toBe(1)
    continueSmash(match)
    expect(match.server).toBe(2)
    expect(match.score[1]).toBe(0)
    match.score[2] = 7
    match.score[1] = 9
    step(match, undefined, 'lob')
    advance(match, 195)
    expect(match.phase).toBe('serve')
    expect(match.score[2]).toBe(8)
    // Win the second game on a legal P1 serve after an interrupted test rally.
    match.server = 1
    match.players[1].x = -2.4
    match.shuttle = { x: -2.03, y: 1.08 }
    step(match, 'hit')
    advance(match, 190)
    expect(match.winner).toBe(1)
    expect(match.wins[1]).toBe(2)
    expect(match.games).toHaveLength(2)
  })

  it('returns a reachable shuttle with Perfect and rejects an unaffordable smash without draining stamina', () => {
    const match = createSmash()
    step(match, 'hit')
    for (let tick = 0; tick < 100 && match.shuttle.x < 1.65; tick += 1) step(match)
    const player = match.players[2]
    player.x = match.shuttle.x
    player.stamina = 25
    player.spentAt = match.tick
    step(match, undefined, 'smash')
    expect(match.last).toEqual({ player: 2, shot: 'hit' })
    expect(match.feedback?.text).toBe('Stamina rendah')
    expect(player.stamina).toBe(25)

    for (let tick = 0; tick < 100; tick += 1) {
      if (match.shuttle.x <= -.35 && match.shuttle.y <= 2.15 && match.shuttle.y > .3) break
      step(match)
    }
    match.players[1].x = match.shuttle.x
    step(match, 'hit')
    expect(match.stats[1].perfect).toBe(1)
  })

  it('keeps a matching replay deterministic', () => {
    const one = createSmash()
    const two = createSmash()
    for (let tick = 0; tick < 430; tick += 1) {
      const stroke = tick % 12 === 0 ? 'lob' : undefined
      step(one, stroke, 'hit')
      step(two, stroke, 'hit')
    }
    expect(one).toEqual(two)
  })
})

describe('Smash Rush v2 rules', () => {
  const tick = (state: SmashState, one: Partial<SmashInput> = {}, two: Partial<SmashInput> = {}) =>
    stepSmash(state, { 1: { direction: 0, ...one }, 2: { direction: 0, ...two } })

  function receiving(state: SmashState, who: 1 | 2, stroke: 'hit' | 'smash' = 'hit', x = 2, y = 1.8) {
    const side = who === 1 ? -1 : 1
    state.players[who].x = side * x
    state.players[who].recovery = 0
    state.phase = 'rally'
    state.served = true
    state.hits = 2
    state.last = { player: who === 1 ? 2 : 1, shot: stroke }
    state.shuttle = { x: side * x, y }
    state.flight = { ...state.shuttle, start: state.tick, duration: 48, target: side * 4, arc: 0 }
  }

  it('mirrors bidirectionally aimed shots, keeping Classic neutral', () => {
    const duel = { ...DEFAULT_RULES, mode: 'duel' } as const
    const left = createSmash('classic', 1, duel)
    const right = createSmash('classic', 1, duel)
    const classic = createSmash()
    receiving(left, 1)
    receiving(right, 2)
    receiving(classic, 1)
    tick(left, { technique: 'hit', aim: 1 })
    tick(right, {}, { technique: 'hit', aim: -1 })
    tick(classic, { technique: 'hit', aim: 1 })
    expect([left.flight?.target, right.flight?.target, classic.flight?.target]).toEqual([2.4, -2.4, 3.4])
  })

  it('locks aim while waiting for contact and turns only a Perfect hit against Smash into a block', () => {
    const duel = { ...DEFAULT_RULES, mode: 'duel' } as const
    const queued = createSmash('classic', 1, duel)
    receiving(queued, 1, 'smash', 2, 2.22)
    tick(queued, { technique: 'hit', aim: -1 })
    tick(queued, { direction: 1, aim: 1 })
    advance(queued, 5)
    expect(queued.last?.shot).toBe('hit')
    expect(queued.flight?.target).toBe(4.4)
    const ready = createSmash('classic', 1, duel)
    receiving(ready, 1, 'smash')
    tick(ready, { technique: 'hit', aim: -1 })
    expect(ready.last?.shot).toBe('block')
    expect(ready.flight?.target).toBe(1.25)
    expect(ready.stats[1]).toMatchObject({ perfect: 1, blocks: 1 })
  })

  it('keeps Fire Smash armed through a failed shot and charges only a legal smash', () => {
    const match = createSmash('classic', 1, { ...DEFAULT_RULES, mode: 'chaos' })
    receiving(match, 1)
    match.players[1].meter = 100
    tick(match, { ultimate: 0 })
    tick(match, { technique: 'smash' })
    expect(match.players[1]).toMatchObject({ meter: 100, used: false })
    expect(match.last?.shot).toBe('hit')
    receiving(match, 1, 'hit', .8, 2.1)
    tick(match, { technique: 'smash' })
    expect(match.last?.shot).toBe('smash')
    expect(match.flight?.effect).toBe('fire')
    expect(match.flight!.duration).toBeGreaterThanOrEqual(24)
    expect(match.players[1]).toMatchObject({ meter: 20, used: true, armedAt: null, stamina: 70 })
  })

  it('ends Reli Kompak on the twentieth legal crossing at the time limit', () => {
    const match = createSmash('classic', 2, { ...DEFAULT_RULES, mode: 'team' })
    expect(match.server).toBe(1)
    match.phase = 'rally'
    match.served = true
    match.hits = 2
    match.last = { player: 1, shot: 'feed' }
    match.flight = { start: 0, duration: 24, x: -.1, y: 2.2, target: 3, arc: 2 }
    Object.assign(match.team!, { remaining: 1, total: 19 })
    tick(match)
    expect(match.team).toMatchObject({ won: true, total: 20, remaining: 0, contribution: { 1: 1, 2: 0 } })
    expect(match.phase).toBe('finished')
    expect(match.score).toEqual({ 1: 0, 2: 0 })
  })

  it('requires both the rival mission and a low opponent score for a gold medal', () => {
    const match = createSmash('classic', 1, { ...DEFAULT_RULES, mode: 'duel' })
    match.winner = 1
    match.stats[1].blocks = 1
    match.score = { 1: 7, 2: 4 }
    expect(medalFor(match, 3)).toBe(3)
    expect(medalFor(match, 4)).toBe(1)
    match.score[2] = 5
    expect(medalFor(match, 3)).toBe(2)
  })

  it('demonstrates a near target and a block with playable practice trajectories', () => {
    for (const training of ['aim', 'block'] as const) {
      const match = createSmash('classic', 2, { ...DEFAULT_RULES, mode: 'duel' })
      match.players[1].x = -2.1
      for (let i = 0; i < 180 && match.phase !== 'point'; i += 1) {
        stepSmash(match, { 1: smashDemo(match, training), 2: { direction: 0 } }, training)
      }
      expect(match.point).toMatchObject({ player: 1, reason: 'in', x: training === 'aim' ? 2.4 : 1.25 })
      if (training === 'block') expect(match.stats[1].blocks).toBe(1)
    }
  })

  it('gives the smash practice player time to react to the jump and swing cues', () => {
    const match = createSmash('classic', 2, { ...DEFAULT_RULES, mode: 'duel' })
    let jumpAt: number | undefined
    let swingAt: number | undefined
    for (let i = 0; i < 250 && match.phase !== 'point'; i += 1) {
      if (jumpAt === undefined && smashPracticePrompt(match) === 'Lompat sekarang!') jumpAt = i + 12
      if (swingAt === undefined && canSmashNow(match, 1)) swingAt = i + 12
      stepSmash(match, {
        1: { direction: 0, jump: i === jumpAt, technique: i === swingAt ? 'smash' : undefined },
        2: { direction: 0 },
      }, 'smash')
    }
    expect(jumpAt).toBeDefined()
    expect(swingAt).toBeDefined()
    expect(match.stats[1].smashes).toBe(1)
    expect(match.point).toMatchObject({ player: 1, reason: 'in' })
  })

  it('explains how to serve when Smash is pressed before the rally', () => {
    const match = createSmash()
    tick(match, { technique: 'smash' })
    expect(match.phase).toBe('serve')
    expect(match.feedbackByPlayer[1]?.text).toBe('Servis pakai Pukul atau Lob')
  })
})
