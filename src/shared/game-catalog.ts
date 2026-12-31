export const DAPUR = 'dapur-kapal-oleng'
export const SMASH = 'smash-rush'
export const COLOR_CLASH = 'color-clash'
export const UNO_TITLE = 'UNO'
export const UNO_SLUG = 'uno'
export const BRAIN_BRAWL = 'brain-brawl'
export const HANGMAN = 'hangman'
export const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const ROOM_CODE = /^[A-HJ-NP-Z2-9]{6}$/

export const duelGames = [DAPUR, SMASH] as const
export const releasedGames = [...duelGames, COLOR_CLASH, BRAIN_BRAWL, HANGMAN] as const
export type GameId = typeof releasedGames[number]
export type DuelGame = typeof duelGames[number]
export const isDuelGame = (id: GameId): id is DuelGame => duelGames.some(game => game === id)
