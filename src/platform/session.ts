import { ROOM_CODE } from '../shared/game-catalog'
import type { Session } from '../shared/protocol'

export const SESSION_KEY = 'dapur-kapal-oleng-room'

export function storedSession(): Session | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null')
    if (saved && typeof saved.id === 'string' && typeof saved.token === 'string'
      && typeof saved.code === 'string' && ROOM_CODE.test(saved.code)
      && (saved.player === 1 || saved.player === 2)) return saved
  } catch { /* a room can be joined without storage */ }
  return null
}
