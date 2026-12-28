import { COLORS, deck, nameOf, shuffle, teamOf, valueOf, type Card, type Color, type Seat, type Settings } from './rules'

export type Action =
  | { kind: 'play', card: number, color?: Color, trace?: boolean, call?: boolean }
  | { kind: 'draw' | 'keep' | 'call' | 'catch' | 'accept' | 'challenge' | 'pass' }
  | { kind: 'swap', target: Seat }

type Played = { by: Seat, card: Card, risk: boolean, call: boolean }
type Decision =
  | { kind: 'turn', by: Seat, drawn?: number }
  | { kind: 'last', by: Seat, played: Played }
  | { kind: 'storm', by: Seat, played: Played }
  | { kind: 'stack', by: Seat, played: Played, debt: number, chain: number }
  | { kind: 'swap', by: Seat }
  | { kind: 'jump', by: Seat }

type Log = { text: string, seat?: Seat, card?: Card }
export type RoundResult = { winner: Seat | null, team?: number, points: number, counts: number[], values: number[] }
export type Choice = { card: number, trace: boolean }
export type RoundView = ReturnType<Round['view']>

export class Round {
  readonly hands = new Map<Seat, Card[]>()
  readonly traces = new Set<Seat>()
  readonly pile: Card[]
  readonly discard: Card[]
  readonly log: Log[] = []
  direction: 1 | -1 = 1
  color: Color
  trace?: Color
  decision: Decision
  step = 0
  deadline: number | null = null
  private frozen: number | null = null
  result?: RoundResult
  private passes = 0

  constructor(readonly seats: Seat[], readonly rules: Settings, dealer: Seat, now: number,
    private readonly random = Math.random, lesson = false) {
    this.pile = shuffle(deck(), random)
    const take = (predicate: (card: Card) => boolean) => this.pile.splice(this.pile.findIndex(predicate), 1)[0]
    if (lesson) {
      this.discard = [take(card => card.color === 'coral' && card.number === 4)]
      this.hands.set(seats[0], [
        take(card => card.color === 'blue' && card.number === 4),
        take(card => card.color === 'coral' && card.number === 8),
        take(card => card.kind === 'storm'),
      ])
      this.hands.set(seats[1], [
        take(card => card.color === 'blue' && card.number === 2),
        take(card => card.color === 'mint' && card.kind === 'draw2'),
        take(card => card.color === 'purple' && card.number === 1),
      ])
      this.pile.push(take(card => card.color === 'mint' && card.number === 2))
    } else {
      for (const seat of seats) this.hands.set(seat, this.pile.splice(-7))
      this.discard = [take(card => card.kind === 'number')]
      shuffle(this.pile, random)
    }
    this.color = this.top.color!
    for (const seat of seats) this.traces.add(seat)
    this.decision = { kind: 'turn', by: this.next(dealer) }
    this.open(this.decision, now)
  }

  get top() { return this.discard[this.discard.length - 1] }

  next(seat: Seat, steps = 1) {
    const size = this.seats.length
    return this.seats[(this.seats.indexOf(seat) + steps * this.direction + size * 2) % size]
  }

  freeze(now: number) {
    if (this.deadline !== null) this.frozen = Math.max(0, this.deadline - now)
    this.deadline = null
  }

  resume(now: number) {
    if (this.frozen !== null) this.deadline = now + this.frozen
    this.frozen = null
  }

  private open(decision: Decision, now: number) {
    this.decision = decision
    this.step += 1
    const duration = decision.kind === 'turn' ? this.rules.timer * 1000
      : decision.kind === 'last' ? 3000 : decision.kind === 'jump' ? 2000 : 8000
    this.deadline = duration ? now + duration : null
    this.frozen = null
  }

  private describe(text: string, seat?: Seat, card?: Card) {
    this.log.push({ text, seat, card })
    if (this.log.length > 30) this.log.shift()
  }

  private draw(seat: Seat, count: number) {
    const cards: Card[] = []
    for (let i = 0; i < count; i++) {
      if (!this.pile.length && this.discard.length > 1) {
        this.pile.push(...shuffle(this.discard.splice(0, this.discard.length - 1), this.random))
      }
      const card = this.pile.pop()
      if (!card) break
      cards.push(card)
    }
    this.hands.get(seat)!.push(...cards)
    this.describe('mengambil ' + cards.length + ' kartu', seat)
    return cards
  }

  private fits(card: Card) {
    return !card.color || card.color === this.color || (card.kind === this.top.kind &&
      (card.kind !== 'number' || card.number === this.top.number))
  }

  choices(seat: Seat): Choice[] {
    const decision = this.decision
    return (this.hands.get(seat) ?? []).flatMap((card): Choice[] => {
      if (this.result) return []
      if (decision.kind === 'jump') return seat !== decision.by && card.kind === 'number'
        && card.color === this.top.color && card.number === this.top.number ? [{ card: card.id, trace: false }] : []
      if (decision.by !== seat) return []
      if (decision.kind === 'stack') return card.kind === decision.played.card.kind ? [{ card: card.id, trace: false }] : []
      if (decision.kind !== 'turn' || (decision.drawn !== undefined && decision.drawn !== card.id)) return []
      if (this.fits(card)) return [{ card: card.id, trace: false }]
      return decision.drawn === undefined && this.traces.has(seat) && this.trace && card.kind === 'number' &&
        card.color === this.trace ? [{ card: card.id, trace: true }] : []
    })
  }

  swapTargets(seat: Seat) {
    return this.seats.filter(other => other !== seat && (!this.rules.teams || teamOf(other) !== teamOf(seat)))
  }

  private finish(winner: Seat | null) {
    const counts = this.seats.map(seat => this.hands.get(seat)!.length)
    const values = this.seats.map(seat => this.hands.get(seat)!.reduce((sum, card) => sum + valueOf(card), 0))
    const team = winner && this.rules.teams ? teamOf(winner) : undefined
    const points = winner ? values.reduce((sum, score, i) =>
      sum + ((team ? teamOf(this.seats[i]) !== team : this.seats[i] !== winner) ? score : 0), 0) : 0
    this.result = { winner, team, points, counts, values }
    this.deadline = null
    this.step += 1
  }

  private stalemate() {
    const candidates = this.rules.teams ? [1, 2] : this.seats
    const totals = candidates.map(candidate => this.seats.reduce((sum, seat) => {
      const belongs = this.rules.teams ? teamOf(seat) === candidate : seat === candidate
      return belongs ? sum + this.hands.get(seat)!.reduce((points, card) => points + valueOf(card), 0) : sum
    }, 0))
    const best = totals.indexOf(Math.min(...totals))
    this.finish(totals.filter(total => total === totals[best]).length === 1 ? candidates[best] as Seat : null)
  }

  private advance(by: Seat, now: number, steps = 1) {
    this.open({ kind: 'turn', by: this.next(by, steps) }, now)
  }

  private settle(played: Played, now: number, stack?: { debt: number, chain: number }, interruption = false, traced = false) {
    const { by, card } = played
    const empty = this.hands.get(by)!.length === 0
    const target = this.next(by)
    if ((card.kind === 'draw2' || card.kind === 'storm') && this.rules.stacking) {
      const debt = (stack?.debt ?? 0) + (card.kind === 'draw2' ? 2 : 4)
      const chain = (stack?.chain ?? 0) + 1
      if (chain < 4 && !empty) return this.open({ kind: 'stack', by: target, played, debt, chain }, now)
      this.draw(target, debt)
      return empty ? this.finish(by) : this.advance(target, now)
    }
    if (card.kind === 'storm') return this.open({ kind: 'storm', by: target, played }, now)
    if (card.kind === 'draw2') this.draw(target, 2)
    if (empty) return this.finish(by)
    if (card.kind === 'reverse') {
      this.direction = this.direction === 1 ? -1 : 1
      return this.advance(by, now, this.seats.length === 2 ? 2 : 1)
    }
    if (card.kind === 'draw2' || card.kind === 'skip') return this.advance(by, now, 2)
    if (card.number === 7 && this.rules.swap) return this.open({ kind: 'swap', by }, now)
    if (card.kind === 'number' && this.rules.jumpIn && !interruption && !traced) return this.open({ kind: 'jump', by }, now)
    this.advance(by, now)
  }

  private continuation?: { stack?: { debt: number, chain: number }, interruption: boolean, traced: boolean }

  private play(by: Seat, action: Extract<Action, { kind: 'play' }>, now: number) {
    const choice = this.choices(by).find(option => option.card === action.card && option.trace === Boolean(action.trace))
    if (!choice) return false
    const hand = this.hands.get(by)!
    const index = hand.findIndex(card => card.id === action.card)
    const card = hand[index]
    const color = card.color ?? action.color
    if (!color || !COLORS.includes(color)) return false
    const prior = this.color
    const risk = card.kind === 'storm' && hand.some(other => other.kind === 'number' && other.color === prior)
    hand.splice(index, 1)
    this.discard.push(card)
    this.passes = 0
    if (color !== prior) this.trace = prior
    this.color = color
    if (choice.trace) this.traces.delete(by)
    this.describe('memainkan ' + nameOf(card) + (choice.trace ? ' dengan Jejak' : ''), by, card)
    const played = { by, card, risk, call: Boolean(action.call) }
    const decision = this.decision
    const stack = decision.kind === 'stack' ? { debt: decision.debt, chain: decision.chain } : undefined
    const interruption = decision.kind === 'jump'
    if (hand.length === 1 && !played.call) {
      this.continuation = { stack, interruption, traced: choice.trace }
      this.open({ kind: 'last', by, played }, now)
    } else {
      if (hand.length === 1) this.describe('memanggil Terakhir!', by)
      this.settle(played, now, stack, interruption, choice.trace)
    }
    return true
  }

  private closeLast(by: Seat | null, now: number) {
    const decision = this.decision
    if (decision.kind !== 'last') return
    if (by === decision.by) this.describe('memanggil Terakhir!', by)
    else if (by) {
      this.describe('menangkap panggilan yang terlewat', by)
      this.draw(decision.by, 2)
    }
    const follow = this.continuation
    this.continuation = undefined
    this.settle(decision.played, now, follow?.stack, follow?.interruption, follow?.traced)
  }

  private closeStorm(challenge: boolean, now: number) {
    const decision = this.decision
    if (decision.kind !== 'storm') return
    const { played, by } = decision
    const success = challenge && played.risk
    this.describe(challenge ? (success ? 'berhasil menantang Badai' : 'gagal menantang Badai') : 'menerima Badai', by)
    this.draw(success ? played.by : by, challenge && !success ? 6 : 4)
    if (!this.hands.get(played.by)!.length) this.finish(played.by)
    else if (success) this.open({ kind: 'turn', by }, now)
    else this.advance(by, now)
  }

  private closeStack(now: number) {
    const decision = this.decision
    if (decision.kind !== 'stack') return
    this.draw(decision.by, decision.debt)
    this.advance(decision.by, now)
  }

  private takeTurn(seat: Seat, now: number, automatic: boolean) {
    const oldStep = this.step
    const card = this.draw(seat, 1)[0]
    if (card) this.passes = 0
    else if (this.choices(seat).length === 0 && ++this.passes === this.seats.length) {
      this.stalemate()
      return
    } else if (this.choices(seat).length > 0) this.passes = 0
    if (card && !automatic && this.fits(card)) {
      this.decision = { kind: 'turn', by: seat, drawn: card.id }
      this.step = oldStep + 1
    } else this.advance(seat, now)
  }

  act(seat: Seat, action: Action, now: number) {
    if (this.result || !this.hands.has(seat) || (this.deadline !== null && now >= this.deadline)) return false
    const decision = this.decision
    if (action.kind === 'play') return this.play(seat, action, now)
    if (decision.kind === 'last' && (action.kind === 'call' && decision.by === seat || action.kind === 'catch' && decision.by !== seat)) {
      this.closeLast(seat, now)
      return true
    }
    if (decision.by !== seat) return false
    if (decision.kind === 'storm' && (action.kind === 'accept' || action.kind === 'challenge')) this.closeStorm(action.kind === 'challenge', now)
    else if (decision.kind === 'stack' && action.kind === 'accept') this.closeStack(now)
    else if (decision.kind === 'swap' && action.kind === 'swap' && this.swapTargets(seat).includes(action.target)) {
      const hand = this.hands.get(seat)!
      this.hands.set(seat, this.hands.get(action.target)!)
      this.hands.set(action.target, hand)
      this.describe('menukar tangan dengan kursi ' + action.target, seat)
      this.advance(seat, now)
    } else if (decision.kind === 'swap' && action.kind === 'pass') this.advance(seat, now)
    else if (decision.kind === 'turn' && decision.drawn === undefined && action.kind === 'draw') this.takeTurn(seat, now, false)
    else if (decision.kind === 'turn' && decision.drawn !== undefined && action.kind === 'keep') this.advance(seat, now)
    else return false
    return true
  }

  tick(now: number) {
    if (this.result || this.deadline === null || now < this.deadline) return false
    const decision = this.decision
    if (decision.kind === 'last') this.closeLast(null, now)
    else if (decision.kind === 'storm') this.closeStorm(false, now)
    else if (decision.kind === 'stack') this.closeStack(now)
    else if (decision.kind === 'turn' && decision.drawn === undefined) this.takeTurn(decision.by, now, true)
    else this.advance(decision.by, now)
    return true
  }

  view(seat?: Seat) {
    const decision = this.decision
    return {
      step: this.step, deadline: this.deadline, kind: decision.kind, turn: decision.by, next: this.next(decision.by),
      direction: this.direction, color: this.color, trace: this.trace, top: this.top, pile: this.pile.length,
      counts: this.seats.map(by => ({ seat: by, count: this.hands.get(by)!.length, trace: this.traces.has(by) })),
      hand: seat ? [...(this.hands.get(seat) ?? [])] : [], choices: seat ? this.choices(seat) : [],
      drawn: decision.kind === 'turn' && decision.by === seat ? decision.drawn : undefined,
      targets: decision.kind === 'swap' && decision.by === seat ? this.swapTargets(seat) : [],
      debt: decision.kind === 'stack' ? decision.debt : undefined,
      log: [...this.log], result: this.result,
    }
  }
}
