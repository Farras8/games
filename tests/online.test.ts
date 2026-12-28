import { randomUUID } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { io, type Socket } from 'socket.io-client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createGameServer } from '../server/game-server'
import {
  MOVE_LEASE_MS, PROTOCOL, RECOVERY_MS, type ClientEvents, type RoomSnapshot, type ServerEvents, type Session,
} from '../src/shared/protocol'
import { joystickDirection } from '../src/game/touch'
import { COUNTDOWN_TICKS, ROUND_TICKS, STEP_MS } from '../src/sim/rules'
import { DEFAULT_SETTINGS, MAPS, type MapId, type Mode } from '../src/sim/catalog'
import { DAPUR, SMASH } from '../src/shared/game-catalog'

type Client = Socket<ServerEvents, ClientEvents>
const entry = () => ({ requestId: randomUUID(), version: PROTOCOL })

describe('online room', () => {
  let time: number
  let game: ReturnType<typeof createGameServer>
  let clients: Map<Client, RoomSnapshot | undefined>
  let endpoint: string

  beforeEach(async () => {
    time = 1000
    clients = new Map()
    game = createGameServer({ origins: [], now: () => time, automatic: false })
    await new Promise<void>(resolve => game.http.listen(0, '127.0.0.1', resolve))
    endpoint = 'http://127.0.0.1:' + (game.http.address() as AddressInfo).port
  })

  afterEach(async () => {
    for (const socket of clients.keys()) socket.disconnect()
    await game.close()
  })

  async function connect() {
    const socket: Client = io(endpoint, { transports: ['websocket'], autoConnect: false, reconnection: false })
    clients.set(socket, undefined)
    socket.on('match:snapshot', snapshot => clients.set(socket, snapshot))
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', resolve)
      socket.once('connect_error', reject)
      socket.connect()
    })
    return socket
  }

  const flush = async () => new Promise(resolve => setTimeout(resolve, 12))
  const waitFor = async (predicate: () => boolean) => {
    await expect.poll(predicate, { interval: 5, timeout: 1500 }).toBe(true)
  }
  const step = (count = 1) => {
    for (let index = 0; index < count; index += 1) game.tick(time += STEP_MS)
  }
  const getSession = (reply: Awaited<ReturnType<Client['emitWithAck']>>) => {
    expect(reply.ok).toBe(true)
    return reply.value as Session
  }
  async function lobby() {
    const one = await connect()
    const two = await connect()
    const first = getSession(await one.emitWithAck('room:create', entry()))
    const second = getSession(await two.emitWithAck('room:join', { ...entry(), code: first.code.toLowerCase() }))
    one.emit('room:availability', { id: first.id, available: 'ready' })
    two.emit('room:availability', { id: first.id, available: 'ready' })
    await waitFor(() => clients.get(two)?.seats[1]?.available === 'ready' && clients.get(two)?.seats[2]?.available === 'ready')
    return { one, two, first, second, room: game.rooms.get(first.id)! }
  }
  function vote(socket: Client, event: 'room:ready' | 'match:continue' | 'match:rematch', value = true) {
    const snap = clients.get(socket)!
    return socket.emitWithAck(event, {
      id: snap.id, round: snap.round, phaseEpoch: snap.phaseEpoch, requestId: randomUUID(), value,
    })
  }
  async function play() {
    const room = await lobby()
    expect((await vote(room.one, 'room:ready')).ok).toBe(true)
    expect(room.room.phase).toBe('lobby')
    expect((await vote(room.two, 'room:ready')).ok).toBe(true)
    step(COUNTDOWN_TICKS)
    await waitFor(() => clients.get(room.two)?.phase === 'playing' && clients.get(room.one)?.phase === 'playing')
    return room
  }

  it('makes and joins a private room, deduplicates requests, and rejects a third or obsolete client', async () => {
    const first = await connect()
    const second = await connect()
    const third = await connect()
    const request = entry()
    const session = getSession(await first.emitWithAck('room:create', request))
    expect(getSession(await first.emitWithAck('room:create', request))).toEqual(session)
    const replies = await Promise.all([second, third].map(socket =>
      socket.emitWithAck('room:join', { ...entry(), code: session.code }),
    ))
    expect(replies.filter(reply => reply.ok)).toHaveLength(1)
    expect(game.rooms.size).toBe(1)
    expect((await first.emitWithAck('room:create', { ...entry(), version: 0 })).ok).toBe(false)
    await waitFor(() => clients.get(first)?.seats[2]?.connected === true)
    expect(JSON.stringify(clients.get(first))).not.toContain(session.token)
  })

  it('shows a Party emote from player two in both clients', async () => {
    const { one, two, first, room } = await lobby()
    const lobbySnapshot = clients.get(one)!
    expect((await one.emitWithAck('room:configure', {
      id: first.id, round: lobbySnapshot.round, phaseEpoch: lobbySnapshot.phaseEpoch,
      kind: 'settings', settings: { ...DEFAULT_SETTINGS, mode: 'party', party: 'chop' },
    })).ok).toBe(true)
    await waitFor(() => clients.get(two)?.settings.mode === 'party')
    await vote(one, 'room:ready')
    await vote(two, 'room:ready')
    step(COUNTDOWN_TICKS)
    await waitFor(() => clients.get(two)?.phase === 'playing')
    const { gameId, gameEpoch, round, generation } = clients.get(two)!
    two.emit('input:action', { id: first.id, gameId, gameEpoch, round, generation, actionId: randomUUID(), kind: 'emote', emote: 4 })
    await waitFor(() => room.seats[2]?.queue.length === 1)
    step()
    await waitFor(() => [one, two].every(socket => clients.get(socket)?.match.expansion?.effects[2].emote?.id === 4))
    expect(clients.get(one)?.match.expansion?.effects[1].emote).toBeNull()
  })

  it('blocks a portrait device, pauses from the guide, and requires two votes to resume', async () => {
    const { one, two, first, room } = await lobby()
    two.emit('room:availability', { id: first.id, available: 'rotate' })
    await waitFor(() => clients.get(one)?.seats[2]?.available === 'rotate')
    expect((await vote(one, 'room:ready')).ok).toBe(true)
    expect((await vote(two, 'room:ready')).ok).toBe(false)
    two.emit('room:availability', { id: first.id, available: 'ready' })
    await waitFor(() => clients.get(one)?.seats[2]?.available === 'ready')
    await vote(two, 'room:ready')
    step(COUNTDOWN_TICKS + 19)
    one.emit('room:availability', { id: first.id, available: 'guide' })
    await waitFor(() => clients.get(two)?.phase === 'paused')
    expect(room.match.tick).toBe(19)
    step(60)
    expect(room.match.tick).toBe(19)
    expect((await vote(one, 'match:continue')).ok).toBe(false)
    one.emit('room:availability', { id: first.id, available: 'ready' })
    await waitFor(() => clients.get(two)?.seats[1]?.available === 'ready')
    await vote(one, 'match:continue')
    expect(room.phase).toBe('paused')
    await vote(two, 'match:continue')
    step(COUNTDOWN_TICKS + 1)
    expect(room.match.tick).toBe(20)
  })

  it('rejects an unreleased game and keeps both seats when both players abandon a paused match', async () => {
    const { one, two, first, second, room } = await play()
    let snap = clients.get(one)!
    const scope = () => ({ id: snap.id, round: snap.round, phaseEpoch: snap.phaseEpoch })
    const pause = await one.emitWithAck('match:pause', { ...scope(), requestId: randomUUID() })
    expect(pause.ok).toBe(true)
    await waitFor(() => clients.get(one)?.phase === 'paused' && clients.get(two)?.phase === 'paused')
    snap = clients.get(one)!
    expect((await one.emitWithAck('room:configure', { ...scope(), kind: 'abandon-match' })).ok).toBe(true)
    expect(room.phase).toBe('paused')
    expect((await vote(two, 'match:continue')).ok).toBe(false)
    expect((await two.emitWithAck('room:configure', { ...scope(), kind: 'abandon-match' })).ok).toBe(true)
    await waitFor(() => clients.get(one)?.phase === 'lobby' && clients.get(two)?.phase === 'lobby')
    snap = clients.get(one)!
    expect(snap.code).toBe(first.code)
    expect(room.seats[1]?.token).toBe(first.token)
    expect(room.seats[2]?.token).toBe(second.token)
    expect(snap.series.rounds).toHaveLength(0)
    expect(snap.seats[1]?.vote).toBe(false)
    const result = await one.emitWithAck('room:propose-game', {
      ...scope(), ...room.gameScope, requestId: randomUUID(),
      destination: 'unreleased' as unknown as typeof snap.gameId,
    })
    expect(result).toMatchObject({ ok: false, message: 'Game tujuan belum tersedia.' })
    expect(room.switching).toBe(false)
  })

  it('switches the same room to Smash Rush, plays Satu Poin, then switches back to Dapur', async () => {
    const { one, two, first, second, room } = await lobby()
    const scope = (socket: Client) => {
      const snap = clients.get(socket)!
      return { id: snap.id, round: snap.round, phaseEpoch: snap.phaseEpoch, gameId: snap.gameId, gameEpoch: snap.gameEpoch }
    }
    const change = async (destination: typeof SMASH | typeof DAPUR) => {
      expect((await one.emitWithAck('room:propose-game', { ...scope(one), destination, requestId: randomUUID() })).ok).toBe(true)
      await waitFor(() => clients.get(two)?.gameProposal?.destination === destination)
      const proposalId = clients.get(two)!.gameProposal!.id
      expect((await two.emitWithAck('room:respond-game', { ...scope(two), proposalId, response: 'accept' })).ok).toBe(true)
      await waitFor(() => clients.get(one)?.gameProposal?.stage === 'load')
      expect((await one.emitWithAck('room:game-loaded', { ...scope(one), proposalId, success: true })).ok).toBe(true)
      expect((await two.emitWithAck('room:game-loaded', { ...scope(two), proposalId, success: true })).ok).toBe(true)
      await waitFor(() => clients.get(one)?.gameId === destination && clients.get(two)?.gameId === destination)
    }
    await change(SMASH)
    expect((await one.emitWithAck('room:configure', { ...scope(one), kind: 'smash-format', format: 'point' })).ok).toBe(true)
    await waitFor(() => clients.get(two)?.smash?.format === 'point')
    await vote(one, 'room:ready')
    await vote(two, 'room:ready')
    step(COUNTDOWN_TICKS)
    await waitFor(() => clients.get(two)?.phase === 'playing' && clients.get(one)?.phase === 'playing')
    const expected = room.smash!.server
    const server = expected === 1 ? one : two
    const snap = clients.get(server)!
    server.emit('input:action', { ...scope(server), generation: snap.generation, kind: 'racket',
      rally: snap.smash!.rally - 1, technique: 'lob', actionId: randomUUID() })
    await flush()
    step(1)
    expect(room.smash?.phase).toBe('serve')
    server.emit('input:action', { ...scope(server), generation: snap.generation, kind: 'racket',
      rally: snap.smash!.rally, technique: 'hit', actionId: randomUUID() })
    await waitFor(() => room.seats[expected]?.queue.length === 1)
    step(185)
    await waitFor(() => clients.get(one)?.phase === 'results' && clients.get(two)?.smash?.winner === expected)
    await change(DAPUR)
    expect(clients.get(two)?.gameEpoch).toBe(2)
    expect(clients.get(two)?.smash).toBeUndefined()
    expect(clients.get(two)?.code).toBe(first.code)
    expect(room.seats[2]?.token).toBe(second.token)
  })

  it('shares Smash Rush rules, keeps pending aim private and sends the P2 emote reliably', async () => {
    const one = await connect()
    const two = await connect()
    const first = getSession(await one.emitWithAck('room:create', { ...entry(), gameId: SMASH }))
    const second = getSession(await two.emitWithAck('room:join', { ...entry(), code: first.code }))
    const room = game.rooms.get(first.id)!
    const scope = (socket: Client) => {
      const { id, round, phaseEpoch, gameId, gameEpoch, generation } = clients.get(socket)!
      return { id, round, phaseEpoch, gameId, gameEpoch, generation }
    }
    one.emit('room:availability', { id: first.id, available: 'ready' })
    two.emit('room:availability', { id: second.id, available: 'ready' })
    await waitFor(() => clients.get(two)?.seats[1]?.available === 'ready' && clients.get(two)?.seats[2]?.available === 'ready')
    expect((await one.emitWithAck('room:configure', { ...scope(one), kind: 'smash-rules',
      mode: 'chaos', arena: 'frozen', format: 'point', hazards: true })).ok).toBe(false)
    expect((await one.emitWithAck('room:configure', { ...scope(one), kind: 'smash-rules',
      mode: 'chaos', arena: 'frozen', format: 'series', hazards: true })).ok).toBe(true)
    await waitFor(() => clients.get(two)?.smash?.rules.arena === 'frozen')
    expect((await two.emitWithAck('room:configure', { ...scope(two), kind: 'smash-ultimate', ultimate: 'dash' })).ok).toBe(true)
    await waitFor(() => clients.get(one)?.smash?.rules.ultimates[2] === 'dash')
    await vote(one, 'room:ready')
    await vote(two, 'room:ready')
    step(COUNTDOWN_TICKS + 300)
    await waitFor(() => clients.get(two)?.smash?.phase === 'rally')
    const smash = room.smash!
    const action = { ...scope(two), rally: smash.rally, kind: 'emote' as const, emote: 4, actionId: randomUUID() }
    two.emit('input:action', action)
    two.emit('input:action', action)
    await waitFor(() => room.seats[2]?.queue.length === 1)
    smash.players[2].pending = { shot: 'drop', aim: 1, at: smash.tick, until: smash.tick + 6 }
    step()
    await waitFor(() => [one, two].every(socket => clients.get(socket)?.smash?.players[2].emote?.index === 4))
    expect(clients.get(one)?.smash?.players[2].pending).toBeNull()
    expect(clients.get(two)?.smash?.players[2].pending?.aim).toBe(1)
    expect(smash.event).toBe(1)
  })

  it('restores a Smash Rush seat mid-rally without advancing the shuttle while paused', async () => {
    const one = await connect()
    const two = await connect()
    const first = getSession(await one.emitWithAck('room:create', { ...entry(), gameId: SMASH }))
    const second = getSession(await two.emitWithAck('room:join', { ...entry(), code: first.code }))
    const room = game.rooms.get(first.id)!
    one.emit('room:availability', { id: first.id, available: 'ready' })
    two.emit('room:availability', { id: first.id, available: 'ready' })
    await waitFor(() => clients.get(two)?.seats[1]?.available === 'ready' && clients.get(two)?.seats[2]?.available === 'ready')
    await vote(one, 'room:ready')
    await vote(two, 'room:ready')
    step(COUNTDOWN_TICKS + 309)
    expect(room.smash?.phase).toBe('rally')
    two.disconnect()
    await waitFor(() => clients.get(one)?.phase === 'paused')
    const position = { ...room.smash!.shuttle }
    step(60)
    expect(room.smash!.shuttle).toEqual(position)
    const rejoined = await connect()
    const resumed = getSession(await rejoined.emitWithAck('room:resume', { ...entry(), id: second.id, token: second.token }))
    expect(resumed).toEqual(second)
    await waitFor(() => clients.get(rejoined)?.phase === 'paused')
    expect(clients.get(rejoined)?.smash?.shuttle).toEqual(position)
    rejoined.emit('room:availability', { id: second.id, available: 'ready' })
    await waitFor(() => clients.get(one)?.seats[2]?.available === 'ready')
    await vote(one, 'match:continue')
    await vote(rejoined, 'match:continue')
    step(COUNTDOWN_TICKS + 1)
    expect(room.smash!.shuttle).not.toEqual(position)
    expect(room.smash!.score).toEqual({ 1: 0, 2: 0 })
  })

  it('uses the socket seat and movement lease, ignoring old input generations', async () => {
    const { one, room, first } = await play()
    const { generation } = clients.get(one)!
    one.emit('input:move', { ...room.gameScope, id: first.id, generation: generation - 1, round: 1, sequence: 2, horizontal: 1, vertical: 0 })
    one.emit('input:move', { ...room.gameScope, gameEpoch: 1, id: first.id, generation, round: 1, sequence: 2, horizontal: 1, vertical: 0 })
    await flush()
    step(3)
    expect(room.match.chefs[1].position.x).toBe(4.5)
    one.emit('input:move', { ...room.gameScope, id: first.id, generation, round: 1, sequence: 1, horizontal: 1, vertical: 0 })
    await waitFor(() => room.seats[1]?.movement.horizontal === 1)
    step(4)
    expect(room.match.chefs[1].position.x).toBeGreaterThan(4.5)
    expect(room.match.chefs[2].position.x).toBe(10.5)
    game.tick(time += MOVE_LEASE_MS)
    expect(room.seats[1]?.movement.horizontal).toBe(0)
  })

  it('settles simultaneous ticket claims once and rejects a changed contextual target', async () => {
    const { one, two, room, first } = await play()
    const { generation } = clients.get(one)!
    const results: string[] = []
    one.on('action:result', result => results.push(result.reply.ok ? 'ok' : result.reply.message))
    room.match.chefs[1].position = room.match.chefs[2].position = { x: 7.5, y: 1.5 }
    for (const id of [1, 2] as const) room.match.chefs[id].held = 'shrimpSatay'
    const action = {
      ...room.gameScope,
      id: first.id, round: 1, generation, actionId: randomUUID(), kind: 'interact',
      target: { id: 'serve-8', kind: 'serve' },
    } as const
    one.emit('input:action', action)
    two.emit('input:action', { ...action, actionId: randomUUID() })
    await waitFor(() => room.seats[1]?.queue.length === 1 && room.seats[2]?.queue.length === 1)
    step()
    await waitFor(() => results.length === 1)
    expect(room.match.chefs[1].served.shrimpSatay).toBe(1)
    expect(room.match.chefs[2].held).toBe('shrimpSatay')
    expect(room.match.priority).toBe(2)
    one.emit('input:action', action)
    await waitFor(() => results.length === 2)
    expect(results).toEqual(['ok', 'ok'])
    room.match.chefs[1].held = 'shrimpSatay'
    room.match.chefs[1].position = { x: 7.5, y: 7.5 }
    one.emit('input:action', { ...action, actionId: randomUUID() })
    await waitFor(() => room.seats[1]?.queue.length === 1)
    step()
    await waitFor(() => results.length === 3)
    expect(results[2]).toContain('Sasaran berubah')
    expect(room.match.chefs[1].held).toBe('shrimpSatay')
  })

  it('restores a disconnected seat and removes the room when recovery expires', async () => {
    const { one, two, second, room } = await play()
    two.disconnect()
    await waitFor(() => clients.get(one)?.phase === 'paused')
    const restored = await connect()
    const saved = getSession(await restored.emitWithAck('room:resume', { ...entry(), id: second.id, token: second.token }))
    expect(saved).toEqual(second)
    expect(room.match.tick).toBe(0)
    await waitFor(() => clients.get(one)?.seats[2]?.connected === true)
    restored.disconnect()
    await waitFor(() => clients.get(one)?.seats[2]?.connected === false)
    const closed = new Promise<string>(resolve => one.once('room:closed', notice => resolve(notice.message)))
    game.tick(time += RECOVERY_MS)
    expect(await closed).toContain('Ronde dibatalkan')
    expect(game.rooms.size).toBe(0)
  })

  it('finishes one 120-second round and starts a clean rematch on two votes', async () => {
    const { one, two, room } = await play()
    step(ROUND_TICKS)
    await waitFor(() => clients.get(one)?.phase === 'results' && clients.get(two)?.phase === 'results')
    expect(clients.get(two)?.match).toEqual(clients.get(one)?.match)
    await vote(one, 'match:rematch')
    expect(room.phase).toBe('results')
    await vote(two, 'match:rematch')
    expect(room.phase).toBe('countdown')
    expect(room.match.round).toBe(2)
    expect(room.match.tick).toBe(0)
    expect(room.match.chefs[2].position.x).toBe(4.5)
    expect(room.match.priority).toBe(2)
  })

  it('resets readiness on a map change and accepts both votes for the same challenge', async () => {
    const { one, two, first, room } = await lobby()
    await vote(two, 'room:ready')
    await waitFor(() => clients.get(one)?.seats[2]?.vote === true)
    const payload = () => {
      const snap = clients.get(one)!
      return { id: first.id, round: snap.round, phaseEpoch: snap.phaseEpoch }
    }
    expect((await one.emitWithAck('room:configure', { ...payload(), kind: 'settings', settings: { ...DEFAULT_SETTINGS, map: 'frozen' } })).ok).toBe(true)
    await waitFor(() => clients.get(two)?.settings.map === 'frozen')
    expect(clients.get(two)?.seats[2]?.vote).toBe(false)
    const voteWith = payload()
    await one.emitWithAck('room:configure', { ...payload(), kind: 'challenge' })
    await waitFor(() => Boolean(clients.get(one)?.challenge))
    const challenge = clients.get(one)!.challenge!
    const votes = await Promise.all([one, two].map(socket => socket.emitWithAck('room:configure', {
      ...voteWith, kind: 'challenge-vote', challengeId: challenge.id, revision: challenge.revision, value: true,
    })))
    expect(votes.every(reply => reply.ok)).toBe(true)
    expect(room.challenge?.votes).toEqual({ 1: true, 2: true })
  })

  it.each((['classic', 'coop', 'chaos', 'speed'] as const)
    .flatMap(mode => Object.keys(MAPS).map(map => [mode as Mode, map as MapId] as const)))(
    'shares %s and %s between two online clients', async (mode, map) => {
      const { one, two, first, room } = await lobby()
      const snap = clients.get(one)!
      const changed = await one.emitWithAck('room:configure', {
        id: first.id, round: snap.round, phaseEpoch: snap.phaseEpoch,
        kind: 'settings', settings: { ...DEFAULT_SETTINGS, mode, map },
      })
      expect(changed.ok).toBe(true)
      await waitFor(() => clients.get(two)?.settings.mode === mode && clients.get(two)?.settings.map === map)
      await vote(one, 'room:ready')
      await vote(two, 'room:ready')
      step(COUNTDOWN_TICKS + 900)
      await waitFor(() => clients.get(two)?.phase === 'playing')
      expect(room.match.tick).toBe(900)
      expect(clients.get(two)?.match.expansion?.settings).toEqual(clients.get(one)?.match.expansion?.settings)
    },
  )

  it('starts Selat Kembar on two clients and applies a duplicated throw only once', async () => {
    const { one, two, first, room } = await lobby()
    const snap = clients.get(one)!
    expect(snap.voyageRules).toBe(true)
    expect((await one.emitWithAck('room:configure', {
      id: first.id, round: snap.round, phaseEpoch: snap.phaseEpoch,
      kind: 'settings', settings: { ...DEFAULT_SETTINGS, mode: 'duet', relaxed: true },
    })).ok).toBe(true)
    await waitFor(() => clients.get(two)?.settings.mode === 'duet')
    await vote(one, 'room:ready')
    await vote(two, 'room:ready')
    step(COUNTDOWN_TICKS)
    await waitFor(() => clients.get(two)?.phase === 'playing' && clients.get(one)?.phase === 'playing')
    room.match.chefs[1].held = 'fish'
    room.match.chefs[1].position = { x: 6.5, y: 6.5 }
    const active = clients.get(one)!
    const request = {
      ...room.gameScope,
      id: active.id, round: active.round, generation: active.generation,
      actionId: randomUUID(), kind: 'throw', direction: { horizontal: 1, vertical: 0 },
    } as const
    one.emit('input:action', request)
    one.emit('input:action', request)
    await flush()
    step(6)
    expect(room.match.voyage?.flights).toHaveLength(1)
    room.broadcast(time)
    await waitFor(() => clients.get(two)?.match.voyage?.flights.length === 1)
    expect(room.match.chefs[1].held).toBeNull()
    expect(clients.get(two)?.match.voyage?.flights[0].item).toBe('fish')
  })
})

it('maps a touch dead zone, cardinal directions and diagonals to keyboard-compatible axes', () => {
  expect(joystickDirection(5, 4, 48)).toEqual({ horizontal: 0, vertical: 0 })
  expect(joystickDirection(0, -30, 48)).toEqual({ horizontal: 0, vertical: -1 })
  expect(joystickDirection(-30, 30, 48)).toEqual({ horizontal: -1, vertical: 1 })
})
