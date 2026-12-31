import { io, type Socket } from 'socket.io-client'
import { ROOM_CODE, type GameId } from '../../shared/game-catalog'
import type { Command } from './engine'
import { BRAIN_VERSION, type BrainClientEvents, type BrainServerEvents, type BrainSession, type BrainSnapshot } from './protocol'

const KEY = 'duo-brain-brawl-room'
const endpoint = () => import.meta.env.VITE_GAME_SERVER_URL || (import.meta.env.DEV ? location.origin : '')
function connection() {
  return io(endpoint().replace(/\/+$/, '') + '/brain-brawl', {
    transports: ['websocket'], autoConnect: false, forceNew: true, reconnectionDelayMax: 1600,
  }) as Socket<BrainServerEvents, BrainClientEvents>
}
function save(value?: BrainSession) {
  try {
    if (value) sessionStorage.setItem(KEY, JSON.stringify(value))
    else sessionStorage.removeItem(KEY)
  } catch { /* Storage is optional. */ }
}
export function savedBrainSession(): BrainSession | undefined {
  try {
    const value = JSON.parse(sessionStorage.getItem(KEY) ?? 'null')
    if (value && typeof value.code === 'string' && ROOM_CODE.test(value.code) && typeof value.token === 'string' && [1, 2, 3, 4].includes(value.seat)) return value
  } catch { /* Storage is optional. */ }
}
export async function resolveRoomGame(code: string): Promise<GameId | null | undefined> {
  if (!endpoint() || !ROOM_CODE.test(code)) return undefined
  const socket = connection()
  try {
    socket.connect()
    const result = await socket.timeout(2000).emitWithAck('resolve-room', code)
    return result.ok ? result.value : undefined
  } catch { return undefined }
  finally { socket.disconnect() }
}

export class BrainClient {
  private socket?: ReturnType<typeof connection>
  private dead = false
  session?: BrainSession
  snapshot?: BrainSnapshot
  busy = false
  message = ''
  constructor(private readonly changed: () => void, private readonly transfer: BrainServerEvents['transfer']) {}
  get connected() { return Boolean(this.session && this.socket?.connected && !this.busy) }
  private open() {
    if (this.socket) return this.socket
    const socket = connection()
    socket.on('state', snapshot => {
      if (this.session?.code !== snapshot.code || (this.snapshot?.revision ?? -1) >= snapshot.revision) return
      this.snapshot = snapshot
      this.changed()
    })
    socket.on('connect', () => {
      if (this.session && !this.busy) void this.enter(this.session.code, undefined, this.session.token)
    })
    socket.on('disconnect', () => {
      if (this.session && !this.dead) { this.message = 'Menyambung kembali…'; this.changed() }
    })
    socket.on('closed', message => {
      this.session = undefined
      this.snapshot = undefined
      this.message = message
      save()
      this.changed()
    })
    socket.on('timing:probe', ack => ack())
    socket.on('transfer', event => {
      this.transfer(event)
      this.session = undefined
      this.snapshot = undefined
      save()
      socket.disconnect()
    })
    this.socket = socket
    return socket
  }
  async enter(code?: string, name?: string, token?: string) {
    if (this.dead || this.busy) return
    if (!endpoint()) { this.message = 'Alamat server online belum diatur.'; this.changed(); return }
    const socket = this.open()
    this.busy = true
    this.message = 'Menghubungkan…'
    this.changed()
    socket.connect()
    try {
      const result = await socket.timeout(5500).emitWithAck('enter', { version: BRAIN_VERSION, code, name, token })
      if (this.dead || socket !== this.socket) return
      if (result.ok) {
        this.session = result.value.session
        this.snapshot = result.value.snapshot
        this.message = ''
        save(this.session)
      } else {
        this.message = result.message
        if (token && result.code === 'expired') { this.session = undefined; this.snapshot = undefined; save() }
      }
    } catch {
      this.message = 'Server belum merespons. Coba lagi.'
    } finally {
      this.busy = false
      if (!this.dead) this.changed()
    }
  }
  async send(command: Command) {
    if (!this.socket || !this.connected) return
    this.message = ''
    const request = { id: crypto.randomUUID(), command }
    try {
      const result = await this.socket.timeout(2000).emitWithAck('command', request)
      if (!result.ok) this.message = result.message
    } catch {
      this.message = 'Memeriksa jawaban…'
      try {
        if (this.connected) {
          const result = await this.socket.timeout(2300).emitWithAck('command', request)
          this.message = result.ok ? '' : result.message
        }
      } catch { this.message = 'Server belum mengonfirmasi. Periksa koneksi.' }
    }
    if (!this.dead) this.changed()
  }
  async leave() {
    if (this.socket && this.connected) {
      try { await this.socket.timeout(1400).emitWithAck('leave') } catch { /* The server expires disconnected seats. */ }
    }
    this.session = undefined
    this.snapshot = undefined
    this.socket?.disconnect()
    this.socket = undefined
    save()
  }
  dispose() { this.dead = true; this.socket?.disconnect() }
}
