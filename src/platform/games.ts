import type { Session } from '../shared/protocol'
import type { CardSession } from '../games/color-clash/protocol'
import type { GameId } from '../shared/game-catalog'
import { COLOR_CLASH, DAPUR, SMASH, releasedGames } from '../shared/game-catalog'

export type GameEntry = {
  code?: string
  resume?: Session
  replace?: Session
  join?: boolean
  carryRoom?: boolean
  cardResume?: CardSession
  changeGame?: (id: GameId, resume?: Session) => void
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
    slug: COLOR_CLASH,
    title: 'Color Clash',
    categories: 'Kartu · 2–4 pemain',
    description: 'Cocokkan warna atau angka, manfaatkan Jejak, dan habiskan kartu sebelum lawan.',
    modes: ['Solo', 'Main Lokal', 'Main Online'],
    coverClass: 'color-cover',
    prepare: () => import('../games/color-clash'),
    guide: () => import('../games/color-clash/guide'),
  },
}

export const games = releasedGames.map(id => registry[id])
export const findGame = (id: string | null) => games.find(game => game.id === id || game.slug === id)
