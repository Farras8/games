import words from './word-bank.json'

export const categories = {
  animals: 'Hewan · Animals',
  food: 'Makanan · Food',
  countries: 'Negara · Countries',
  cities: 'Kota · Cities',
  sports: 'Olahraga · Sports',
  technology: 'Teknologi · Technology',
  movies: 'Film · Movies',
  music: 'Musik · Music',
}
export type Category = keyof typeof categories
export const categoryIds = Object.keys(categories) as Category[]
export const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
export const levels = {
  Easy: { minimum: 3, maximum: 6, lives: 8, hintAfter: 0 },
  Normal: { minimum: 3, maximum: 13, lives: 6, hintAfter: 0 },
  Hard: { minimum: 7, maximum: 13, lives: 5, hintAfter: 2 },
  Extreme: { minimum: 8, maximum: 13, lives: 4, hintAfter: Infinity },
}
export type Level = keyof typeof levels
export type Word = { answer: string, hint: string, category: Category }

export function eligible(selected: Category[], level: Level): Word[] {
  const { minimum, maximum } = levels[level]
  return selected.flatMap(category => words[category]
    .filter(({ answer }) => answer.length >= minimum && answer.length <= maximum)
    .map(entry => ({ ...entry, category })))
}

function shuffled<T>(items: readonly T[], random: () => number) {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const next = Math.floor(random() * (i + 1))
    const item = result[i]
    result[i] = result[next]
    result[next] = item
  }
  return result
}

export class WordQueue {
  private previous?: string
  private groups = new Map<Category, Word[]>()
  private cycle: Category[] = []

  constructor(readonly pool: Word[], private readonly random: () => number) {}

  take(count = 1, pair = false): Word[] {
    const selected: Word[] = []
    while (selected.length < count) {
      const options = (category: Category) => {
        const words = this.groups.get(category) ?? []
        return words.filter(word => !selected.includes(word) && (!pair || words.some(other =>
          other !== word && other.answer.length === word.answer.length)))
      }
      if (!this.cycle.some(category => options(category).length)) {
        this.cycle = shuffled([...this.groups.keys()].filter(category => options(category).length), this.random)
        if (!this.cycle.length) {
          this.groups.clear()
          for (const word of shuffled(this.pool, this.random)) {
            const group = this.groups.get(word.category) ?? []
            group.push(word)
            this.groups.set(word.category, group)
          }
          this.cycle = shuffled([...this.groups.keys()].filter(category => options(category).length), this.random)
          if (!this.cycle.length) throw new Error('Filter kata tidak memiliki pasangan yang sesuai.')
        }
      }
      const index = this.cycle.findIndex(category => options(category).length)
      const [category] = this.cycle.splice(index, 1)
      const candidates = options(category)
      const first = candidates.find(word => word.answer !== this.previous) ?? candidates[0]
      const consumed = pair ? [first, candidates.find(word => word !== first && word.answer.length === first.answer.length)!] : [first]
      const group = this.groups.get(category)!
      for (const word of consumed) {
        group.splice(group.indexOf(word), 1)
        selected.push(word)
        this.previous = word.answer
      }
    }
    return selected
  }

  putBack(words: Word[], played: Word) {
    this.previous = played.answer
    for (const word of words) {
      const group = this.groups.get(word.category) ?? []
      if (!group.includes(word)) group.push(word)
      this.groups.set(word.category, group)
    }
  }
}
