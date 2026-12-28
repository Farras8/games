import { io, type Socket } from 'socket.io-client'
import {
  PROTOCOL, type Action, type Availability, type ClientEvents, type Direction,
  type LobbyChange, type Reply, type RoomSnapshot, type ServerEvents, type Session,
} from '../shared/protocol'
import { SESSION_KEY } from '../platform/session'
import { DAPUR, type GameId } from '../shared/game-catalog'
import type { Technique } from '../games/smash-rush/sim'
import type { Aim } from '../games/smash-rush/rules'

export function requestId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')
}

type Callbacks = {
  changed: () => void
  events: ServerEvents['match:event']
  action: ServerEvents['action:result']
}

export class OnlineClient {
  session: Session | null = null
  snapshot: RoomSnapshot | null = null
  connected = false
  busy = false
  notice = ''
  closed = false
  private socket?: Socket<ServerEvents, ClientEvents>
  private joining = false
  private ticket?: { key: string, requestId: string }
  private recovery?: ReturnType<typeof setTimeout>
  private retryResume?: ReturnType<typeof setTimeout>
  private duplicateAttempts = 0
  private availability: Availability = 'hidden'
  private sequence = 0
  private sessionNonce = 0

  private callbacks?: Callbacks

  subscribe(callbacks: Callbacks, signal: AbortSignal) {
    this.callbacks = callbacks
    signal.addEventListener('abort', () => {
      if (this.callbacks === callbacks) this.callbacks = undefined
    }, { once: true })
  }

  private connection() {
    if (this.socket) return this.socket
    const endpoint = import.meta.env.VITE_GAME_SERVER_URL || (import.meta.env.DEV ? location.origin : '')
    if (!endpoint) return undefined
    const socket = io(endpoint, {
      autoConnect: false, transports: ['websocket'], timeout: 4500, reconnectionDelayMax: 2000,
    })
    socket.on('connect', () => {
      this.connected = true
      if (this.session && !this.joining) void this.restore()
      else this.callbacks?.changed()
    })
    socket.on('disconnect', () => {
      this.connected = false
      if (this.session && !this.closed) {
        this.notice = 'Koneksi terputus. Menyambung kembali…'
        this.recovery ??= setTimeout(() => this.end('Sesi tidak dapat dipulihkan. Buat room baru.'), 36_000)
      }
      this.callbacks?.changed()
    })
    socket.on('match:snapshot', snapshot => {
      if (this.closed || snapshot.id !== this.session?.id || snapshot.revision <= (this.snapshot?.revision ?? 0)) return
      if (snapshot.generation !== this.snapshot?.generation || snapshot.gameEpoch !== this.snapshot?.gameEpoch) this.sequence = 0
      this.snapshot = snapshot
      this.callbacks?.changed()
    })
    socket.on('timing:probe', reply => reply())
    socket.on('match:event', event => {
      const snapshot = this.snapshot
      if (!this.closed && snapshot && event.id === this.session?.id && event.round === snapshot.round
        && event.gameId === snapshot.gameId && event.gameEpoch === snapshot.gameEpoch
        && event.generation === snapshot.generation) this.callbacks?.events(event)
    })
    socket.on('action:result', result => {
      const snapshot = this.snapshot
      if (!this.closed && snapshot && result.id === this.session?.id && result.round === snapshot.round
        && result.gameId === snapshot.gameId && result.gameEpoch === snapshot.gameEpoch
        && result.generation === snapshot.generation) this.callbacks?.action(result)
    })
    socket.on('room:closed', notice => {
      if (notice.id === this.session?.id) {
        const series = notice.series
        this.end(notice.message + (series?.rounds.length && !series.complete
          ? ' · Seri belum selesai · ' + series.wins[1] + '–' + series.wins[2] : ''))
      }
    })
    this.socket = socket
    return socket
  }

  private async waitForConnection(socket: Socket<ServerEvents, ClientEvents>) {
    if (socket.connected) return true
    return new Promise<boolean>(resolve => {
      const finish = (connected: boolean) => {
        clearTimeout(timer)
        socket.off('connect', onConnected)
        resolve(connected)
      }
      const onConnected = () => finish(true)
      const timer = setTimeout(() => finish(false), 5000)
      socket.once('connect', onConnected)
      socket.connect()
    })
  }

  async enter(kind: 'create' | 'join', code = '', gameId: GameId = DAPUR) {
    if (this.busy || (this.session && !this.closed)) return
    this.snapshot = null
    this.closed = false
    const key = kind + ':' + code + ':' + gameId
    if (key !== this.ticket?.key) this.ticket = { key, requestId: requestId() }
    const entry = { version: PROTOCOL, requestId: this.ticket!.requestId }
    await this.admit((socket, finish) => {
      if (kind === 'create') socket.timeout(5000).emit('room:create', { ...entry, gameId }, finish)
      else socket.timeout(5000).emit('room:join', { ...entry, code }, finish)
    })
  }

  async restore(saved = this.session, quiet = false) {
    if (!saved || this.busy) return
    this.session = saved
    this.recovery ??= setTimeout(() => this.end('Sesi tidak dapat dipulihkan. Buat room baru.'), 36_000)
    await this.admit((socket, finish) => {
      socket.timeout(5000).emit('room:resume', {
        version: PROTOCOL, requestId: requestId(), id: saved.id, token: saved.token,
      }, finish)
    }, true, quiet)
  }

  private async admit(
    send: (socket: Socket<ServerEvents, ClientEvents>, finish: (error: Error | null, result: Reply<Session>) => void) => void,
    resuming = false,
    quiet = false,
  ) {
    const socket = this.connection()
    if (!socket) {
      this.notice = 'Mode online belum tersedia. Kamu tetap bisa memilih Main Lokal.'
      if (resuming) this.end(this.notice)
      else this.callbacks?.changed()
      return
    }
    const nonce = this.sessionNonce
    this.busy = this.joining = true
    this.notice = resuming ? 'Memulihkan kursi…' : 'Menghubungi server…'
    if (!quiet) this.callbacks?.changed()
    if (await this.waitForConnection(socket) && nonce === this.sessionNonce) {
      await new Promise<void>(resolve => send(socket, (error, result) => {
        if (nonce === this.sessionNonce) {
          if (error) this.notice = 'Server belum menjawab. Coba lagi.'
          else if (!result.ok) {
            this.ticket = undefined
            this.notice = result.message
            if (resuming && !quiet && result.code === 'duplicate' && this.duplicateAttempts < 3) {
              this.duplicateAttempts += 1
              clearTimeout(this.retryResume)
              this.retryResume = setTimeout(() => void this.restore(), 450)
            } else if (resuming && (result.code === 'expired' || result.code === 'duplicate')) this.end(result.message)
          } else {
            clearTimeout(this.recovery)
            this.recovery = undefined
            this.duplicateAttempts = 0
            clearTimeout(this.retryResume)
            this.ticket = undefined
            this.session = result.value
            this.notice = resuming ? 'Tersambung kembali' : ''
            try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(this.session)) } catch { /* storage is optional */ }
            socket.emit('room:availability', { id: this.session.id, available: this.availability })
          }
        }
        resolve()
      }))
    } else if (nonce === this.sessionNonce) this.notice = 'Mode online belum tersedia. Coba lagi atau pilih Main Lokal.'
    if (nonce !== this.sessionNonce) return
    this.busy = this.joining = false
    if (!this.session && this.notice) socket.disconnect()
    if (!quiet) this.callbacks?.changed()
  }

  setAvailability(available: Availability) {
    if (this.availability === available) return
    this.availability = available
    if (this.socket?.connected && this.session) {
      this.socket.emit('room:availability', { id: this.session.id, available })
    }
  }

  vote(value: boolean) {
    const snap = this.snapshot
    const socket = this.socket
    if (!socket?.connected || !snap || this.busy) return
    const event = snap.phase === 'lobby' ? 'room:ready'
      : snap.phase === 'paused' ? 'match:continue' : snap.phase === 'results' ? 'match:rematch' : null
    if (!event) return
    this.busy = true
    const key = event + ':' + snap.id + ':' + snap.phaseEpoch + ':' + value
    if (this.ticket?.key !== key) this.ticket = { key, requestId: requestId() }
    socket.timeout(5000).emit(event, {
      id: snap.id, round: snap.round, phaseEpoch: snap.phaseEpoch, requestId: this.ticket.requestId, value,
    }, (error, reply) => {
      if (this.session?.id !== snap.id) return
      this.busy = false
      if (!error) this.ticket = undefined
      this.notice = error ? 'Server belum mengonfirmasi. Coba lagi.' : reply.ok ? '' : reply.message
      this.callbacks?.changed()
    })
    this.callbacks?.changed()
  }

  pause() {
    const snap = this.snapshot
    if (!snap || !this.socket?.connected || (snap.phase !== 'playing' && snap.phase !== 'countdown')) return
    this.stop()
    this.notice = 'Menunggu jeda…'
    this.socket.timeout(5000).emit('match:pause', {
      id: snap.id, round: snap.round, phaseEpoch: snap.phaseEpoch, requestId: requestId(),
    }, (error, reply) => {
      this.notice = error ? 'Jeda belum dikonfirmasi. Coba lagi.' : reply.ok ? '' : reply.message
      this.callbacks?.changed()
    })
    this.callbacks?.changed()
  }

  move(direction: Direction) {
    const snap = this.snapshot
    if (!snap || snap.phase !== 'playing' || !this.socket?.connected) return
    this.socket.emit('input:move', {
      id: snap.id, gameId: snap.gameId, gameEpoch: snap.gameEpoch,
      round: snap.round, generation: snap.generation, sequence: ++this.sequence, ...direction,
    })
  }

  stop() { this.move({ horizontal: 0, vertical: 0 }) }

  configure(change: LobbyChange) {
    const snap = this.snapshot
    const socket = this.socket
    if (!snap || !socket?.connected) return Promise.resolve()
    return new Promise<void>(resolve => socket.timeout(5000).emit('room:configure', { ...change, id: snap.id, round: snap.round, phaseEpoch: snap.phaseEpoch },
      (error, reply) => {
        if (this.session?.id === snap.id) {
          this.notice = error ? 'Server belum mengonfirmasi.' : reply.ok ? '' : reply.message
          this.callbacks?.changed()
        }
        resolve()
      }))
  }

  action(kind: Action['kind'], target?: Action['target'], emote?: number, direction?: Direction) {
    const snap = this.snapshot
    if (!snap || snap.phase !== 'playing' || !this.socket?.connected) return
    const actionId = requestId()
    this.socket.emit('input:action', { id: snap.id, gameId: snap.gameId, gameEpoch: snap.gameEpoch,
      round: snap.round, generation: snap.generation, actionId, kind, target, emote, direction })
    return actionId
  }

  racket(technique: Technique, aim: Aim = 0) {
    this.smashAction({ kind: 'racket', technique, aim })
  }

  smashAction(action: Pick<Action, 'kind' | 'technique' | 'emote' | 'aim'>) {
    const snap = this.snapshot
    if (!snap?.smash || snap.phase !== 'playing' || !this.socket?.connected) return
    this.socket.emit('input:action', {
      id: snap.id, gameId: snap.gameId, gameEpoch: snap.gameEpoch, round: snap.round, generation: snap.generation,
      actionId: requestId(), rally: snap.smash.rally, ...action,
    })
  }

  async selectGame(command: { destination: GameId }
    | { proposalId: string, response: 'accept' | 'decline' | 'cancel' }
    | { proposalId: string, success: boolean }): Promise<Reply> {
    const socket = this.socket
    const snap = this.snapshot
    if (!socket?.connected || !snap) return { ok: false, message: 'Koneksi ke room terputus.' }
    const scope = { id: snap.id, round: snap.round, phaseEpoch: snap.phaseEpoch,
      gameId: snap.gameId, gameEpoch: snap.gameEpoch }
    const reply = new Promise<Reply>(resolve => {
      const finish = (error: Error | null, result: Reply) =>
        resolve(error ? { ok: false, message: 'Server belum mengonfirmasi. Coba lagi.' } : result)
      if ('destination' in command) {
        socket.timeout(5000).emit('room:propose-game', { ...scope, ...command, requestId: requestId() }, finish)
      } else if ('response' in command) socket.timeout(5000).emit('room:respond-game', { ...scope, ...command }, finish)
      else socket.timeout(5000).emit('room:game-loaded', { ...scope, ...command }, finish)
    })
    return reply
  }

  async leave() {
    const id = this.session?.id
    if (id && this.socket?.connected) {
      await new Promise<void>(resolve => this.socket?.timeout(1500).emit('room:leave', { id, requestId: requestId() }, () => resolve()))
    }
    this.end('')
    this.snapshot = null
  }

  end(message: string) {
    this.sessionNonce += 1
    this.closed = true
    this.session = null
    this.busy = this.joining = false
    this.ticket = undefined
    this.notice = message
    clearTimeout(this.recovery)
    clearTimeout(this.retryResume)
    this.recovery = undefined
    try { sessionStorage.removeItem(SESSION_KEY) } catch { /* storage is optional */ }
    this.socket?.disconnect()
    this.callbacks?.changed()
  }

  dispose() {
    this.sessionNonce += 1
    clearTimeout(this.recovery)
    clearTimeout(this.retryResume)
    this.socket?.removeAllListeners()
    this.socket?.disconnect()
    this.socket = undefined
    this.recovery = this.retryResume = undefined
    this.snapshot = null
    this.session = null
    this.busy = this.joining = this.connected = this.closed = false
    this.notice = ''
    this.ticket = undefined
    this.availability = 'hidden'
  }
}
