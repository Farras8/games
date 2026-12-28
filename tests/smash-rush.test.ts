import { describe, expect, it } from 'vitest'
import { continueSmash, createSmash, stepSmash, winningPoint, type SmashState, type Technique }
  from '../src/games/smash-rush/sim'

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
