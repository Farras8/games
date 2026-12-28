export const COLORS = ['coral', 'blue', 'mint', 'purple'] as const
export type Color = typeof COLORS[number]
export type Seat = 1 | 2 | 3 | 4
export const SEATS: readonly Seat[] = [1, 2, 3, 4]
export const LEVELS = ['Easy', 'Normal', 'Hard', 'Expert'] as const
export type Level = typeof LEVELS[number]
export type Kind = 'number' | 'reverse' | 'skip' | 'draw2' | 'prism' | 'storm'
export type Card = { id: number, kind: Kind, color?: Color, number?: number }
export const families: Record<Color, { label: string, symbol: string }> = {
  coral: { label: 'Koral', symbol: '☀' },
  blue: { label: 'Biru', symbol: '≈' },
  mint: { label: 'Mint', symbol: '✦' },
  purple: { label: 'Ungu', symbol: '☾' },
}
export const labels: Record<Kind, string> = {
  number: 'Angka', reverse: 'Putar', skip: 'Lewat', draw2: 'Tarik Dua', prism: 'Prisma', storm: 'Badai',
}
export const symbols: Record<Kind, string> = {
  number: '#', reverse: '↻', skip: '⊘', draw2: '+2', prism: '✧', storm: '+4',
}
export const EMOTES = ['❤️', '😂', '😭', '😤', '😜'] as const
export type Settings = {
  championship: boolean
  teams: boolean
  timer: 0 | 15 | 20 | 30
  stacking: boolean
  jumpIn: boolean
  swap: boolean
  replacement: boolean
}
export const defaults: Settings = {
  championship: false, teams: false, timer: 0, stacking: false, jumpIn: false, swap: false, replacement: true,
}
export function validSettings(value: unknown): value is Settings {
  if (!value || typeof value !== 'object') return false
  const rules = value as Settings
  return [0, 15, 20, 30].includes(rules.timer)
    && [rules.championship, rules.teams, rules.stacking, rules.jumpIn, rules.swap, rules.replacement].every(flag => typeof flag === 'boolean')
}
export const teamOf = (seat: Seat) => seat % 2 === 1 ? 1 : 2
export const valueOf = (card: Card) => card.number ?? (card.color ? 15 : 30)
export const nameOf = (card: Card) => [card.color && families[card.color].label, card.number ?? labels[card.kind]].filter(Boolean).join(' ')

export function deck(): Card[] {
  const cards: Card[] = []
  for (const color of COLORS) {
    for (let copy = 0; copy < 2; copy++) {
      for (let number = 1; number <= 9; number++) cards.push({ id: cards.length, kind: 'number', color, number })
      for (const kind of ['reverse', 'skip', 'draw2'] as const) cards.push({ id: cards.length, kind, color })
    }
  }
  for (let copy = 0; copy < 4; copy++) {
    cards.push({ id: cards.length, kind: 'prism' }, { id: cards.length + 1, kind: 'storm' })
  }
  return cards
}

export function shuffle<T>(items: T[], random: () => number) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[items[i], items[j]] = [items[j], items[i]]
  }
  return items
}
