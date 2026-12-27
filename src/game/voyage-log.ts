import { CAMPAIGN } from '../sim/voyage-campaign'

const key = 'dapur-voyage-book-v1'
type RecordEntry = { stars: number, score: number }
let session: Record<string, RecordEntry> = {}

export function voyageBook() {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, Partial<RecordEntry>> | null
    for (let level = 0; level < CAMPAIGN.length; level++) {
      const entry = stored?.[level]
      if (typeof entry?.stars === 'number' && Number.isInteger(entry.stars) && entry.stars >= 1 && entry.stars <= 3
        && typeof entry.score === 'number' && Number.isSafeInteger(entry.score) && entry.score >= 0) {
        const previous = session[level]
        session[level] = { stars: Math.max(entry.stars, previous?.stars ?? 0), score: Math.max(entry.score, previous?.score ?? 0) }
      }
    }
  } catch { /* Retain progress for this session. */ }
  return session
}

export function saveVoyageLevel(level: number, stars: number, score: number) {
  const book = voyageBook()
  const before = book[level]
  if (!stars || !CAMPAIGN[level]) return true
  session = { ...book, [level]: { stars: Math.max(stars, before?.stars ?? 0), score: Math.max(score, before?.score ?? 0) } }
  try {
    localStorage.setItem(key, JSON.stringify(session))
    return true
  } catch { return false }
}

export function unlockedLevel() {
  const book = voyageBook()
  const locked = CAMPAIGN.findIndex((_, index) => !book[index]?.stars)
  return locked < 0 ? CAMPAIGN.length - 1 : locked
}
