import { randomUUID } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { io, type Socket } from 'socket.io-client'
import { describe, expect, it } from 'vitest'
import { createGameServer } from '../server/game-server'
import { BRAIN_BRAWL, COLOR_CLASH, DAPUR } from '../src/shared/game-catalog'
import { Table, defaults, schedule, scoreRound, seats, type Command } from '../src/games/brain-brawl/engine'
import { check, createChallenge, games, pipeAnswer, type Difficulty } from '../src/games/brain-brawl/puzzles'
import { BRAIN_VERSION, type BrainClientEvents, type BrainServerEvents, type BrainSnapshot } from '../src/games/brain-brawl/protocol'
import { COLOR_VERSION, type CardClientEvents, type CardServerEvents, type CardSnapshot } from '../src/games/color-clash/protocol'

function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2 ** 32
  }
}

describe('Brain Brawl rules', () => {
  it('generates usable content at all levels and matches the scoring examples', () => {
    expect(scoreRound(2, 1, 3, false, 0).total).toBe(59)
    expect(scoreRound(3, 0, 3, true, 3).total).toBe(200)
    expect(scoreRound(3, 0, 3, true, 3, 2).total).toBe(400)
    expect(scoreRound(3, 0, 3, true, 3, 1, 2).total).toBe(300)
    const source = random(78)
    for (const game of games) for (const level of [0, 1, 2] as Difficulty[]) for (let i = 0; i < 4; i++) {
      const value = createChallenge(game, level, source)
      expect(value.total).toBeGreaterThan(0)
      for (const task of value.tasks) {
        const { puzzle } = task
        if (puzzle.kind === 'slide') {
          expect(puzzle.cells?.slice().sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
        } else {
          expect(check(task, puzzle.kind === 'pipes' ? pipeAnswer(task) : task.solution), game[1]).toBe(true)
        }
        if (puzzle.kind === 'choice') expect(puzzle.options?.[task.solution as number]).toBeDefined()
      }
    }
    const match = schedule(defaults, source, 4)
    expect(new Set(match.map(g => g[0])).size).toBe(7)
    expect(new Set(match.map(g => g[2])).size).toBe(5)
  })

  it('hides memory material after observation and keeps each local turn private', () => {
    const table = new Table('local', random(9))
    table.add(1, 'Naya')
    table.add(2, 'Farras')
    table.command(1, { kind: 'settings', settings: { ...defaults, difficulty: 1, format: 'Custom Battle', length: 3, types: ['I04'] } }, 100)
    expect(table.command(1, { kind: 'start' }, 100)).toBeUndefined()
    table.tick(3100)
    table.tick(7100)
    expect(table.phase).toBe('handoff')
    expect(table.view(2, 7200).puzzle).toBeUndefined()
    table.command(1, { kind: 'take' }, 7200)
    const watching = table.view(1, 7200)
    expect(watching.puzzle?.highlight).toHaveLength(5)
    expect(table.view(2, 7200).puzzle).toBeUndefined()
    table.tick(11200)
    const answering = table.view(1, 11200)
    expect(answering.puzzle?.highlight).toBeUndefined()
    expect(table.command(1, { kind: 'answer', phase: answering.phaseId, slot: 0, value: watching.puzzle!.highlight! }, 11400)).toBeUndefined()
    expect(table.phase).toBe('handoff')
    table.command(2, { kind: 'take' }, 22_000)
    const secondWatch = table.view(2, 22_000)
    expect(secondWatch.puzzle?.highlight).not.toEqual(watching.puzzle?.highlight)
    table.tick(26_000)
    expect(table.view(2, 26_000).deadline).toBe(47_000)
  })

  it('eliminates competitors by stage and supports a rematch with every seat restored', () => {
    const table = new Table('online', random(93))
    table.capacity = 4
    for (const seat of seats) table.add(seat, 'Pemain ' + seat)
    table.command(1, { kind: 'settings', settings: { ...defaults, mode: 'Royale' } }, 100)
    for (const seat of seats) table.command(seat, { kind: 'ready' }, 110)
    expect(table.command(1, { kind: 'start' }, 120)).toBeUndefined()
    for (let now = 5000; now < 1_500_000 && table.phase !== 'result'; now += 5000) table.tick(now)
    expect(table.phase).toBe('result')
    expect(table.view(1, 1_500_000).winners).toHaveLength(4)
    for (const seat of seats) table.command(seat, { kind: 'rematch' }, 1_500_100)
    expect(table.phase).toBe('countdown')
    expect(table.active).toHaveLength(4)
  })

  it('applies Shield before Sabotage and counts down from a consensual online pause', () => {
    const table = new Table('online', () => .85)
    for (const seat of [1, 2] as const) table.add(seat, 'Pemain ' + seat)
    table.command(1, { kind: 'settings', settings: { ...defaults, mode: 'Party', format: 'Custom Battle', length: 3, types: ['L01'] } }, 100)
    table.command(1, { kind: 'ready' }, 100)
    table.command(2, { kind: 'ready' }, 100)
    table.command(1, { kind: 'start' }, 100)
    table.tick(3100)
    table.tick(7100)
    table.tick(32_100)
    expect(table.phase).toBe('review')
    table.command(2, { kind: 'next' }, 32_110)
    table.command(1, { kind: 'pause' }, 32_120)
    expect(table.pausedAt).toBeNull()
    table.command(2, { kind: 'pause' }, 32_130)
    expect(table.pausedAt).toBe(32_130)
    table.command(1, { kind: 'resume' }, 33_000)
    table.command(2, { kind: 'resume' }, 33_100)
    expect(table.view(1, 33_100).restartAt).toBe(36_100)
    table.tick(36_100)
    table.command(1, { kind: 'next' }, 36_200)
    table.command(2, { kind: 'next' }, 36_300)
    expect(table.phase).toBe('items')
    const phase = table.view(1, 36_400).phaseId
    const offers = table.view(1, 36_400).itemOffers
    expect(offers).toContain('Shield')
    expect(table.command(1, { kind: 'item', phase, item: 'Shield' }, 36_400)).toBeUndefined()
    expect(table.view(2, 36_400).itemOffers).toContain('Sabotage')
    expect(table.command(2, { kind: 'item', phase, item: 'Sabotage', target: 1 }, 36_450)).toBeUndefined()
    expect(table.view(1, 36_460).blocked).toBe(true)
    expect(table.phase).toBe('brief')
    expect(table.view(1, 36_460).disrupted).toBe(false)
  })
})

describe('Brain Brawl room', () => {
  it('completes a four-seat round, preserves a recovered answer, and moves four humans to UNO by consent', async () => {
    let now = 1000
    const server = createGameServer({ origins: [], now: () => now, automatic: false })
    await new Promise<void>(resolve => server.http.listen(0, '127.0.0.1', resolve))
    const endpoint = 'http://127.0.0.1:' + (server.http.address() as AddressInfo).port
    type Brain = Socket<BrainServerEvents, BrainClientEvents>
    type Card = Socket<CardServerEvents, CardClientEvents>
    const sockets: (Brain | Card)[] = []
    const states = new Map<Brain, BrainSnapshot>()
    const cards = new Map<Card, CardSnapshot>()
    const options = { forceNew: true, transports: ['websocket'], reconnection: false }
    const wait = (condition: () => unknown) => expect.poll(() => Boolean(condition()), { interval: 5, timeout: 2000 }).toBe(true)
    async function brain() {
      const socket: Brain = io(endpoint + '/brain-brawl', options)
      socket.on('state', view => states.set(socket, view))
      socket.on('timing:probe', ack => ack())
      sockets.push(socket)
      await wait(() => socket.connected)
      return socket
    }
    async function card() {
      const socket: Card = io(endpoint + '/color-clash', options)
      socket.on('table', view => cards.set(socket, view))
      sockets.push(socket)
      await wait(() => socket.connected)
      return socket
    }
    async function enter(socket: Brain, code?: string, token?: string) {
      const reply = await socket.timeout(1600).emitWithAck('enter', { version: BRAIN_VERSION, code, token })
      if (!reply.ok) throw new Error(reply.message)
      return reply.value.session
    }
    const send = (socket: Brain, command: Command, id: string = randomUUID()) =>
      socket.timeout(1800).emitWithAck('command', { id, command })
    const tick = (diff: number) => server.tick(now += diff)
    try {
      const clients = await Promise.all(seats.map(brain))
      const host = clients[0]
      const initial = await enter(host)
      const code = initial.code
      await send(host, { kind: 'capacity', count: 4 })
      const second = await enter(clients[1], code)
      await send(host, { kind: 'fill' })
      await send(host, { kind: 'settings', settings: { ...defaults, difficulty: 1, format: 'Custom Battle', length: 3, types: ['I02'] } })
      await send(host, { kind: 'ready' })
      await send(clients[1], { kind: 'ready' })
      expect((await send(host, { kind: 'start' })).ok).toBe(true)
      tick(3000)
      tick(4000)
      await wait(() => states.get(host)?.phase === 'watch')
      const digits = states.get(host)!.puzzle!.observe!
      expect(digits).toHaveLength(6)
      tick(3000)
      await wait(() => states.get(clients[1])?.phase === 'answer')
      const view = states.get(clients[1])!
      expect(view.puzzle!.observe).toBeUndefined()
      const answer = { kind: 'answer', phase: view.phaseId, slot: 0, value: digits } as const
      const id = randomUUID()
      expect((await send(clients[1], answer, id)).ok).toBe(true)
      expect((await send(clients[1], answer, id)).ok).toBe(true)
      clients[1].disconnect()
      await wait(() => states.get(host)?.players[1]?.away !== undefined)
      clients[1] = await brain()
      expect((await enter(clients[1], code, second.token)).seat).toBe(2)
      await wait(() => states.get(clients[1])?.done)
      expect((await send(host, answer)).ok).toBe(true)
      tick(12_001)
      await wait(() => states.get(host)?.phase === 'review')
      expect(states.get(host)!.review!.scores[1].right).toBe(1)
      expect(states.get(host)!.review!.scores[1].details).toBeUndefined()
      for (let i = 0; i < 20 && states.get(host)?.phase !== 'result'; i++) {
        const id = states.get(host)!.phaseId
        tick(40_000)
        await wait(() => states.get(host)?.phaseId !== id)
      }
      expect(states.get(host)?.phase).toBe('result')
      await send(host, { kind: 'lobby' })
      await send(host, { kind: 'bot', seat: 3, level: null })
      await send(host, { kind: 'bot', seat: 4, level: null })
      await enter(clients[2], code)
      await enter(clients[3], code)
      expect((await send(host, { kind: 'switch', destination: DAPUR })).ok).toBe(false)
      expect((await send(host, { kind: 'switch', destination: COLOR_CLASH })).ok).toBe(true)
      await wait(() => states.get(clients[3])?.proposal)
      const proposal = states.get(host)!.proposal!.id
      for (const client of clients.slice(1)) await send(client, { kind: 'switch-reply', proposal, response: 'accept' })
      const arrivals = clients.map(client => new Promise<Parameters<BrainServerEvents['transfer']>[0]>(resolve => client.once('transfer', resolve)))
      for (const client of clients) expect((await send(client, { kind: 'switch-loaded', proposal, success: true })).ok).toBe(true)
      const transferred = await Promise.all(arrivals)
      expect(transferred.map(event => event.game)).toEqual(seats.map(() => COLOR_CLASH))
      const uno = await Promise.all(seats.map(card))
      for (const [index, event] of transferred.entries()) {
        const reply = await uno[index].timeout(1600).emitWithAck('enter', { version: COLOR_VERSION, key: randomUUID(), code, token: event.session.token })
        expect(reply.ok).toBe(true)
      }
      const find = await clients[0].timeout(1600).emitWithAck('resolve-room', code)
      expect(find).toEqual({ ok: true, value: COLOR_CLASH })
      const cardSend = (socket: Card, command: Parameters<CardClientEvents['command']>[0]['command']) =>
        socket.timeout(1800).emitWithAck('command', { id: randomUUID(), command })
      expect((await cardSend(uno[0], { kind: 'switch', destination: BRAIN_BRAWL })).ok).toBe(true)
      await wait(() => cards.get(uno[3])?.proposal)
      const back = cards.get(uno[3])!.proposal!.id
      for (const client of uno.slice(1)) await cardSend(client, { kind: 'switch-reply', proposal: back, response: 'accept' })
      const returns = uno.map(client => new Promise<Parameters<CardServerEvents['move:brain']>[0]>(resolve => client.once('move:brain', resolve)))
      for (const client of uno) expect((await cardSend(client, { kind: 'switch-loaded', proposal: back, success: true })).ok).toBe(true)
      expect((await Promise.all(returns)).map(session => session.seat)).toEqual(seats)
      expect(await clients[0].timeout(1600).emitWithAck('resolve-room', code)).toEqual({ ok: true, value: BRAIN_BRAWL })
    } finally {
      for (const socket of sockets) socket.disconnect()
      await server.close()
    }
  })
})
