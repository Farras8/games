import { randomUUID } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { io, type Socket } from 'socket.io-client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createGameServer } from '../server/game-server'
import { COLOR_CLASH, DAPUR } from '../src/shared/game-catalog'
import { PROTOCOL, type ClientEvents, type RoomSnapshot, type ServerEvents } from '../src/shared/protocol'
import { decide } from '../src/games/color-clash/bot'
import { COLOR_VERSION, type CardClientEvents, type CardServerEvents, type CardSnapshot } from '../src/games/color-clash/protocol'
import { deck, defaults, SEATS } from '../src/games/color-clash/rules'
import { Round } from '../src/games/color-clash/sim'
import { human, Table, type Command } from '../src/games/color-clash/table'

function randomSequence(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2 ** 32
  }
}

describe('Color Clash rules', () => {
  it('plays through all nine seat combinations with no lost cards', () => {
    for (const capacity of [2, 3, 4]) {
      for (let humans = 1; humans <= capacity; humans++) {
        const table = new Table(humans === 1 ? 'solo' : 'local', randomSequence(humans * 5 + capacity))
        table.capacity = capacity
        for (const seat of SEATS.slice(0, humans)) table.add(seat, human('Pemain ' + seat))
        expect(table.command(1, { kind: 'fill' }, 0)).toBeUndefined()
        expect(table.command(1, { kind: 'start' }, 0)).toBeUndefined()
        table.tick(3000)
        const round = table.round!
        expect(round.pile.length).toBe(104 - capacity * 7 - 1)
        for (let now = 3050; table.phase === 'playing' && now < 1_500_000; now += 50) {
          table.tick(now)
          if (table.phase !== 'playing') break
          for (const by of table.humans) {
            const action = decide(round.view(by), by, 'Normal', () => 0.7, false)
            if (!action) continue
            table.command(by, { kind: 'action', round: table.roundId, step: round.step, action }, now)
            break
          }
        }
        expect(round.result).toBeDefined()
        const cards = [...round.hands.values()].flat().concat(round.pile, round.discard)
        expect(cards).toHaveLength(104)
        expect(new Set(cards.map(card => card.id)).size).toBe(104)
      }
    }
  })

  it('spends Jejak only on a valid play and settles a final Badai after challenge', () => {
    const round = new Round([1, 2], { ...defaults }, 2, 0, randomSequence(3), true)
    const [blue, coral, storm] = round.view(1).hand
    expect(round.act(1, { kind: 'play', card: coral.id, trace: true }, 0)).toBe(false)
    expect(round.traces.has(1)).toBe(true)
    expect(round.act(1, { kind: 'play', card: blue.id }, 1)).toBe(true)
    const match = round.view(2).hand.find(card => card.color === 'blue')!
    expect(round.act(2, { kind: 'play', card: match.id }, 2)).toBe(true)
    expect(round.act(1, { kind: 'play', card: coral.id, trace: true, call: true }, 3)).toBe(true)
    expect(round.traces.has(1)).toBe(false)
    expect(round.act(2, { kind: 'draw' }, 4)).toBe(true)
    expect(round.act(1, { kind: 'play', card: storm.id, color: 'purple' }, 5)).toBe(true)
    expect(round.result).toBeUndefined()
    expect(round.view(2).kind).toBe('storm')
    expect(round.act(2, { kind: 'challenge' }, 6)).toBe(true)
    expect(round.result).toMatchObject({ winner: 1, counts: [0, 9] })
  })

  it('validates overlapping decisions, stacking and concealed challenge information', () => {
    const round = new Round([1, 2, 3, 4], { ...defaults, stacking: true }, 4, 0, randomSequence(6))
    const cards = deck()
    const draw = cards.filter(card => card.kind === 'draw2' && card.color === round.color)
    round.hands.set(1, [...round.hands.get(1)!, draw[0]])
    round.hands.set(2, [...round.hands.get(2)!, draw[1]])
    expect(round.act(1, { kind: 'play', card: draw[0].id }, 1)).toBe(true)
    expect(round.act(1, { kind: 'draw' }, 2)).toBe(false)
    expect(round.act(2, { kind: 'challenge' }, 2)).toBe(false)
    expect(round.act(2, { kind: 'play', card: draw[1].id }, 3)).toBe(true)
    expect(round.view(3).debt).toBe(4)
    expect(round.act(3, { kind: 'accept' }, 4)).toBe(true)
    expect(round.view(3).hand.length).toBe(11)
    expect(round.view(4).turn).toBe(4)
    expect(JSON.stringify(round.view(4))).not.toContain('"risk"')
  })
})

describe('Color Clash online', () => {
  let time: number
  let server: ReturnType<typeof createGameServer>
  let endpoint: string
  let closeClients: (() => void)[]
  type Client = Socket<CardServerEvents, CardClientEvents>
  type DuelClient = Socket<ServerEvents, ClientEvents>
  const snapshots = new Map<Client, CardSnapshot>()
  const duelSnapshots = new Map<DuelClient, RoomSnapshot>()
  const wait = (predicate: () => unknown) => expect.poll(() => Boolean(predicate()), { interval: 8, timeout: 1500 }).toBe(true)

  beforeEach(async () => {
    time = 1000
    closeClients = []
    snapshots.clear()
    duelSnapshots.clear()
    server = createGameServer({ origins: [], now: () => time, automatic: false })
    await new Promise<void>(resolve => server.http.listen(0, '127.0.0.1', resolve))
    endpoint = 'http://127.0.0.1:' + (server.http.address() as AddressInfo).port
  })

  afterEach(async () => {
    closeClients.forEach(close => close())
    await server.close()
  })

  const options = { transports: ['websocket'], forceNew: true, reconnection: false, autoConnect: false }
  async function open(client: Client | DuelClient) {
    closeClients.push(() => client.disconnect())
    client.connect()
    await wait(() => client.connected)
  }
  async function connect() {
    const client: Client = io(endpoint + '/color-clash', options)
    client.on('table', view => snapshots.set(client, view))
    await open(client)
    return client
  }
  async function duel() {
    const client: DuelClient = io(endpoint, options)
    client.on('match:snapshot', view => duelSnapshots.set(client, view))
    await open(client)
    return client
  }
  async function enter(client: Client, code?: string, token?: string) {
    const reply = await client.timeout(1500).emitWithAck('enter', { version: COLOR_VERSION, key: randomUUID(), code, token })
    if (!reply.ok) throw new Error(reply.message)
    return reply.value
  }
  function send(client: Client, command: Command, id: string = randomUUID()) {
    return client.timeout(1500).emitWithAck('command', { id, command })
  }
  function tick(ms: number) { server.tick(time += ms) }
  async function start(clients: Client[]) {
    for (const client of clients) expect((await send(client, { kind: 'ready' })).ok).toBe(true)
    expect((await send(clients[0], { kind: 'start' })).ok).toBe(true)
    tick(3000)
    await wait(() => clients.every(client => snapshots.get(client)?.phase === 'playing'))
  }

  it('admits two humans and two bots and finishes a complete online round', async () => {
    const first = await connect()
    const second = await connect()
    const { session } = await enter(first)
    await enter(second, session.code)
    await send(first, { kind: 'capacity', count: 4 })
    await send(first, { kind: 'fill' })
    await start([first, second])
    const seats = snapshots.get(first)!.seats
    expect(seats.map(item => item.player?.type)).toEqual(['human', 'human', 'bot', 'bot'])
    expect(snapshots.get(first)!.round!.pile).toBe(75)
    for (let turn = 0; turn < 300 && snapshots.get(first)?.phase === 'playing'; turn++) {
      const state = snapshots.get(first)!
      const round = state.round!
      const client = [first, second].find(item => snapshots.get(item)?.seat === round.turn)
      if (client && !['last', 'jump'].includes(round.kind)) {
        const myView = snapshots.get(client)!
        if (myView.round?.step !== round.step) await wait(() => snapshots.get(client)?.round?.step === round.step)
        const action = decide(snapshots.get(client)!.round!, snapshots.get(client)!.seat!, 'Normal', () => 0.95, false)!
        const command = { kind: 'action', round: state.roundId, step: round.step, action } as const
        const id = randomUUID()
        expect((await send(client, command, id)).ok).toBe(true)
        expect((await send(client, command, id)).ok).toBe(true)
      } else {
        tick(8500)
        tick(1600)
      }
      await wait(() => snapshots.get(first)?.revision !== state.revision)
    }
    expect(snapshots.get(first)?.round?.result).toBeDefined()
    expect(snapshots.get(second)?.round?.result).toEqual(snapshots.get(first)?.round?.result)
  })

  it('keeps four hands separate, resumes seat 3, replaces seat 4, and rejects a fifth', async () => {
    const clients = await Promise.all(Array.from({ length: 5 }, connect))
    const first = await enter(clients[0])
    await send(clients[0], { kind: 'capacity', count: 4 })
    const admitted = [first]
    for (const client of clients.slice(1, 4)) admitted.push(await enter(client, first.session.code))
    await expect(enter(clients[4], first.session.code)).rejects.toThrow('Room penuh')
    await start(clients.slice(0, 4))
    const hands = clients.slice(0, 4).map(client => snapshots.get(client)!.round!.hand)
    expect(hands.map(hand => hand.length)).toEqual([7, 7, 7, 7])
    expect(new Set(hands.flat().map(card => card.id)).size).toBe(28)
    clients[2].disconnect()
    await wait(() => snapshots.get(clients[0])?.seats[2].player?.away != null)
    const restored = await connect()
    const response = await enter(restored, first.session.code, admitted[2].session.token)
    expect(response.session.seat).toBe(3)
    expect(response.snapshot.round?.hand).toEqual(hands[2])
    clients[3].disconnect()
    await wait(() => snapshots.get(clients[0])?.seats[3].player?.away != null)
    tick(30_001)
    await wait(() => snapshots.get(clients[0])?.seats[3].player?.substitute)
    const fourth = await connect()
    expect((await enter(fourth, first.session.code, admitted[3].session.token)).session.seat).toBe(4)
  })

  it('preserves code and seats when two players switch both ways', async () => {
    const first = await duel()
    const second = await duel()
    const entry = () => ({ requestId: randomUUID(), version: PROTOCOL })
    const a = await first.timeout(1500).emitWithAck('room:create', entry())
    if (!a.ok) throw new Error(a.message)
    const b = await second.timeout(1500).emitWithAck('room:join', { ...entry(), code: a.value.code })
    if (!b.ok) throw new Error(b.message)
    const scope = (client: DuelClient) => {
      const { id, round, phaseEpoch, gameEpoch, gameId } = duelSnapshots.get(client)!
      return { id, round, phaseEpoch, gameEpoch, gameId }
    }
    await wait(() => duelSnapshots.get(second))
    expect((await first.timeout(1500).emitWithAck('room:propose-game', {
      ...scope(first), destination: COLOR_CLASH, requestId: randomUUID(),
    })).ok).toBe(true)
    await wait(() => duelSnapshots.get(second)?.gameProposal)
    const proposalId = duelSnapshots.get(second)!.gameProposal!.id
    expect((await second.timeout(1500).emitWithAck('room:respond-game', { ...scope(second), proposalId, response: 'accept' })).ok).toBe(true)
    await wait(() => duelSnapshots.get(first)?.gameProposal?.stage === 'load')
    for (const client of [first, second]) {
      expect((await client.timeout(1500).emitWithAck('room:game-loaded', { ...scope(client), proposalId, success: true })).ok).toBe(true)
    }
    const cards = await Promise.all([connect(), connect()])
    const seats = await Promise.all(cards.map((client, index) => enter(client, a.value.code, index ? b.value.token : a.value.token)))
    expect(seats.map(view => view.session.seat)).toEqual([1, 2])
    expect((await send(cards[0], { kind: 'switch', destination: DAPUR })).ok).toBe(true)
    await wait(() => snapshots.get(cards[1])?.proposal)
    const proposal = snapshots.get(cards[1])!.proposal!.id
    expect((await send(cards[1], { kind: 'switch-reply', proposal, response: 'accept' })).ok).toBe(true)
    const transferred = cards.map(client => new Promise<Parameters<CardServerEvents['transfer']>[0]>(resolve => client.once('transfer', resolve)))
    await send(cards[0], { kind: 'switch-loaded', proposal, success: true })
    cards[1].emit('command', { id: randomUUID(), command: { kind: 'switch-loaded', proposal, success: true } }, () => {})
    const arrivals = await Promise.all(transferred)
    expect(arrivals.map(event => [event.game, event.session.code, event.session.player])).toEqual([[DAPUR, a.value.code, 1], [DAPUR, a.value.code, 2]])
    for (const [index, { session }] of arrivals.entries()) {
      const client = index ? second : first
      const restored = await client.timeout(1500).emitWithAck('room:resume', { ...entry(), id: session.id, token: session.token })
      expect(restored.ok).toBe(true)
    }
  })
})
