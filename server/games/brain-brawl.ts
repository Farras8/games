import { randomInt, randomUUID } from 'node:crypto'
import type { Namespace, Socket } from 'socket.io'
import { BRAIN_BRAWL, COLOR_CLASH, ROOM_ALPHABET, ROOM_CODE, isDuelGame, releasedGames, type GameId } from '../../src/shared/game-catalog'
import { RECOVERY_MS, type Reply } from '../../src/shared/protocol'
import { Table, seats, type Command, type Seat } from '../../src/games/brain-brawl/engine'
import { BRAIN_VERSION, type BrainClientEvents, type BrainServerEvents, type BrainSnapshot } from '../../src/games/brain-brawl/protocol'
import { GameSelection } from '../game-selection'

type Peer = Socket<BrainClientEvents, BrainServerEvents>
type Member = { seat: Seat, token: string, socket?: Peer, samples: number[], probe: number, replies: Map<string, Reply>, expired: boolean }
type Room = { code: string, table: Table, members: Map<Seat, Member>, revision: number, last: number, selection: GameSelection<GameId, Seat> }
type MigratingPlayer = { token: string, name: string }
const key = /^[a-zA-Z0-9_-]{16,64}$/
const fail = (message: string) => ({ ok: false as const, message })

export function brainRooms(channel: Namespace<BrainClientEvents, BrainServerEvents>, now: () => number, used: (code: string) => boolean,
  move: (code: string, destination: GameId, players: MigratingPlayer[]) => Parameters<BrainServerEvents['transfer']>[0][],
  resolveRoom: (code: string) => GameId | null) {
  const rooms = new Map<string, Room>()
  const attempts = new Map<string, { count: number, until: number }>()
  const view = (room: Room, seat: Seat): BrainSnapshot => ({ ...room.table.view(seat, now()), code: room.code, revision: room.revision,
    proposal: room.selection.proposal ?? undefined })
  function publish(room: Room) {
    room.revision += 1
    for (const member of room.members.values()) member.socket?.emit('state', view(room, member.seat))
  }
  function close(room: Room, message: string) {
    for (const member of room.members.values()) member.socket?.emit('closed', message)
    rooms.delete(room.code)
    room.members.clear()
  }
  function allow(socket: Peer) {
    const address = socket.handshake.address
    const time = now()
    const prior = attempts.get(address)
    const current = prior && prior.until > time ? prior : { count: 0, until: time + 60_000 }
    attempts.set(address, current)
    return ++current.count <= 120
  }
  function create(reserved?: string) {
    let code: string
    do {
      code = Array.from({ length: 6 }, () => ROOM_ALPHABET[randomInt(ROOM_ALPHABET.length)]).join('')
    } while (rooms.has(code) || used(code))
    const room: Room = { code: reserved ?? code, table: new Table('online'), members: new Map(), revision: 0, last: now(),
      selection: new GameSelection<GameId, Seat>(BRAIN_BRAWL, id => releasedGames.includes(id) && id !== BRAIN_BRAWL) }
    rooms.set(room.code, room)
    return room
  }
  function completeSwitch(room: Room) {
    const members = [...room.members.values()].sort((a, b) =>
      Number(b.seat === room.table.host) - Number(a.seat === room.table.host) || a.seat - b.seat)
    const destination = room.selection.gameId
    const transfers = move(room.code, destination, members.map(m => ({ token: m.token, name: room.table.players.get(m.seat)!.name })))
    for (const [index, member] of members.entries()) member.socket?.emit('transfer', transfers[index])
    rooms.delete(room.code)
    room.members.clear()
  }
  function switchReply(room: Room, member: Member, command: Command, time: number): Reply | undefined {
    const selection = room.selection
    if (command.kind === 'switch') {
      if (room.table.phase !== 'lobby' && room.table.phase !== 'result') return fail('Ganti game tersedia di lobi dan hasil.')
      if (isDuelGame(command.destination) && room.members.size > 2) return fail('Game tujuan mendukung paling banyak dua pemain.')
      const members = [...room.members.values()]
      if (members.some(m => !m.socket)) return fail('Tunggu semua teman tersambung kembali.')
      const result = selection.propose(member.seat, command.destination, randomUUID(), members.map(m => m.seat), time)
      if (result.ok) room.table.notice = ''
      return result
    }
    if (command.kind === 'switch-reply') {
      if (!['accept', 'decline', 'cancel'].includes(command.response)) return fail('Pilihan tidak dikenal.')
      const result = selection.respond(member.seat, command.proposal, command.response, time)
      room.table.notice = selection.notice
      return result
    }
    if (command.kind === 'switch-loaded') {
      if (typeof command.success !== 'boolean') return fail('Pilihan tidak dikenal.')
      const result = selection.loaded(member.seat, command.proposal, command.success, room.members.size > 1, time)
      room.table.notice = selection.notice
      if (result.ok && selection.gameId !== BRAIN_BRAWL) completeSwitch(room)
      return result
    }
    if (selection.proposal) return fail('Selesaikan usulan ganti game dahulu.')
  }
  channel.on('connection', socket => {
    let room: Room | undefined
    let member: Member | undefined
    let windowStart = now()
    let commands = 0
    const current = () => room && member?.socket === socket && room.members.has(member.seat)
    socket.on('locate', (code, ack) => {
      if (typeof ack !== 'function') return
      if (!allow(socket)) return ack(fail('Terlalu banyak percobaan.'))
      ack({ ok: true, value: typeof code === 'string' && rooms.has(code.toUpperCase().trim()) })
    })
    socket.on('resolve-room', (code, ack) => {
      if (typeof ack !== 'function') return
      if (!allow(socket)) return ack(fail('Terlalu banyak percobaan.'))
      const normalized = typeof code === 'string' ? code.toUpperCase().trim() : ''
      ack({ ok: true, value: ROOM_CODE.test(normalized) ? resolveRoom(normalized) : null })
    })
    socket.on('enter', (entry, ack) => {
      if (typeof ack !== 'function') return
      if (!entry || entry.version !== BRAIN_VERSION || !allow(socket)) return ack(fail('Coba lagi atau muat ulang halaman.'))
      const time = now()
      const code = typeof entry.code === 'string' ? entry.code.toUpperCase().trim() : undefined
      if (entry.code !== undefined && (!code || !ROOM_CODE.test(code))) return ack(fail('Masukkan kode room enam karakter.'))
      if (!current()) {
        let target = code ? rooms.get(code) : undefined
        if (code && !target) return ack({ ...fail('Room Brain Brawl tidak ditemukan.'), code: 'expired' })
        let selected: Member | undefined
        if (entry.token !== undefined) {
          if (!target || typeof entry.token !== 'string' || !key.test(entry.token)) return ack(fail('Token pemulihan tidak sah.'))
          selected = [...target.members.values()].find(m => m.token === entry.token)
          if (!selected) return ack({ ...fail('Sesi sudah berakhir.'), code: 'expired' })
        }
        if (!target) {
          if (rooms.size >= 200) return ack(fail('Server sedang penuh.'))
          target = create()
        }
        if (!selected) {
          if (target.table.phase !== 'lobby' || target.selection.proposal) return ack(fail('Room sedang bermain atau berpindah game.'))
          const seat = seats.slice(0, target.table.capacity).find(s => !target!.table.players.has(s))
          if (!seat) {
            if ([...target.table.players.values()].some(p => p.bot)) {
              target.table.notice = 'Ada teman yang ingin bergabung. Buka salah satu kursi bot.'
              publish(target)
            }
            return ack(fail('Room penuh. Minta host membuka kursi kosong.'))
          }
          selected = { seat, token: randomUUID(), samples: [], probe: time, replies: new Map(), expired: false }
          target.members.set(seat, selected)
          target.table.add(seat, entry.name ?? 'Pemain ' + seat)
        }
        if (selected.socket && selected.socket !== socket) {
          const previous = selected.socket
          selected.socket = undefined
          previous.emit('closed', 'Kursi dipulihkan di perangkat lain.')
          previous.disconnect()
        }
        room = target
        member = selected
        member.socket = socket
        member.expired = false
        room.table.restore(member.seat, time)
      } else if (code && code !== room?.code) return ack(fail('Keluar dari room aktif dahulu.'))
      const joined = room!
      const player = member!
      joined.last = time
      ack({ ok: true, value: { session: { code: joined.code, token: player.token, seat: player.seat }, snapshot: view(joined, player.seat) } })
      publish(joined)
    })
    socket.on('command', (request, ack) => {
      if (typeof ack !== 'function') return
      const time = now()
      if (time >= windowStart + 1000) { windowStart = time; commands = 0 }
      if (!current() || !request || !key.test(typeof request.id === 'string' ? request.id : '') || !request.command ||
        typeof request.command.kind !== 'string' || ++commands > 70) return ack(fail('Aksi tidak tersedia.'))
      const active = room!
      const player = member!
      const prior = player.replies.get(request.id)
      if (prior) return ack(prior)
      const changed = active.table.tick(time)
      const samples = [...player.samples].sort((a, b) => a - b)
      const latency = samples.length === 5 ? samples[2] / 2 : 0
      const switching = switchReply(active, player, request.command, time)
      const message = switching ? undefined : active.table.command(player.seat, request.command, time, latency)
      const reply = switching ?? (message ? fail(message) : { ok: true as const })
      player.replies.set(request.id, reply)
      if (player.replies.size > 512) player.replies.delete(player.replies.keys().next().value!)
      ack(reply)
      active.last = time
      if (rooms.has(active.code) && (reply.ok || changed)) publish(active)
    })
    socket.on('leave', ack => {
      if (current()) {
        const active = room!
        if (active.selection.cancel('Pergantian dibatalkan karena pemain keluar.')) active.table.notice = active.selection.notice
        active.table.remove(member!.seat, now(), true)
        active.members.delete(member!.seat)
        if (!active.members.size) close(active, 'Room berakhir.')
        else publish(active)
        room = undefined
        member = undefined
      }
      if (typeof ack === 'function') ack({ ok: true })
    })
    socket.on('disconnect', () => {
      if (!current()) return
      member!.socket = undefined
      if (room!.selection.cancel('Pergantian dibatalkan karena koneksi terputus.')) room!.table.notice = room!.selection.notice
      room!.table.disconnect(member!.seat, now())
      publish(room!)
    })
  })

  return {
    has: (code: string) => rooms.has(code),
    adopt(code: string, players: MigratingPlayer[]) {
      const room = create(code)
      room.table.capacity = Math.max(2, players.length)
      const time = now()
      for (const [index, player] of players.entries()) {
        const seat = seats[index]
        room.table.add(seat, player.name)
        room.table.players.get(seat)!.away = time
        room.members.set(seat, { seat, token: player.token, expired: false, replies: new Map(), samples: [], probe: time })
      }
    },
    tick(time: number) {
      for (const [address, entry] of attempts) if (time >= entry.until) attempts.delete(address)
      for (const room of rooms.values()) {
        const entries = [...room.members.values()]
        const expired = (member: Member) => {
          const away = room.table.players.get(member.seat)?.away
          return away !== undefined && time >= away + RECOVERY_MS
        }
        if (entries.every(expired) || time - room.last > 2 * 60 * 60_000) {
          close(room, 'Room Brain Brawl telah berakhir.')
          continue
        }
        let changed = room.selection.tick(time)
        if (changed) room.table.notice = room.selection.notice
        for (const member of entries) {
          if (!member.socket && !member.expired && expired(member)) {
            member.expired = true
            room.table.remove(member.seat, time, false)
            const player = room.table.players.get(member.seat)
            if (!player || player.withdrawn) room.members.delete(member.seat)
            changed = true
          }
          const socket = member.socket
          if (socket && time >= member.probe) {
            member.probe = time + 2500
            socket.timeout(1000).emit('timing:probe', error => {
              if (!error && member.socket === socket) member.samples = [...member.samples, Math.max(0, now() - time)].slice(-5)
            })
          }
        }
        if (room.table.tick(time) || changed) {
          room.last = time
          publish(room)
        }
      }
    },
    clear() { rooms.clear(); attempts.clear() },
  }
}
