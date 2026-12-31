import { io, type Socket } from 'socket.io-client'
import { ROOM_CODE } from '../../shared/game-catalog'
import type { ClientEvents, Command, HangmanSession, RoomSnapshot, RoomTransfer, ServerEvents } from './protocol'

const key = 'duo-hangman-room'
function save(session?: HangmanSession) {
  try {
    if (session) sessionStorage.setItem(key, JSON.stringify(session))
    else sessionStorage.removeItem(key)
  } catch { /* Storage is optional. */ }
}
export function savedHangmanSession(): HangmanSession | undefined {
  try {
    const session = JSON.parse(sessionStorage.getItem(key) ?? 'null')
    if (session && ROOM_CODE.test(session.code) && typeof session.token === 'string' && [1, 2, 3, 4].includes(session.seat)) return session
  } catch { /* Storage is optional. */ }
}

export class HangmanClient {
  private socket?: Socket<ServerEvents, ClientEvents>
  private dead = false
  session?: HangmanSession
  snapshot?: RoomSnapshot
  received = 0
  busy = false
  message = ''
  constructor(private changed: () => void, private transfer: (event: RoomTransfer) => void) {}
  get connected() { return Boolean(this.session && this.socket?.connected && !this.busy) }

  private open() {
    const endpoint = import.meta.env.VITE_GAME_SERVER_URL || (import.meta.env.DEV ? location.origin : '')
    if (!endpoint) return undefined
    if (this.socket) return this.socket
    const socket: Socket<ServerEvents, ClientEvents> = io(endpoint.replace(/\/+$/, '') + '/hangman', {
      transports: ['websocket'], autoConnect: false, forceNew: true, reconnectionDelayMax: 1800,
    })
    socket.on('state', state => {
      if (this.session?.code !== state.code || (this.snapshot?.revision ?? -1) >= state.revision) return
      this.snapshot = state
      this.received = performance.now()
      this.changed()
    })
    socket.on('connect', () => {
      if (this.session && !this.busy) void this.enter(this.session.code, undefined, this.session.token)
    })
    socket.on('disconnect', () => {
      if (this.dead || !this.session) return
      this.message = 'Menyambung kembali…'
      this.changed()
    })
    socket.on('closed', message => { this.reset(); this.message = message; this.changed() })
    socket.on('transfer', event => { this.reset(); this.transfer(event) })
    this.socket = socket
    return socket
  }

  async enter(code?: string, name?: string, token?: string) {
    if (this.dead || this.busy) return
    const socket = this.open()
    if (!socket) { this.message = 'Alamat server online belum diatur.'; this.changed(); return }
    this.busy = true
    this.message = 'Menghubungkan…'
    this.changed()
    socket.connect()
    try {
      const result = await socket.timeout(5500).emitWithAck('enter', { code, name, token })
      if (this.dead || socket !== this.socket) return
      if (result.ok) {
        this.session = result.value.session
        this.snapshot = result.value.snapshot
        this.received = performance.now()
        this.message = ''
        save(this.session)
      } else {
        this.message = result.message
        if (token && result.code === 'expired') this.reset()
      }
    } catch { this.message = 'Server belum merespons. Coba lagi.' }
    finally {
      this.busy = false
      if (!this.dead) this.changed()
    }
  }

  async send(command: Command) {
    const socket = this.socket
    if (!socket || !this.connected) return
    const event = { id: crypto.randomUUID(), command }
    this.message = ''
    try {
      const result = await socket.timeout(1800).emitWithAck('action', event).catch(() =>
        socket.connected ? socket.timeout(1800).emitWithAck('action', event) : Promise.reject(new Error('Koneksi putus')))
      if (!result.ok) this.message = result.message
    } catch { this.message = 'Aksi belum dikonfirmasi. Periksa koneksi.' }
    if (!this.dead && socket === this.socket) this.changed()
  }
  async leave() {
    if (this.connected) {
      try { await this.socket!.timeout(1000).emitWithAck('leave') } catch { /* The seat expires on the server. */ }
    }
    this.reset()
  }
  private reset() {
    this.session = undefined
    this.snapshot = undefined
    save()
    this.socket?.disconnect()
    this.socket = undefined
  }
  dispose() { this.dead = true; this.socket?.disconnect() }
}
