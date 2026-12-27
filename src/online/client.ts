import { io, type Socket } from 'socket.io-client'
import {
  PROTOCOL, ROOM_CODE, type Action, type Availability, type ClientEvents, type Direction,
  type LobbyChange, type Reply, type RoomSnapshot, type ServerEvents, type Session,
} from '../shared/protocol'

const STORAGE = 'dapur-kapal-oleng-room'
export function requestId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')
}

export function storedSession(): Session | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(STORAGE) ?? 'null')
    return value && typeof value.id === 'string' && typeof value.token === 'string'
      && typeof value.code === 'string' && ROOM_CODE.test(value.code)
      && (value.player === 1 || value.player === 2) ? value : null
  } catch {
    return null
  }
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

  constructor(private readonly callbacks: Callbacks) {}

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
      else this.callbacks.changed()
    })
    socket.on('disconnect', () => {
      this.connected = false
      if (this.session && !this.closed) {
        this.notice = 'Koneksi terputus. Menyambung kembali…'
        this.recovery ??= setTimeout(() => this.end('Sesi tidak dapat dipulihkan. Buat room baru.'), 36_000)
      }
      this.callbacks.changed()
    })
    socket.on('match:snapshot', snapshot => {
      if (this.closed || snapshot.id !== this.session?.id || snapshot.revision <= (this.snapshot?.revision ?? 0)) return
      if (snapshot.generation !== this.snapshot?.generation) this.sequence = 0
      this.snapshot = snapshot
      this.callbacks.changed()
    })
    socket.on('timing:probe', reply => reply())
    socket.on('match:event', event => {
      const snapshot = this.snapshot
      if (!this.closed && snapshot && event.id === this.session?.id && event.round === snapshot.round
        && event.generation === snapshot.generation) this.callbacks.events(event)
    })
    socket.on('action:result', result => {
      const snapshot = this.snapshot
      if (!this.closed && snapshot && result.id === this.session?.id && result.round === snapshot.round
        && result.generation === snapshot.generation) this.callbacks.action(result)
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

  async enter(kind: 'create' | 'join', code = '') {
    if (this.busy || (this.session && !this.closed)) return
    this.snapshot = null
    this.closed = false
    const key = kind + ':' + code
    if (key !== this.ticket?.key) this.ticket = { key, requestId: requestId() }
    const entry = { version: PROTOCOL, requestId: this.ticket!.requestId }
    await this.admit((socket, finish) => {
      if (kind === 'create') socket.timeout(5000).emit('room:create', entry, finish)
      else socket.timeout(5000).emit('room:join', { ...entry, code }, finish)
    })
  }

  async restore(saved = this.session) {
    if (!saved || this.busy) return
    this.session = saved
    this.recovery ??= setTimeout(() => this.end('Sesi tidak dapat dipulihkan. Buat room baru.'), 36_000)
    await this.admit((socket, finish) => {
      socket.timeout(5000).emit('room:resume', {
        version: PROTOCOL, requestId: requestId(), id: saved.id, token: saved.token,
      }, finish)
    }, true)
  }

  private async admit(
    send: (socket: Socket<ServerEvents, ClientEvents>, finish: (error: Error | null, result: Reply<Session>) => void) => void,
    resuming = false,
  ) {
    const socket = this.connection()
    if (!socket) {
      this.notice = 'Mode online belum tersedia. Kamu tetap bisa memilih Main Lokal.'
      if (resuming) this.end(this.notice)
      else this.callbacks.changed()
      return
    }
    const nonce = this.sessionNonce
    this.busy = this.joining = true
    this.notice = resuming ? 'Memulihkan kursi…' : 'Menghubungi server…'
    this.callbacks.changed()
    if (await this.waitForConnection(socket) && nonce === this.sessionNonce) {
      await new Promise<void>(resolve => send(socket, (error, result) => {
        if (nonce === this.sessionNonce) {
          if (error) this.notice = 'Server belum menjawab. Coba lagi.'
          else if (!result.ok) {
            this.ticket = undefined
            this.notice = result.message
            if (resuming && result.code === 'duplicate' && this.duplicateAttempts < 3) {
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
            try { sessionStorage.setItem(STORAGE, JSON.stringify(this.session)) } catch { /* storage is optional */ }
            socket.emit('room:availability', { id: this.session.id, available: this.availability })
          }
        }
        resolve()
      }))
    } else this.notice = 'Mode online belum tersedia. Coba lagi atau pilih Main Lokal.'
    if (nonce !== this.sessionNonce) return
    this.busy = this.joining = false
    if (!this.session && this.notice) socket.disconnect()
    this.callbacks.changed()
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
      this.callbacks.changed()
    })
    this.callbacks.changed()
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
      this.callbacks.changed()
    })
    this.callbacks.changed()
  }

  move(direction: Direction) {
    const snap = this.snapshot
    if (!snap || snap.phase !== 'playing' || !this.socket?.connected) return
    this.socket.emit('input:move', {
      id: snap.id, round: snap.round, generation: snap.generation, sequence: ++this.sequence, ...direction,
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
          this.callbacks.changed()
        }
        resolve()
      }))
  }

  action(kind: Action['kind'], target?: Action['target'], emote?: number, direction?: Direction) {
    const snap = this.snapshot
    if (!snap || snap.phase !== 'playing' || !this.socket?.connected) return
    const actionId = requestId()
    this.socket.emit('input:action', { id: snap.id, round: snap.round, generation: snap.generation, actionId, kind, target, emote, direction })
    return actionId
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
    try { sessionStorage.removeItem(STORAGE) } catch { /* storage is optional */ }
    this.socket?.disconnect()
    this.callbacks.changed()
  }

  dispose() {
    clearTimeout(this.recovery)
    clearTimeout(this.retryResume)
    this.socket?.removeAllListeners()
    this.socket?.disconnect()
  }
}
