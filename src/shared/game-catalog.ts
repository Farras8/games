export const DAPUR = 'dapur-kapal-oleng'
export const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const ROOM_CODE = /^[A-HJ-NP-Z2-9]{6}$/

export const releasedGames = [DAPUR] as const
export type GameId = typeof releasedGames[number]
