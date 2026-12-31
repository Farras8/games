import { io, type Socket } from 'socket.io-client'
import { ROOM_CODE } from '../../shared/game-catalog'
import { COLOR_VERSION, type CardClientEvents, type CardServerEvents, type CardSession, type CardSnapshot, type Transfer } from './protocol'
import type { Command } from './table'

const KEY = 'duo-color-clash-room'
export function savedCardSession(): CardSession | undefined {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null')
    if (saved && ROOM_CODE.test(saved.code) && typeof saved.token === 'string' && [1, 2, 3, 4].includes(saved.seat)) return saved
  } catch { /* storage may be unavailable */ }
}
function store(session?: CardSession) {
  try {
    if (session) sessionStorage.setItem(KEY, JSON.stringify(session))
    else sessionStorage.removeItem(KEY)
  } catch { /* the current connection can still play */ }
}
const endpoint = () => import.meta.env.VITE_GAME_SERVER_URL || (import.meta.env.DEV ? location.origin : '')
function createSocket() {
  return io(endpoint().replace(/\/+$/, '') + '/color-clash', {
    transports: ['websocket'], timeout: 4000, reconnectionDelayMax: 1500, autoConnect: false, forceNew: true,
  }) as Socket<CardServerEvents, CardClientEvents>
}
export async function locateColorRoom(code: string) {
  if (!endpoint() || !ROOM_CODE.test(code)) return false
  const socket = createSocket()
  try {
    socket.connect()
    const reply = await socket.timeout(3500).emitWithAck('locate', code)
    return reply.ok && reply.value
  } catch {
    return false
  } finally {
    socket.disconnect()
  }
}

export class CardClient {
  session?: CardSession
  snapshot?: CardSnapshot
  message = ''
  busy = false
  private socket?: ReturnType<typeof createSocket>
  private attempt?: { key: string, code?: string, name?: string, token?: string }
  private retry?: ReturnType<typeof setTimeout>
  private stopped = false

  constructor(private readonly changed: () => void, private readonly transfer: (event: Transfer) => void,
    private readonly moveToBrain?: (session: CardSession) => void, private readonly moveToHangman?: (session: CardSession) => void) {}

  get connected() { return Boolean(this.socket?.connected && this.session && !this.busy) }

  private connect() {
    if (this.socket) return this.socket
    const socket = createSocket()
    socket.on('connect', () => {
      if (this.session && !this.busy) void this.enter(this.session.code, undefined, this.session)
      this.changed()
    })
    socket.on('disconnect', () => {
      if (!this.stopped && this.session) this.message = 'Koneksi putus. Menyambung kembali…'
      this.changed()
    })
    socket.on('table', snapshot => {
      if (!this.session || snapshot.code !== this.session.code || snapshot.revision <= (this.snapshot?.revision ?? -1)) return
      this.snapshot = snapshot
      if (snapshot.seat && snapshot.seat !== this.session.seat) {
        this.session = { ...this.session, seat: snapshot.seat }
        store(this.session)
      }
      this.changed()
    })
    socket.on('closed', message => {
      this.reset()
      this.message = message
      this.changed()
    })
    socket.on('transfer', event => {
      this.transfer(event)
      this.reset()
    })
    socket.on('move:brain', session => {
      this.moveToBrain?.(session)
      this.reset()
    })
    socket.on('move:hangman', session => {
      this.moveToHangman?.(session)
      this.reset()
    })
    this.socket = socket
    return socket
  }

  async enter(code?: string, name?: string, session?: CardSession) {
    if (this.busy || this.stopped) return
    if (!endpoint()) {
      this.message = 'Alamat server online belum diatur.'
      return this.changed()
    }
    const token = session?.token
    const prior = this.attempt
    this.attempt = prior && prior.code === code && prior.token === token && prior.name === name
      ? prior : { key: crypto.randomUUID(), code, token, name }
    const request = this.attempt
    this.busy = true
    this.message = 'Menghubungkan ke server…'
    this.changed()
    const socket = this.connect()
    socket.connect()
    try {
      const result = await socket.timeout(5200).emitWithAck('enter', { version: COLOR_VERSION, ...request })
      if (this.stopped || socket !== this.socket) return
      if (result.ok) {
        this.session = result.value.session
        this.snapshot = result.value.snapshot
        this.attempt = undefined
        store(this.session)
        this.message = ''
      } else {
        this.message = result.message
        this.attempt = undefined
        if (token && result.code === 'duplicate') {
          this.retry = setTimeout(() => void this.enter(code, name, session), 1500)
        } else if (token) {
          this.session = undefined
          this.snapshot = undefined
          store()
        }
      }
    } catch {
      if (!this.stopped && socket === this.socket) {
        this.message = 'Server belum merespons. Coba sambungkan lagi.'
        if (token) this.retry = setTimeout(() => void this.enter(code, name, session), 2000)
      }
    } finally {
      if (socket === this.socket) {
        this.busy = false
        this.changed()
      }
    }
  }

  async send(command: Command) {
    const socket = this.socket
    if (!socket?.connected || !this.connected) return
    const payload = { id: crypto.randomUUID(), command }
    this.message = ''
    try {
      const result = await socket.timeout(3500).emitWithAck('command', payload)
      if (!result.ok) this.message = result.message
    } catch {
      this.message = 'Respons server tertunda. Periksa status meja.'
    }
    this.changed()
  }

  private reset() {
    clearTimeout(this.retry)
    this.session = undefined
    this.snapshot = undefined
    this.attempt = undefined
    this.socket?.disconnect()
    this.socket = undefined
    this.busy = false
    store()
  }

  async leave() {
    if (this.socket?.connected && this.session) {
      try { await this.socket.timeout(1500).emitWithAck('leave') } catch { /* the seat expires on the server */ }
    }
    this.reset()
  }

  dispose() {
    this.stopped = true
    clearTimeout(this.retry)
    this.socket?.disconnect()
    this.socket = undefined
  }
}
