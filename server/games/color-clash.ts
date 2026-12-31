import { randomInt, randomUUID } from 'node:crypto'
import type { Namespace, Socket } from 'socket.io'
import { BRAIN_BRAWL, COLOR_CLASH, HANGMAN, ROOM_ALPHABET, ROOM_CODE, UNO_TITLE, isDuelGame, type DuelGame, type GameId } from '../../src/shared/game-catalog'
import type { Reply, Session } from '../../src/shared/protocol'
import { COLOR_VERSION, type CardClientEvents, type CardServerEvents, type CardSnapshot } from '../../src/games/color-clash/protocol'
import type { Seat } from '../../src/games/color-clash/rules'
import { cleanName, human, Table, type Command } from '../../src/games/color-clash/table'
import { GameSelection } from '../game-selection'

type Peer = Socket<CardClientEvents, CardServerEvents>
type Member = { seat: Seat, token: string, key: string, socket?: Peer, replies: Map<string, Reply> }
type Room = {
  code: string, table: Table, members: Set<Member>, revision: number, touched: number
  switching?: { players: Member[], selection: GameSelection<GameId, Seat> }
}
type MigratingPlayer = { token: string, name: string }
const EXPIRE = 30_000
const LIMIT = 200
const UID = /^[a-zA-Z0-9_-]{16,64}$/
const fail = (message: string) => ({ ok: false as const, message })

export function cardRooms(channel: Namespace<CardClientEvents, CardServerEvents>, now: () => number,
  used: (code: string) => boolean, moveToDuel: (code: string, destination: DuelGame, players: MigratingPlayer[]) => Session[],
  moveToBrain: (code: string, players: MigratingPlayer[]) => void,
  moveToHangman: (code: string, players: MigratingPlayer[]) => void) {
  const rooms = new Map<string, Room>()
  const attempts = new Map<string, { until: number, count: number }>()
  const entryTickets = new Map<string, { room: Room, member: Member }>()
  const create = (code: string, time: number): Room => {
    const room = { code, table: new Table('online'), members: new Set<Member>(), revision: 0, touched: time }
    rooms.set(code, room)
    return room
  }
  function snapshot(room: Room, seat: Seat, time = now()): CardSnapshot {
    const switching = room.switching
    const proposal = switching?.selection.proposal
    return { ...room.table.view(seat, time), code: room.code, revision: room.revision,
      proposal: switching && proposal ? {
        id: proposal.id, by: proposal.by, destination: proposal.destination, stage: proposal.stage,
      } : undefined }
  }
  function publish(room: Room, time = now()) {
    room.revision += 1
    for (const member of room.members) member.socket?.emit('table', snapshot(room, member.seat, time))
  }

  function remove(room: Room, member: Member, intentional: boolean) {
    cancelSwitch(room, 'Pergantian dibatalkan karena pemain keluar.')
    room.members.delete(member)
    entryTickets.delete(member.key)
    room.table.expire(member.seat, intentional)
    if (!room.members.size) rooms.delete(room.code)
  }

  function cancelSwitch(room: Room, message: string) {
    if (!room.switching) return
    room.switching = undefined
    room.table.notice = message
  }

  function commandReply(room: Room, member: Member, command: Command, time: number): Reply {
    if (command.kind === 'switch') {
      const table = room.table
      if (room.switching || (table.phase !== 'lobby' && table.phase !== 'result')) {
        return fail('Pergantian tersedia dari lobi atau hasil pertandingan.')
      }
      if (isDuelGame(command.destination) && table.humans.length > 2) return fail('Game tujuan mendukung dua orang. Atur pemain di lobi terlebih dahulu.')
      const players = [...room.members].sort((a, b) => Number(b.seat === table.host) - Number(a.seat === table.host))
      if (players.some(player => !player.socket)) return fail('Tunggu teman tersambung kembali.')
      const selection = new GameSelection<GameId, Seat>(COLOR_CLASH, id => id === BRAIN_BRAWL || id === HANGMAN || isDuelGame(id))
      const reply = selection.propose(member.seat, command.destination, randomUUID(), players.map(player => player.seat), time)
      if (reply.ok) {
        room.switching = { players, selection }
        table.notice = ''
      }
      return reply
    }
    const switching = room.switching
    if (command.kind === 'switch-reply' || command.kind === 'switch-loaded') {
      if (!switching) return fail('Usulan ganti game sudah berakhir.')
      const { selection, players } = switching
      if (command.kind === 'switch-reply' && !['accept', 'decline', 'cancel'].includes(command.response)) return fail('Pilihan tidak dikenal.')
      const reply = command.kind === 'switch-reply' ? selection.respond(member.seat, command.proposal, command.response, time)
        : selection.loaded(member.seat, command.proposal, command.success === true, players.length > 1, time)
      if (reply.ok && !selection.proposal) {
        const destination = selection.gameId
        if (destination !== COLOR_CLASH) {
          const identities = players.map(item => ({ token: item.token, name: room.table.players[item.seat]!.name }))
          if (destination === BRAIN_BRAWL) {
            moveToBrain(room.code, identities)
            players.forEach((item, index) => item.socket?.emit('move:brain', { code: room.code, token: item.token, seat: (index + 1) as Seat }))
          } else if (destination === HANGMAN) {
            moveToHangman(room.code, identities)
            players.forEach((item, index) => item.socket?.emit('move:hangman', { code: room.code, token: item.token, seat: (index + 1) as Seat }))
          } else if (isDuelGame(destination)) {
            const sessions = moveToDuel(room.code, destination, identities)
            players.forEach((item, index) => item.socket?.emit('transfer', { game: destination, session: sessions[index] }))
          }
          rooms.delete(room.code)
          for (const item of room.members) entryTickets.delete(item.key)
          room.members.clear()
        }
        cancelSwitch(room, selection.notice)
      }
      return reply
    }
    if (switching) return fail('Selesaikan usulan ganti game dahulu.')
    const message = room.table.command(member.seat, command, time)
    return message ? fail(message) : { ok: true }
  }

  function pruneReplacedSeats(room: Room) {
    // Returning to the lobby retires tokens for offline substitutes.
    for (const member of room.members) {
      if (room.table.players[member.seat]?.type === 'human') continue
      room.members.delete(member)
      entryTickets.delete(member.key)
    }
  }

  function close(room: Room, message: string) {
    rooms.delete(room.code)
    for (const member of room.members) {
      member.socket?.emit('closed', message)
      entryTickets.delete(member.key)
    }
    room.members.clear()
  }

  function limit(address: string, time: number) {
    let entry = attempts.get(address)
    if (!entry || entry.until <= time) {
      entry = { until: time + 60_000, count: 0 }
      attempts.set(address, entry)
    }
    return ++entry.count <= 120
  }

  channel.on('connection', socket => {
    let attached: { room: Room, member: Member } | undefined
    let commandWindow = now()
    let commands = 0
    const current = () => attached && attached.room.members.has(attached.member) && attached.member.socket === socket ? attached : undefined
    socket.on('locate', (code, ack) => {
      if (typeof ack !== 'function') return
      if (!limit(socket.handshake.address, now())) return ack(fail('Terlalu banyak percobaan.'))
      ack({ ok: true, value: typeof code === 'string' && ROOM_CODE.test(code) && rooms.has(code) })
    })
    socket.on('enter', (entry, ack) => {
      if (typeof ack !== 'function') return
      if (!entry || entry.version !== COLOR_VERSION || typeof entry.key !== 'string' || !UID.test(entry.key)) {
        return ack(fail('Muat ulang game untuk memakai versi yang sama.'))
      }
      const time = now()
      if (!limit(socket.handshake.address, time)) return ack(fail('Terlalu banyak percobaan.'))
      const active = current()
      const ticket = entryTickets.get(entry.key)
      let room: Room | undefined
      let member: Member | undefined
      if (entry.token !== undefined) {
        if (typeof entry.code !== 'string' || typeof entry.token !== 'string' || !UID.test(entry.token)) return ack(fail('Sesi tidak sah.'))
        room = rooms.get(entry.code)
        member = room && [...room.members].find(candidate => candidate.token === entry.token)
        if (!member) return ack({ ...fail('Sesi sudah berakhir. Buat atau gabung ke room lagi.'), code: 'expired' })
      } else if (ticket) {
        ;({ room, member } = ticket)
      }
      if (active && active.member !== member) return ack(fail('Keluar dari room saat ini dulu.'))
      if (member?.socket && member.socket !== socket) return ack({ ...fail('Kursi ini sedang aktif di tab lain.'), code: 'duplicate' })
      if (!room) {
        if (entry.code !== undefined) {
          if (typeof entry.code !== 'string' || !ROOM_CODE.test(entry.code)) return ack(fail('Masukkan kode room enam karakter.'))
          room = rooms.get(entry.code)
          if (!room) return ack(fail('Room ' + UNO_TITLE + ' tidak ditemukan.'))
        } else {
          if (rooms.size >= LIMIT) return ack(fail('Server sedang penuh.'))
          let code: string
          do {
            code = Array.from({ length: 6 }, () => ROOM_ALPHABET[randomInt(ROOM_ALPHABET.length)]).join('')
          } while (rooms.has(code) || used(code))
          room = create(code, time)
        }
      }
      if (!member) {
        if (room.table.phase !== 'lobby' || room.switching) return ack(fail('Room sedang bermain atau berpindah game. Coba lagi setelah selesai.'))
        const seat = room.table.openSeats.find(candidate => !room!.table.players[candidate])
        if (!seat) {
          if (room.table.seats.some(id => room!.table.botSeat(id))) {
            room.table.notice = 'Ada teman yang ingin bergabung. Buka salah satu kursi bot.'
            publish(room)
          }
          return ack(fail('Room penuh. Minta host membuka kursi kosong di lobi.'))
        }
        member = { seat, token: randomUUID(), key: entry.key, replies: new Map() }
        room.table.add(seat, human(cleanName(entry.name) || 'Pemain ' + seat))
        room.members.add(member)
        entryTickets.set(entry.key, { room, member })
      }
      member.socket = socket
      attached = { room, member }
      room.table.restore(member.seat)
      room.table.suspended = false
      room.touched = time
      room.table.tick(time)
      ack({ ok: true, value: { session: { code: room.code, token: member.token, seat: member.seat }, snapshot: snapshot(room, member.seat, time) } })
      publish(room, time)
    })
    socket.on('command', (request, ack) => {
      if (typeof ack !== 'function') return
      const active = current()
      const time = now()
      if (time - commandWindow >= 1000) {
        commandWindow = time
        commands = 0
      }
      if (!active || !request || typeof request.id !== 'string' || !UID.test(request.id)
        || !request.command || typeof request.command.kind !== 'string' || ++commands > 50) return ack(fail('Perintah tidak tersedia.'))
      const { room, member } = active
      const prior = member.replies.get(request.id)
      if (prior) return ack(prior)
      const command = request.command
      const advanced = room.table.tick(time)
      const reply = commandReply(room, member, command, time)
      if (reply.ok && command.kind === 'move-seat') {
        for (const player of room.members) {
          if (player.seat === command.from) player.seat = command.to
          else if (player.seat === command.to) player.seat = command.from
        }
      }
      if (reply.ok && command.kind === 'lobby') pruneReplacedSeats(room)
      member.replies.set(request.id, reply)
      if (member.replies.size > 128) member.replies.delete(member.replies.keys().next().value!)
      ack(reply)
      if ((reply.ok || advanced) && rooms.has(room.code)) {
        room.touched = time
        room.table.tick(time)
        publish(room, time)
      }
    })
    socket.on('leave', ack => {
      const active = current()
      if (active) {
        remove(active.room, active.member, true)
        publish(active.room)
        attached = undefined
      }
      if (typeof ack === 'function') ack({ ok: true })
    })
    socket.on('disconnect', () => {
      const active = current()
      if (!active) return
      const { room, member } = active
      member.socket = undefined
      const time = now()
      room.table.disconnect(member.seat, time)
      cancelSwitch(room, 'Pergantian dibatalkan karena koneksi terputus.')
      room.table.suspended = !room.table.onlineHumans.length
      room.table.tick(time)
      publish(room, time)
    })
  })

  return {
    has: (code: string) => rooms.has(code),
    adopt(code: string, players: MigratingPlayer[]) {
      const time = now()
      const room = create(code, time)
      room.table.capacity = Math.max(2, players.length)
      players.forEach((item, index) => {
        const seat = (index + 1) as Seat
        room.table.add(seat, { ...human(item.name || 'Pemain ' + seat), away: time })
        room.members.add({ seat, token: item.token, key: randomUUID(), replies: new Map() })
      })
    },
    tick(time: number) {
      for (const [address, info] of attempts) if (time >= info.until) attempts.delete(address)
      for (const room of rooms.values()) {
        let changed = false
        if (room.switching?.selection.tick(time)) {
          cancelSwitch(room, room.switching.selection.notice)
          changed = true
        }
        const away = [...room.members].filter(member => {
          const since = room.table.players[member.seat]?.away
          return since != null && time >= since + EXPIRE
        })
        if ((!room.table.onlineHumans.length && away.length === room.members.size) || time - room.touched > 2 * 60 * 60_000) {
          close(room, 'Room telah berakhir.')
          continue
        }
        for (const member of away) {
          const table = room.table
          if (table.players[member.seat]?.substitute) {
            if (table.phase === 'lobby') remove(room, member, false)
            continue
          }
          if (table.phase === 'lobby' || !table.rules.replacement) {
            remove(room, member, false)
            pruneReplacedSeats(room)
          }
          else table.expire(member.seat)
          changed = true
        }
        if (room.table.tick(time) || changed) {
          room.touched = time
          publish(room, time)
        }
      }
    },
    clear() { rooms.clear(); attempts.clear(); entryTickets.clear() },
  }
}
