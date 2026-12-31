import { createServer } from 'node:http'
import { randomInt } from 'node:crypto'
import { Server } from 'socket.io'
import {
  PROTOCOL, ROOM_ALPHABET, ROOM_CODE,
  type Ack, type Action, type Availability, type ClientEvents, type Entry, type InRoom,
  type Move, type Phase, type Reply, type ServerEvents, type Session, type Vote,
} from '../src/shared/protocol'
import { STEP_MS } from '../src/sim/rules'
import { Room, type Peer } from './room'
import { BRAIN_BRAWL, COLOR_CLASH, DAPUR, HANGMAN, isDuelGame, type DuelGame, type GameId } from '../src/shared/game-catalog'
import { cardRooms } from './games/color-clash'
import { brainRooms } from './games/brain-brawl'
import { hangmanRooms } from './games/hangman'
import type { RoomTransfer } from '../src/games/hangman/protocol'

type Options = { origins: string[], now?: () => number, automatic?: boolean }
const AVAILABLE: Availability[] = ['ready', 'rotate', 'window', 'guide', 'hidden', 'practice']
const KINDS = ['rack', 'pickup', 'chop', 'cook', 'lift', 'serve', 'discard', 'prep', 'timing', 'assemble', 'collect',
  'catch', 'unlock', 'crate', 'sabotage', 'carry', 'fire', 'rescue', 'steal']
const KEY = /^[A-Za-z0-9_-]{16,64}$/
const fail = (message: string) => ({ ok: false as const, message })
const validKey = (value: unknown): value is string => typeof value === 'string' && KEY.test(value)
const axis = (value: unknown) => value === -1 || value === 0 || value === 1
const integer = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0
const voteKey = (event: string, payload: Vote) => event + ':' + payload.requestId
const invoke = <T>(ack: Ack<T>, response: Reply<T>) => { if (typeof ack === 'function') ack(response) }

export function createGameServer({ origins, now = Date.now, automatic = true }: Options) {
  const rooms = new Map<string, Room>()
  const codes = new Map<string, Room>()
  const admissions = new Map<string, Session>()
  const attempts = new Map<string, { count: number, until: number }>()
  const http = createServer((request, response) => {
    if (request.method === 'GET' && request.url === '/health') {
      response.writeHead(200, { 'Content-Type': 'application/json' }).end('{"ok":true}')
    } else response.writeHead(404).end()
  })

  function resolveRoom(code: string): GameId | null {
    if (hangmans.has(code)) return HANGMAN
    if (brains.has(code)) return BRAIN_BRAWL
    if (cards.has(code)) return COLOR_CLASH
    return codes.get(code)?.gameScope.gameId ?? null
  }
  const io = new Server<ClientEvents, ServerEvents>(http, {
    transports: ['websocket'],
    allowRequest: (request, callback) => callback(null, !request.headers.origin || origins.includes(request.headers.origin)),
    maxHttpBufferSize: 4096,
    pingInterval: 2000,
    pingTimeout: 2500,
  })
  const cards = cardRooms(io.of('/color-clash'), now, code => codes.has(code) || brains.has(code) || hangmans.has(code), reserveDuel,
    (code, players) => brains.adopt(code, players), (code, players) => hangmans.adopt(code, players))
  const brains = brainRooms(io.of('/brain-brawl'), now, code => codes.has(code) || cards.has(code) || hangmans.has(code), transfer, resolveRoom)
  const hangmans = hangmanRooms(io.of('/hangman'), now, code => codes.has(code) || cards.has(code) || brains.has(code), transfer)

  function transfer(code: string, destination: GameId, players: { token: string, name: string }[]): RoomTransfer[] {
    if (isDuelGame(destination)) return reserveDuel(code, destination, players).map(session => ({ game: destination, session }))
    const target = destination === COLOR_CLASH ? cards : destination === BRAIN_BRAWL ? brains : hangmans
    target.adopt(code, players)
    return players.map(({ token }, index) => ({ game: destination, session: { code, token, seat: (index + 1) as 1 | 2 | 3 | 4 } }))
  }

  function reserveDuel(code: string, gameId: DuelGame, players: { token: string, name: string }[]) {
    const room = new Room(code, now(), remove, gameId)
    rooms.set(room.id, room)
    codes.set(code, room)
    return players.map(({ token, name }, index) => room.reserve((index + 1) as 1 | 2, token, name, now()))
  }

  function remove(room: Room) {
    rooms.delete(room.id)
    codes.delete(room.code)
    for (const [key, session] of admissions) if (session.id === room.id) admissions.delete(key)
  }

  function allowAttempt(socket: Peer) {
    const address = socket.handshake.address
    const prior = attempts.get(address)
    const current = prior && prior.until > now() ? prior : { count: 0, until: now() + 60_000 }
    attempts.set(address, current)
    current.count += 1
    return current.count <= 90
  }

  function newRoom(gameId: GameId) {
    let code: string
    do {
      code = Array.from({ length: 6 }, () => ROOM_ALPHABET[randomInt(ROOM_ALPHABET.length)]).join('')
    } while (resolveRoom(code))
    const room = new Room(code, now(), remove, gameId)
    rooms.set(room.id, room)
    codes.set(code, room)
    return room
  }

  io.on('connection', socket => {
    let session: Session | undefined
    const replies = new Map<string, Reply>()
    let inputCount = 0
    let inputWindow = now()
    const current = (id: unknown) => {
      if (id !== session?.id || !session) return undefined
      const room = rooms.get(session.id)
      return room?.seats[session.player]?.socket === socket ? { room, player: session.player } : undefined
    }
    const phaseMatches = (room: Room, payload: InRoom) =>
      payload.round === room.match.round && payload.phaseEpoch === room.phaseEpoch
    const budget = () => {
      if (now() - inputWindow >= 1000) {
        inputWindow = now()
        inputCount = 0
      }
      return ++inputCount <= 120
    }
    function attach(room: Room, player: 1 | 2, ack: Ack<Session>, restore = false) {
      const seat = restore ? room.seats[player] ?? undefined : undefined
      session = room.attach(player, socket, now(), seat)
      invoke(ack, { ok: true, value: session })
      room.broadcast(now())
    }
    function resume(id: string, token: string, ack: Ack<Session>) {
      const room = rooms.get(id)
      const player = room?.seats[1]?.token === token ? 1 : room?.seats[2]?.token === token ? 2 : null
      const seat = player && room?.seats[player]
      if (!room || !player || !seat || (seat.until != null && now() >= seat.until)) {
        return invoke(ack, { ok: false, code: 'expired', message: 'Sesi sudah berakhir. Buat room baru untuk bermain lagi.' })
      }
      if (seat.socket === socket && session) {
        invoke(ack, { ok: true, value: session })
        room.broadcast(now())
      } else if (seat.socket) {
        invoke(ack, { ok: false, code: 'duplicate', message: 'Kursi ini sedang aktif di tab lain.' })
      } else if (current(session?.id)) {
        invoke(ack, fail('Keluar dari room saat ini dulu.'))
      } else attach(room, player, ack, true)
    }
    const validEntry = (payload: Entry, ack: Ack<Session>) => {
      if (payload?.version === PROTOCOL && validKey(payload.requestId)) return true
      invoke(ack, fail('Muat ulang game untuk memakai versi yang sama.'))
      return false
    }
    function enter(type: 'create' | 'join', payload: Entry & { code?: string, gameId?: GameId }, ack: Ack<Session>) {
      if (typeof ack !== 'function' || !validEntry(payload, ack)) return
      const code = typeof payload.code === 'string' ? payload.code.trim().toUpperCase() : ''
      const gameId = payload.gameId ?? DAPUR
      if (type === 'create' && !isDuelGame(gameId)) return invoke(ack, fail('Game belum tersedia di layanan room ini.'))
      const request = type + ':' + (type === 'create' ? gameId : code) + ':' + payload.requestId
      const saved = admissions.get(request)
      if (saved && rooms.get(saved.id)?.seats[saved.player]?.token === saved.token) return resume(saved.id, saved.token, ack)
      if (current(session?.id)) return invoke(ack, fail('Keluar dari room saat ini dulu.'))
      if (!allowAttempt(socket)) return invoke(ack, fail('Terlalu banyak percobaan. Coba sebentar lagi.'))
      if (type === 'join' && !ROOM_CODE.test(code)) return invoke(ack, fail('Masukkan kode room enam karakter yang sah.'))
      if (type === 'create' && rooms.size >= 200) return invoke(ack, fail('Server sedang penuh. Coba lagi nanti.'))
      const room = type === 'create' ? newRoom(gameId) : codes.get(code)
      if (!room) return invoke(ack, fail('Room tidak ditemukan atau sudah berakhir.'))
      if (type === 'join' && (room.seats[2] || room.phase !== 'lobby' || room.switching)) return invoke(ack, fail('Room sudah penuh atau sedang berpindah game.'))
      attach(room, type === 'create' ? 1 : 2, ack)
      admissions.set(request, session!)
    }
    socket.on('room:create', (payload, ack) => enter('create', payload, ack))
    socket.on('room:join', (payload, ack) => enter('join', payload, ack))
    socket.on('room:resume', (payload, ack) => {
      if (typeof ack !== 'function' || !validEntry(payload, ack)) return
      if (!validKey(payload.id) || !validKey(payload.token) || !allowAttempt(socket)) return invoke(ack, fail('Pemulihan sesi tidak tersedia.'))
      resume(payload.id, payload.token, ack)
    })
    const vote = (event: string, phase: Phase) => (payload: Vote, ack: Ack) => {
      if (!budget() || !payload || !validKey(payload.requestId) || typeof payload.value !== 'boolean') return
      const member = current(payload.id)
      if (!member) return invoke(ack, fail('Sesi sudah berakhir.'))
      const key = voteKey(event, payload)
      const saved = replies.get(key)
      if (saved) return invoke(ack, saved)
      if (!phaseMatches(member.room, payload) || member.room.phase !== phase) return invoke(ack, fail('Tahap pertandingan sudah berubah.'))
      const result = member.room.vote(member.player, phase, payload.value, now())
      replies.set(key, result)
      if (replies.size > 128) replies.delete(replies.keys().next().value!)
      invoke(ack, result)
    }
    socket.on('room:ready', vote('room:ready', 'lobby'))
    socket.on('match:continue', vote('match:continue', 'paused'))
    socket.on('match:rematch', vote('match:rematch', 'results'))
    socket.on('room:availability', payload => {
      if (!budget() || !payload || !AVAILABLE.includes(payload.available)) return
      const member = current(payload.id)
      member?.room.setAvailability(member.player, payload.available, now())
    })
    socket.on('room:configure', (payload, ack) => {
      if (!budget() || !payload) return
      const member = current(payload.id)
      const independent = payload.kind === 'profile' || payload.kind === 'challenge-vote'
        || payload.kind === 'smash-ultimate' || payload.kind === 'smash-challenge-vote'
      if (!member || payload.round !== member.room.match.round
        || (!independent && !phaseMatches(member.room, payload))) return invoke(ack, fail('Pilihan lobi sudah berubah.'))
      invoke(ack, member.room.configure(member.player, payload, now()))
    })
    socket.on('room:propose-game', (payload, ack) => {
      if (!budget() || !payload || !validKey(payload.requestId)) return
      const member = current(payload.id)
      if (!member || !phaseMatches(member.room, payload) || !member.room.matchesGame(payload)) {
        return invoke(ack, fail('Pilihan lobi sudah berubah.'))
      }
      const key = 'game:' + payload.requestId
      const prior = replies.get(key)
      if (prior) return invoke(ack, prior)
      const result = member.room.proposeGame(member.player, payload.destination, now())
      replies.set(key, result)
      if (replies.size > 128) replies.delete(replies.keys().next().value!)
      invoke(ack, result)
    })
    socket.on('room:respond-game', (payload, ack) => {
      if (!budget() || !payload || !validKey(payload.proposalId) || !['accept', 'decline', 'cancel'].includes(payload.response)) return
      const member = current(payload.id)
      if (!member || !phaseMatches(member.room, payload) || !member.room.matchesGame(payload)) {
        return invoke(ack, fail('Pilihan lobi sudah berubah.'))
      }
      invoke(ack, member.room.respondGame(member.player, payload.proposalId, payload.response, now()))
    })
    socket.on('room:game-loaded', (payload, ack) => {
      if (!budget() || !payload || !validKey(payload.proposalId) || typeof payload.success !== 'boolean') return
      const member = current(payload.id)
      if (!member || !phaseMatches(member.room, payload) || !member.room.matchesGame(payload)) {
        return invoke(ack, fail('Pilihan lobi sudah berubah.'))
      }
      const result = member.room.gameLoaded(member.player, payload.proposalId, payload.success, now())
      const destination = member.room.gameScope.gameId
      if (result.ok && !isDuelGame(destination)) {
        const room = member.room
        const players = ([1, 2] as const).flatMap(player => {
          const seat = room.seats[player]
          return seat ? [{ token: seat.token, name: room.profiles[player].name }] : []
        })
        transfer(room.code, destination, players)
        remove(room)
      }
      invoke(ack, result)
    })
    socket.on('match:pause', (payload, ack) => {
      if (!budget() || !payload || !validKey(payload.requestId)) return
      const member = current(payload.id)
      if (!member) return invoke(ack, fail('Sesi sudah berakhir.'))
      if (phaseMatches(member.room, payload)) member.room.requestPause(member.player, 'manual', now())
      invoke(ack, { ok: true })
    })
    socket.on('room:leave', (payload, ack) => {
      if (!budget() || !payload || !validKey(payload.requestId)) return
      const member = current(payload.id)
      member?.room.leave(member.player, now())
      session = undefined
      replies.clear()
      invoke(ack, { ok: true })
    })
    socket.on('input:move', (payload: Move) => {
      if (!budget() || !payload || !integer(payload.sequence) || !axis(payload.horizontal) || !axis(payload.vertical)) return
      const member = current(payload.id)
      member?.room.move(member.player, payload, now())
    })
    socket.on('input:action', (payload: Action) => {
      if (!budget() || !payload || !validKey(payload.actionId) || !['interact', 'drop', 'dash', 'emote', 'throw', 'ultimate', 'racket'].includes(payload.kind)) return
      if (payload.kind === 'racket' && (!integer(payload.rally)
        || !['hit', 'lob', 'drop', 'smash', 'jump', 'dive'].includes(payload.technique ?? ''))) return
      if (payload.aim !== undefined && !axis(payload.aim)) return
      if (payload.kind === 'throw' && (!payload.direction || ![-1, 0, 1].includes(payload.direction.horizontal)
        || ![-1, 0, 1].includes(payload.direction.vertical) || (!payload.direction.horizontal && !payload.direction.vertical))) return
      if (payload.kind === 'emote' && (!integer(payload.emote) || payload.emote >= 5)) return
      const hint = payload.target
      if (hint != null && (!KINDS.includes(hint.kind) || typeof hint.id !== 'string' || hint.id.length > 64)) return
      const member = current(payload.id)
      member?.room.action(member.player, payload)
    })
    socket.on('disconnect', () => {
      const member = current(session?.id)
      member?.room.disconnected(member.player, socket, now())
    })
  })

  function tick(time = now()) {
    for (const room of rooms.values()) room.tick(time)
    cards.tick(time)
    brains.tick(time)
    hangmans.tick(time)
    for (const [address, attempt] of attempts) if (attempt.until <= time) attempts.delete(address)
  }
  let nextTick = performance.now() + STEP_MS
  const timer = automatic ? setInterval(() => {
    const time = performance.now()
    for (let steps = 0; time >= nextTick && steps < 8; steps += 1, nextTick += STEP_MS) tick()
    if (time - nextTick > 250) nextTick = time + STEP_MS
  }, 5) : undefined
  return {
    http, rooms, tick,
    async close() {
      if (timer) clearInterval(timer)
      await io.close()
      rooms.clear()
      codes.clear()
      admissions.clear()
      attempts.clear()
      cards.clear()
      brains.clear()
      hangmans.clear()
    },
  }
}
