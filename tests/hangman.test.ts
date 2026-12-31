import { randomUUID } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { io, type Socket } from 'socket.io-client'
import { describe, expect, it } from 'vitest'
import { createGameServer } from '../server/game-server'
import { BRAIN_BRAWL, DAPUR } from '../src/shared/game-catalog'
import { Match, defaults, type Action } from '../src/games/hangman/engine'
import type { ClientEvents, Command, RoomSnapshot, RoomTransfer, ServerEvents } from '../src/games/hangman/protocol'
import { WordQueue, categoryIds, eligible, type Word } from '../src/games/hangman/words'

const giraffe: Word = { answer: 'GIRAFFE', hint: 'Tall spotted animal with a very long neck', category: 'animals' }
const fixed = () => 0.65

describe('Hangman', () => {
  it('uses 1,600 unique answers and balanced category queues without repeats', () => {
    const counts = categoryIds.map(category => eligible([category], 'Normal').length)
    const pool = eligible(categoryIds, 'Normal')
    expect(counts).toEqual(Array(8).fill(200))
    expect(new Set(pool.map(word => word.answer)).size).toBe(1600)
    expect(new Set(pool.map(word => word.hint)).size).toBe(1600)
    for (const word of pool) {
      expect(word.answer).toMatch(/^[A-Z]{3,13}$/)
      expect(word.hint.length).toBeGreaterThan(0)
      expect(word.hint.length).toBeLessThanOrEqual(80)
      expect(word.hint.toUpperCase()).not.toContain(word.answer)
    }
    const queue = new WordQueue(pool, fixed)
    const entries = Array.from({ length: pool.length }, () => queue.take()[0])
    expect(new Set(entries.map(word => word.answer)).size).toBe(1600)
    expect(new Set(entries.slice(0, 8).map(word => word.category)).size).toBe(8)
    expect(queue.take()[0].answer).not.toBe(entries.at(-1)!.answer)
  })

  it('opens every instance of a letter and scores a word guess with the specified penalties', () => {
    const table = new Match('solo', fixed)
    table.add(1, 'Naya')
    table.start(0, giraffe)
    table.tick(3000)
    const send = (kind: 'letter' | 'word', value: string) => table.act(1, { kind, value, epoch: table.epoch }, 3100)
    expect(send('letter', 'a')).toBeUndefined()
    expect(send('letter', 'F')).toBeUndefined()
    expect(send('letter', 'f')).toBeTruthy()
    expect(table.view(1, 3100).board?.pattern.join('')).toBe('___AFF_')
    expect(send('letter', 'X')).toBeUndefined()
    expect(send('word', 'SPLAFFO')).toBeUndefined()
    expect(table.view(1, 3100).board?.lives).toBe(3)
    expect(send('letter', 'Q')).toBeUndefined()
    expect(send('word', 'GIRAFFE')).toBeUndefined()
    table.tick(3100)
    expect(table.view(1, 3100).recap[0]).toMatchObject({ score: 165, answer: 'GIRAFFE' })
  })

  it('hides the first solution during a local duel handoff and gives both players a fresh timer', () => {
    const table = new Match('local', fixed)
    table.add(1, 'Naya')
    table.add(2, 'Farras')
    table.start(0)
    expect(table.view(1, 100).handoff).toBe(1)
    expect(table.view(1, 100).board).toBeUndefined()
    table.act(1, { kind: 'handoff' }, 500)
    table.tick(3500)
    const first = table.view(1, 3500)
    table.tick(63_500)
    expect(table.view(1, 63_500)).toMatchObject({ phase: 'handoff', handoff: 2, recap: [] })
    table.act(2, { kind: 'handoff' }, 99_000)
    table.tick(102_000)
    const second = table.view(2, 102_000)
    expect(second.remaining).toBe(60_000)
    expect(second.board?.category).toBe(first.board?.category)
    expect(second.board?.pattern.length).toBe(first.board?.pattern.length)
    table.tick(162_000)
    const recap = table.view(1, 162_000).recap
    expect(recap).toHaveLength(2)
    expect(recap[0].answer).not.toBe(recap[1].answer)
  })

  it('handles race ties, Co-op turn changes, and Chaos energy without leaking an answer', () => {
    const duel = new Match('online', fixed)
    duel.add(1, 'Naya')
    duel.add(2, 'Farras')
    duel.start(0, giraffe)
    duel.tick(3000)
    duel.act(1, { kind: 'word', value: 'GIRAFFE', epoch: duel.epoch }, 4000)
    expect(duel.view(2, 4010).board?.pattern.join('')).toBe('_______')
    expect(duel.view(2, 4010).recap).toEqual([])
    duel.act(2, { kind: 'word', value: 'GIRAFFE', epoch: duel.epoch }, 4199)
    duel.tick(4199)
    expect(duel.view(1, 4200).roundWinner).toBeUndefined()

    const coop = new Match('online', fixed)
    coop.configure({ ...defaults('online'), mode: 'coop' })
    coop.add(1, 'Naya')
    coop.add(2, 'Farras')
    coop.start(0, giraffe)
    coop.tick(3000)
    const action: Action = { kind: 'letter', value: 'F', epoch: coop.epoch }
    expect(coop.act(1, action, 4000)).toBeUndefined()
    expect(coop.act(1, action, 4001)).toBeTruthy()
    expect(coop.view(2, 4001)).toMatchObject({ turn: 2, board: { lives: 6, pattern: ['_', '_', '_', '_', 'F', 'F', '_'] } })
    coop.tick(19_000)
    expect(coop.view(1, 19_001)).toMatchObject({ turn: 1, board: { lives: 5 } })

    const chaos = new Match('online', fixed)
    chaos.configure({ ...defaults('online'), mode: 'chaos' })
    chaos.add(1, 'Naya')
    chaos.add(2, 'Farras')
    chaos.start(0, giraffe)
    chaos.tick(3000)
    for (const value of 'GIR') chaos.act(1, { kind: 'letter', value, epoch: chaos.epoch }, 4000)
    expect(chaos.view(1, 4000).board?.energy).toBe(4)
    expect(chaos.act(1, { kind: 'power', power: 'shield', epoch: chaos.epoch }, 4100)).toBeUndefined()
    chaos.act(1, { kind: 'letter', value: 'X', epoch: chaos.epoch }, 4200)
    expect(chaos.view(1, 4200).board).toMatchObject({ lives: 6, energy: 2, shield: false })
  })

  it('keeps Time Attack clocks independent, restores Survival life, and eliminates players in Royale', () => {
    const timed = new Match('online', fixed)
    timed.configure({ ...defaults('online'), mode: 'time' })
    for (const seat of [1, 2] as const) timed.add(seat, '')
    timed.start(0, giraffe)
    timed.tick(3000)
    const otherEpoch = timed.view(2, 3000).epoch
    timed.act(1, { kind: 'letter', value: 'X', epoch: timed.epoch }, 4500)
    expect(timed.view(1, 5000).remaining).toBe(86_000)
    expect(timed.view(2, 5000).remaining).toBe(88_000)
    timed.act(1, { kind: 'word', value: 'GIRAFFE', epoch: timed.epoch }, 5000)
    expect(timed.view(1, 5000).remaining).toBe(91_000)
    expect(timed.view(2, 5000).board?.pattern.join('')).toBe('_______')
    expect(timed.act(2, { kind: 'letter', value: 'F', epoch: otherEpoch }, 5100)).toBeUndefined()
    timed.tick(160_000)
    expect(timed.view(1, 160_000).result?.winners).toEqual([1])

    const survival = new Match('solo', fixed)
    survival.configure({ ...defaults('solo'), mode: 'survival', categories: ['animals'] })
    survival.add(1, '')
    survival.start(0, giraffe)
    let now = 3000
    survival.tick(now)
    survival.act(1, { kind: 'letter', value: 'X', epoch: survival.epoch }, now)
    const pool = new WordQueue(eligible(['animals'], 'Normal'), fixed)
    for (const answer of [giraffe.answer, ...pool.take(2).map(word => word.answer)]) {
      expect(survival.act(1, { kind: 'word', value: answer, epoch: survival.epoch }, now)).toBeUndefined()
      survival.tick(now)
      expect(survival.phase).toBe('recap')
      now += 5000
      survival.tick(now)
      now += 3000
      survival.tick(now)
    }
    expect(survival.view(1, now).board?.lives).toBe(10)
    expect(survival.view(1, now).players[0].solved).toBe(3)

    const royale = new Match('online', fixed)
    royale.configure({ ...defaults('online'), mode: 'royale', count: 3 })
    for (const seat of [1, 2, 3] as const) royale.add(seat, '')
    royale.start(0, giraffe)
    royale.tick(3000)
    royale.act(1, { kind: 'word', value: 'GIRAFFE', epoch: royale.epoch }, 5000)
    royale.tick(63_000)
    expect(royale.view(1, 63_000).players.map(player => player.eliminated)).toEqual([false, true, true])
    royale.tick(68_000)
    expect(royale.view(1, 68_000).result?.winners).toEqual([1])
  })

  it('ends Time Attack when the present players finish even if a withdrawn player had extra time', () => {
    const table = new Match('online', fixed)
    table.configure({ ...defaults('online'), mode: 'time', count: 3 })
    for (const seat of [1, 2, 3] as const) table.add(seat, '')
    table.start(0, giraffe)
    table.tick(3000)
    table.act(3, { kind: 'word', value: 'GIRAFFE', epoch: table.view(3, 4000).epoch }, 4000)
    table.remove(3, 5000)
    table.tick(93_000)
    expect(table.view(1, 93_000).result?.winners).toEqual([1, 2])
  })
})

describe('Hangman online', () => {
  it('keeps private words private, deduplicates guesses, resumes a seat, and moves two players to Brain Brawl', async () => {
    let now = 1000
    const server = createGameServer({ origins: [], now: () => now, automatic: false })
    await new Promise<void>(resolve => server.http.listen(0, '127.0.0.1', resolve))
    const endpoint = 'http://127.0.0.1:' + (server.http.address() as AddressInfo).port
    type Peer = Socket<ServerEvents, ClientEvents>
    const peers: Peer[] = []
    const states = new Map<Peer, RoomSnapshot>()
    const wait = (condition: () => unknown) => expect.poll(() => Boolean(condition()), { interval: 5, timeout: 2500 }).toBe(true)
    const step = (delay: number) => server.tick(now += delay)
    const send = (peer: Peer, command: Command, id: string = randomUUID()) => peer.timeout(1600).emitWithAck('action', { id, command })
    function peer() {
      const socket: Peer = io(endpoint + '/hangman', { transports: ['websocket'], forceNew: true, reconnection: false })
      socket.on('state', state => states.set(socket, state))
      peers.push(socket)
      return socket
    }
    async function enter(socket: Peer, code?: string, token?: string) {
      const reply = await socket.timeout(1600).emitWithAck('enter', { code, token })
      if (!reply.ok) throw new Error(reply.message)
      return reply.value.session
    }
    try {
      const host = peer()
      let guest = peer()
      const { code } = await enter(host)
      const { token } = await enter(guest, code)
      expect((await send(host, { kind: 'settings', value: { ...defaults('online'), mode: 'secret' } })).ok).toBe(true)
      await send(host, { kind: 'ready' })
      await send(guest, { kind: 'ready' })
      await send(host, { kind: 'start' })
      await wait(() => states.get(host)?.choices.length === 3 && states.get(guest)?.phase === 'choose')
      expect(states.get(guest)!.choices).toEqual([])
      const solution = states.get(host)!.choices[0].answer
      await send(host, { kind: 'choose', index: 0, epoch: states.get(host)!.epoch })
      step(3000)
      await wait(() => states.get(guest)?.phase === 'play')
      expect(states.get(guest)!.board?.pattern.join('')).toBe('_'.repeat(solution.length))
      expect(states.get(guest)!.board?.hint).toBeUndefined()
      expect(JSON.stringify(states.get(guest))).not.toContain(solution)
      const request = randomUUID()
      const letter: Command = { kind: 'letter', value: solution[0], epoch: states.get(guest)!.epoch }
      await send(guest, letter, request)
      await send(guest, letter, request)
      guest.disconnect()
      await wait(() => states.get(host)?.players[1]?.connected === false)
      step(10_000)
      guest = peer()
      expect((await enter(guest, code, token)).seat).toBe(2)
      await wait(() => states.get(guest)?.board?.used.includes(solution[0]))
      expect(states.get(guest)?.players[1].attempts).toBe(1)
      await send(guest, { kind: 'word', value: solution, epoch: states.get(guest)!.epoch })
      step(40)
      await wait(() => states.get(guest)?.phase === 'recap')
      expect(states.get(guest)?.recap[0].answer).toBe(solution)

      for (let round = 1; round < 6; round++) {
        step(5000)
        step(30_000)
        step(3000)
        step(60_000)
      }
      step(5000)
      await wait(() => states.get(guest)?.phase === 'result')
      expect((await send(host, { kind: 'switch', destination: BRAIN_BRAWL })).ok).toBe(true)
      await wait(() => states.get(guest)?.proposal)
      const proposal = states.get(host)!.proposal!.id
      await send(guest, { kind: 'switch-reply', proposal, response: 'accept' })
      const loaded = [host, guest].map(client => new Promise<RoomTransfer>(resolve => client.once('transfer', resolve)))
      for (const client of [host, guest]) await send(client, { kind: 'switch-loaded', proposal, success: true })
      expect(await Promise.all(loaded)).toMatchObject([
        { game: BRAIN_BRAWL, session: { code, seat: 1 } }, { game: BRAIN_BRAWL, session: { code, seat: 2, token } },
      ])
    } finally {
      peers.forEach(client => client.disconnect())
      await server.close()
    }
  })
})
