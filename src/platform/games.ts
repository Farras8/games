import type { Session } from '../shared/protocol'
import type { CardSession } from '../games/color-clash/protocol'
import type { GameId } from '../shared/game-catalog'
import { BRAIN_BRAWL, COLOR_CLASH, DAPUR, HANGMAN, SMASH, UNO_SLUG, UNO_TITLE, releasedGames } from '../shared/game-catalog'

export type GameEntry = {
  code?: string
  resume?: Session
  replace?: Session
  join?: boolean
  carryRoom?: boolean
  cardResume?: CardSession
  brainResume?: CardSession
  hangmanResume?: CardSession
  changeGame?: (id: GameId, resume?: Session, migrating?: CardSession) => void
}

export type GameView = {
  closeDialog: () => boolean
  exitNotice: () => string | undefined
  pauseForExit: () => void
  cancelExit: () => void
  leave: () => Promise<void>
  dispose: () => Promise<void>
}

type Game = {
  id: GameId
  slug: string
  title: string
  categories: string
  description: string
  modes: readonly string[]
  coverClass: string
  prepare: () => Promise<{
    mount: (host: HTMLElement, entry: GameEntry, home: () => void) => GameView
  }>
  guide: () => Promise<{
    showGuide: (host: HTMLElement) => HTMLDialogElement
  }>
}

const registry: Record<GameId, Game> = {
  [DAPUR]: {
    id: DAPUR,
    slug: 'dapur-ombak',
    title: 'Dapur Ombak',
    categories: 'Co-op · Versus',
    description: 'Masak bareng atau adu cepat di kapal oleng. Jaga pesanan tetap jalan saat ombak datang.',
    modes: ['Main Lokal', 'Main Online', 'Latihan'],
    coverClass: 'kitchen-cover',
    prepare: () => import('../games/dapur-kapal-oleng'),
    guide: () => import('../games/dapur-kapal-oleng/guide'),
  },
  [SMASH]: {
    id: SMASH,
    slug: SMASH,
    title: 'Smash Rush',
    categories: 'Sports · Versus',
    description: 'Adu refleks di lapangan. Pancing lawan maju, lalu kirim kok ke garis belakang.',
    modes: ['Main Lokal', 'Main Online', 'Latihan'],
    coverClass: 'smash-cover',
    prepare: () => import('../games/smash-rush'),
    guide: () => import('../games/smash-rush/guide'),
  },
  [COLOR_CLASH]: {
    id: COLOR_CLASH,
    slug: UNO_SLUG,
    title: UNO_TITLE,
    categories: 'Kartu · 2–4 pemain',
    description: 'Cocokkan warna atau angka, manfaatkan Jejak, dan habiskan kartu sebelum lawan.',
    modes: ['Solo', 'Main Lokal', 'Main Online'],
    coverClass: 'color-cover',
    prepare: () => import('../games/color-clash'),
    guide: () => import('../games/color-clash/guide'),
  },
  [BRAIN_BRAWL]: {
    id: BRAIN_BRAWL,
    slug: BRAIN_BRAWL,
    title: 'Brain Brawl',
    categories: 'Adu otak · 2–4 pemain',
    description: 'Adu cepat berhitung, ingat pola, dan pecahkan teka-teki dalam satu pertandingan.',
    modes: ['Solo', 'Main Lokal', 'Main Online', 'Latihan'],
    coverClass: 'brain-cover',
    prepare: () => import('../games/brain-brawl'),
    guide: () => import('../games/brain-brawl/guide'),
  },
  [HANGMAN]: {
    id: HANGMAN,
    slug: HANGMAN,
    title: 'Hangman',
    categories: 'Adu otak · 1–4 pemain',
    description: 'Tebak kata bahasa Inggris sebelum kesempatanmu habis. Pilih satu huruf lagi atau langsung jawab.',
    modes: ['Solo', 'Main Lokal', 'Main Online', 'Latihan'],
    coverClass: 'hangman-cover',
    prepare: () => import('../games/hangman'),
    guide: () => import('../games/hangman/guide'),
  },
}

export const games = releasedGames.map(id => registry[id])
export const findGame = (id: string | null) => games.find(game => game.id === id || game.slug === id)
