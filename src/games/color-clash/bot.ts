import { COLORS, type Color, type Level, type Seat } from './rules'
import type { Action, RoundView } from './sim'

export const botDelay: Record<Level, number> = { Easy: 1500, Normal: 1150, Hard: 900, Expert: 700 }

export function decide(view: RoundView, seat: Seat, level: Level, random: () => number, teams: boolean): Action | undefined {
  const active = view.turn === seat
  if (view.kind === 'last') {
    if (level === 'Easy' && random() < 0.4) return
    return { kind: active ? 'call' : 'catch' }
  }
  if (!active && view.kind !== 'jump') return
  if (view.kind === 'storm') {
    const seen = view.log.slice(-8).some(item => item.card?.kind === 'number' && item.card.color === view.trace)
    return { kind: random() < (seen && level !== 'Easy' ? 0.5 : 0.18) ? 'challenge' : 'accept' }
  }
  if (view.kind === 'swap') {
    const best = view.counts.filter(other => view.targets.includes(other.seat)).sort((a, b) => a.count - b.count)[0]
    return best && best.count < view.hand.length ? { kind: 'swap', target: best.seat } : { kind: 'pass' }
  }
  if (!view.choices.length) {
    if (view.kind === 'jump') return
    if (view.kind === 'stack') return { kind: 'accept' }
    return { kind: view.drawn === undefined ? 'draw' : 'keep' }
  }
  const counts = new Map<Color, number>(COLORS.map(color => [color, view.hand.filter(card => card.color === color).length]))
  const color = [...COLORS].sort((a, b) => counts.get(b)! - counts.get(a)!)[0]
  const next = view.counts.find(other => other.seat === view.next)
  const partner = teams && view.next % 2 === seat % 2
  const ranked = view.choices.map(choice => {
    const card = view.hand.find(item => item.id === choice.card)!
    let score = card.color ? counts.get(card.color)! : -1
    if (choice.trace) score -= 5
    if (level === 'Hard' || level === 'Expert') {
      if (card.kind === 'storm' && view.hand.some(item => item.kind === 'number' && item.color === view.color)) score -= 4
      if (next?.count === 1 && ['skip', 'draw2', 'storm', 'reverse'].includes(card.kind)) score += partner ? -8 : 8
    }
    if (level === 'Expert') {
      const recentColor = view.log.slice(-6).filter(item => item.seat === view.next && item.card?.color === card.color).length
      score += partner ? recentColor : -recentColor
      if (view.hand.length < 4 && !card.color) score -= 2
    }
    return { choice, score }
  }).sort((a, b) => b.score - a.score)
  const choice = ranked[level === 'Easy' ? Math.floor(random() * ranked.length) : 0].choice
  return { kind: 'play', ...choice, color, call: level !== 'Easy' || random() > 0.35 }
}
