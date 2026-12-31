import { randomInt, randomUUID } from 'node:crypto'
import type { Namespace, Socket } from 'socket.io'
import { HANGMAN, ROOM_ALPHABET, ROOM_CODE, isDuelGame, releasedGames, type GameId } from '../../src/shared/game-catalog'
import type { Reply } from '../../src/shared/protocol'
import { Match, seats, type Seat } from '../../src/games/hangman/engine'
import type { ClientEvents, Command, RoomSnapshot, RoomTransfer, ServerEvents } from '../../src/games/hangman/protocol'
import { GameSelection } from '../game-selection'

type Peer = Socket<ClientEvents, ServerEvents>
type Member = { seat: Seat, token: string, socket?: Peer, expires: number, replies: Map<string, Reply> }
type Migrant = { token: string, name: string }
type Room = { code: string, match: Match, members: Map<Seat, Member>, selection: GameSelection<GameId, Seat>, revision: number, updated: number }
const key = /^[a-zA-Z0-9_-]{16,64}$/
const fail = (message: string) => ({ ok: false as const, message })

export function hangmanRooms(
  channel: Namespace<ClientEvents, ServerEvents>,
  now: () => number,
  used: (code: string) => boolean,
  migrate: (code: string, destination: GameId, players: Migrant[]) => RoomTransfer[],
) {
  const rooms = new Map<string, Room>()
  const attempts = new Map<string, { count: number, until: number }>()

  function create(reserved?: string) {
    let code = reserved
    if (!code) {
      do {
        code = Array.from({ length: 6 }, () => ROOM_ALPHABET[randomInt(ROOM_ALPHABET.length)]).join('')
      } while (used(code) || rooms.has(code))
    }
    const room: Room = { code, match: new Match('online', () => randomInt(0x1000000) / 0x1000000),
      selection: new GameSelection<GameId, Seat>(HANGMAN, id => releasedGames.includes(id)),
      revision: 0, updated: now(), members: new Map() }
    rooms.set(code, room)
    return room
  }
  const view = (room: Room, seat: Seat): RoomSnapshot => ({
    ...room.match.view(seat, now()), revision: room.revision, code: room.code, proposal: room.selection.proposal ?? undefined,
  })
  function publish(room: Room) {
    room.updated = now()
    room.revision++
    for (const member of room.members.values()) member.socket?.emit('state', view(room, member.seat))
  }
  function allow(socket: Peer) {
    const address = socket.handshake.address
    let entry = attempts.get(address)
    if (!entry || now() >= entry.until) {
      entry = { count: 0, until: now() + 60_000 }
      attempts.set(address, entry)
    }
    return ++entry.count <= 120
  }
  function add(room: Room, seat: Seat, name: unknown, token: string = randomUUID()) {
    const member: Member = { seat, token, expires: now() + 30_000, replies: new Map() }
    room.members.set(seat, member)
    room.match.add(seat, name)
    return member
  }

  function execute(room: Room, member: Member, action: Command, time: number): Reply {
    const { match, selection } = room
    if (action.kind === 'switch') {
      if (match.working || [...room.members.values()].some(m => !m.socket)) return fail('Tunggu semua pemain di lobi atau hasil.')
      if (isDuelGame(action.destination) && room.members.size > 2) return fail('Game tujuan mendukung paling banyak dua pemain.')
      const reply = selection.propose(member.seat, action.destination, randomUUID(), [...room.members.keys()], time)
      if (reply.ok) match.notice = ''
      return reply
    }
    if (action.kind === 'switch-reply') {
      if (!['accept', 'decline', 'cancel'].includes(action.response)) return fail('Pilihan tidak valid.')
      const reply = selection.respond(member.seat, action.proposal, action.response, time)
      match.notice = selection.notice
      return reply
    }
    if (action.kind === 'switch-loaded') {
      if (typeof action.success !== 'boolean') return fail('Pilihan tidak valid.')
      const reply = selection.loaded(member.seat, action.proposal, action.success, room.members.size > 1, time)
      match.notice = selection.notice
      if (reply.ok && selection.gameId !== HANGMAN) {
        const members = [...room.members.values()].sort((a, b) =>
          Number(b.seat === match.host) - Number(a.seat === match.host) || a.seat - b.seat)
        const moves = migrate(room.code, selection.gameId, members.map(m => ({ token: m.token, name: match.players.get(m.seat)!.name })))
        for (const [index, player] of members.entries()) player.socket?.emit('transfer', moves[index])
        rooms.delete(room.code)
        room.members.clear()
      }
      return reply
    }
    if (selection.proposal) return fail('Selesaikan usulan ganti game dahulu.')
    const error = match.act(member.seat, action, time)
    return error ? fail(error) : { ok: true }
  }

  channel.on('connection', socket => {
    let room: Room | undefined
    let member: Member | undefined
    let budgetStart = now()
    let budget = 0
    const current = () => member?.socket === socket && room?.members.get(member.seat) === member

    socket.on('enter', (entry, ack) => {
      if (typeof ack !== 'function') return
      if (!entry || !allow(socket)) return ack(fail('Coba tersambung lagi sebentar lagi.'))
      const code = typeof entry.code === 'string' ? entry.code.trim().toUpperCase() : ''
      if (entry.code !== undefined && !ROOM_CODE.test(code)) return ack(fail('Masukkan kode room enam karakter.'))
      if (current() && code && code !== room!.code) return ack(fail('Keluar dari room aktif dahulu.'))
      if (!current()) {
        let target = rooms.get(code)
        if (code && !target) return ack({ ...fail('Room Hangman tidak ditemukan.'), code: 'expired' })
        let selected: Member | undefined
        if (entry.token !== undefined) {
          if (typeof entry.token !== 'string' || !key.test(entry.token)) return ack(fail('Token sesi tidak valid.'))
          selected = [...(target?.members.values() ?? [])].find(player => player.token === entry.token && player.expires > now())
          if (!selected) return ack({ ...fail('Sesi Hangman sudah berakhir.'), code: 'expired' })
        }
        if (!target) {
          if (rooms.size >= 200) return ack(fail('Server penuh. Coba lagi nanti.'))
          target = create()
        }
        if (!selected) {
          if (target.match.phase !== 'lobby' || target.selection.proposal) return ack(fail('Room sedang bermain atau berpindah game.'))
          const seat = seats.slice(0, target.match.settings.count).find(id => !target!.match.players.has(id))
          if (!seat) return ack(fail('Room penuh. Minta host membuka kursi.'))
          selected = add(target, seat, entry.name)
        }
        const previous = selected.socket
        selected.socket = socket
        if (previous && previous !== socket) {
          previous.emit('closed', 'Kursi dibuka di tab atau perangkat lain.')
          previous.disconnect()
        }
        selected.expires = Infinity
        target.match.setConnected(selected.seat, true)
        room = target
        member = selected
      }
      ack({ ok: true, value: { session: { code: room!.code, token: member!.token, seat: member!.seat }, snapshot: view(room!, member!.seat) } })
      publish(room!)
    })
    socket.on('action', (event, ack) => {
      if (typeof ack !== 'function') return
      const time = now()
      if (time - budgetStart >= 1000) { budgetStart = time; budget = 0 }
      if (!current() || ++budget > 35 || typeof event?.id !== 'string' || !key.test(event.id) ||
        !event.command || typeof event.command.kind !== 'string') return ack(fail('Aksi tidak tersedia.'))
      const prior = member!.replies.get(event.id)
      if (prior) return ack(prior)
      const changed = room!.match.tick(time)
      const reply = execute(room!, member!, event.command, time)
      member!.replies.set(event.id, reply)
      if (member!.replies.size > 256) member!.replies.delete(member!.replies.keys().next().value!)
      ack(reply)
      if ((reply.ok || changed) && rooms.has(room!.code)) publish(room!)
    })
    socket.on('leave', ack => {
      if (current()) {
        if (room!.selection.cancel('Usulan dibatalkan karena pemain keluar.')) room!.match.notice = room!.selection.notice
        room!.match.remove(member!.seat, now())
        room!.members.delete(member!.seat)
        if (room!.members.size) publish(room!)
        else rooms.delete(room!.code)
      }
      if (typeof ack === 'function') ack({ ok: true })
    })
    socket.on('disconnect', () => {
      if (!current()) return
      member!.socket = undefined
      member!.expires = now() + 30_000
      room!.match.setConnected(member!.seat, false)
      if (room!.selection.cancel('Usulan dibatalkan karena koneksi terputus.')) room!.match.notice = room!.selection.notice
      publish(room!)
    })
  })

  return {
    has: (code: string) => rooms.has(code),
    adopt(code: string, players: Migrant[]) {
      const room = create(code)
      if (players.length > 2) room.match.configure({ ...room.match.settings, mode: 'coop', count: players.length })
      for (const [index, player] of players.entries()) {
        const seat = seats[index]
        add(room, seat, player.name, player.token)
        room.match.setConnected(seat, false)
      }
    },
    tick(time: number) {
      for (const [address, attempt] of attempts) if (time >= attempt.until) attempts.delete(address)
      for (const room of rooms.values()) {
        let changed = room.selection.tick(time)
        if (changed) room.match.notice = room.selection.notice
        for (const [seat, member] of room.members) if (time >= member.expires) {
          room.match.remove(seat, time)
          room.members.delete(seat)
          changed = true
        }
        if (!room.members.size || time - room.updated > 2 * 60 * 60_000) {
          for (const member of room.members.values()) member.socket?.emit('closed', 'Room Hangman sudah berakhir.')
          rooms.delete(room.code)
        } else {
          const ambient = room.match.ambient(time)
          if (room.match.tick(time) || changed || ambient) publish(room)
        }
      }
    },
    clear() { attempts.clear(); rooms.clear() },
  }
}
