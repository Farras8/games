import type { GameId } from '../../shared/game-catalog'
import { categories, check, createChallenge, formats, games, levels, modes, pipeAnswer, shuffle, validAnswer,
  type Answer, type Challenge, type Difficulty, type Format, type Game, type Level, type Mode, type Puzzle, type Random } from './puzzles'

export type Seat = 1 | 2 | 3 | 4
export const seats: Seat[] = [1, 2, 3, 4]
export const items = ['Sabotage', 'Shield', 'Double Points', 'Freeze Time'] as const
export type Item = typeof items[number]
export type Event = 'Tanpa penalti' | 'Waktu ekstra' | 'Serbu petunjuk'
export type Phase = 'lobby' | 'countdown' | 'items' | 'brief' | 'handoff' | 'watch' | 'answer' | 'review' | 'result'
export type Settings = {
  mode: Mode
  format: Format
  category: number
  length: number
  difficulty: Difficulty | 'adaptive'
  types: Game[0][]
  ordered: boolean
  final: boolean
  timer: boolean
  replacement: boolean
  challenge: boolean
}
export const defaults: Settings = { mode: 'Classic', format: 'Quick Battle', category: 0, length: 7,
  difficulty: 'adaptive', types: [], ordered: false, final: true, timer: true, replacement: true, challenge: false }
export type Player = {
  seat: Seat, name: string, bot: boolean, level: Level, away?: number, substitute?: boolean,
  ready: boolean, consent: boolean, eliminated?: number, withdrawn?: boolean,
  score: number, stageScore: number, streak: number, bestStreak: number, fastest: number,
  statistics: { right: number, total: number }[], durations: number[], lives: number, halfway?: number,
  emote?: { index: number, until: number },
}
export type RoundScore = { base: number, penalty: number, speed: number, streak: number, multiplier: number, total: number }
type Progress = {
  cursor: number, correct: number, wrong: number, finished: number | null, opened: number, deadline: number,
  latency: number, item?: Item, target?: Seat, shielded?: boolean, disrupted?: boolean,
  blocked?: boolean,
  botFinish?: number,
  answers: Answer[], found: number[], recent?: number[], flipUntil?: number,
}
export type Review = { seat: Seat, right: number, wrong: number, total: number, score: RoundScore, duration?: number,
  details?: { prompt: string, explain: string, answer?: Answer, solution: Answer, options?: string[] }[] }
export type ReviewRound = { name: string, tie: boolean, number: number, scores: Review[], event?: Event }
type Round = {
  game: Game, challenges: Map<Seat, Challenge>, progress: Map<Seat, Progress>, offers: Map<Seat, Item[]>,
  focus: Seat[], order: Seat[], index: number, event?: Event, review?: ReviewRound, botsAt: number,
}
type Tie = { kind: 'win' | 'drop', candidates: Seat[], tries: number }
export type Command =
  | { kind: 'settings', settings: Settings }
  | { kind: 'capacity', count: number }
  | { kind: 'bot', seat: Seat, level: Level | null }
  | { kind: 'name', name: string }
  | { kind: 'ready' | 'fill' | 'start' | 'next' | 'rematch' | 'retry' | 'lobby' | 'take' | 'consent' | 'pause' | 'resume' }
  | { kind: 'answer', phase: number, slot: number, value: Answer }
  | { kind: 'item', phase: number, item: Item | null, target?: Seat }
  | { kind: 'emote', index: number }
  | { kind: 'switch', destination: GameId }
  | { kind: 'switch-reply', proposal: string, response: 'accept' | 'decline' | 'cancel' }
  | { kind: 'switch-loaded', proposal: string, success: boolean }

export function scoreRound(right: number, wrong: number, total: number, fastest: boolean, streak: number,
  multiplier = 1, bonusBase = 1, noPenalty = false): RoundScore {
  const base = Math.round(right * 100 / total) * bonusBase * multiplier
  const penalty = noPenalty ? 0 : Math.round(wrong * 25 / total)
  const speed = fastest ? 50 * multiplier : 0
  const bonus = (streak === 3 ? 50 : streak === 5 ? 100 : 0) * multiplier
  return { base, penalty, speed, streak: bonus, multiplier, total: base - penalty + speed + bonus }
}

export function cleanName(name: unknown) {
  return typeof name === 'string' ? name.replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, 22) : ''
}
function initial(seat: Seat, name: string, bot = false, level: Level = 'Normal'): Player {
  return { seat, name, bot, level, ready: bot, consent: false, score: 0, stageScore: 0, streak: 0, bestStreak: 0,
    fastest: 0, statistics: categories.map(() => ({ right: 0, total: 0 })), durations: [], lives: 3 }
}

function validSettings(value: unknown): value is Settings {
  if (!value || typeof value !== 'object') return false
  const s = value as Settings
  return modes.includes(s.mode) && formats.includes(s.format) && [0, 1, 2, 3, 4].includes(s.category) &&
    Number.isInteger(s.length) && s.length >= 3 && s.length <= 15 && [0, 1, 2, 'adaptive'].includes(s.difficulty) &&
    Array.isArray(s.types) && s.types.length <= games.length && s.types.every(id => games.some(game => game[0] === id)) &&
    [s.ordered, s.final, s.timer, s.replacement, s.challenge].every(value => typeof value === 'boolean')
}

export function schedule(settings: Settings, random: Random, capacity: number): Game[] {
  const { format, mode } = settings
  const picked = games.filter(game => settings.types.includes(game[0]))
  const pool = format === 'Category Battle' ? games.filter(game => game[2] === settings.category)
    : (format === 'Custom Battle' || mode === 'Practice' || mode === 'Survival') && picked.length ? picked : [...games]
  const count = mode === 'Royale' ? capacity === 4 ? 7 : capacity === 3 ? 5 : 3
    : mode === 'Practice' || mode === 'Survival' ? 1 : mode === 'Co-op' ? 7
      : format === 'Championship' ? 15 : format === 'Category Battle' ? 5 : format === 'Custom Battle' ? settings.length : 7
  const result: Game[] = []
  if (mode !== 'Practice' && mode !== 'Survival' && mode !== 'Royale' && format !== 'Category Battle' && format !== 'Custom Battle') {
    const minimum = format === 'Championship' && mode !== 'Co-op' ? 2 : 1
    for (let category = 0; category < 5; category++) result.push(...shuffle(pool.filter(game => game[2] === category), random).slice(0, minimum))
  }
  while (result.length < count) {
    const unused = pool.filter(game => !result.includes(game))
    const candidates = unused.length ? unused : pool
    if (format === 'Custom Battle' && settings.ordered && picked.length) {
      result.push(pool.find(game => game[0] === settings.types[result.length % settings.types.length]) ?? pool[0])
    } else result.push(shuffle(candidates, random)[0])
  }
  if (format === 'Custom Battle' && settings.ordered) return result.slice(0, count)
  const remaining = shuffle(result.slice(0, count), random)
  const qualifies = (game: Game) => ['M02', 'M06', 'L03', 'L04', 'L05', 'L06'].includes(game[0])
  let finale: Game | undefined
  if ((mode === 'Classic' || mode === 'Party') && settings.final && remaining.length > 1) {
    const candidate = remaining.findIndex(qualifies)
    if (candidate >= 0) finale = remaining.splice(candidate, 1)[0]
    else if (format !== 'Category Battle' && format !== 'Custom Battle') {
      const options = remaining.map((game, index) => ({ game, index })).filter(item => pool.some(g => g[2] === item.game[2] && qualifies(g)))
      if (options.length) {
        const chosen = shuffle(options, random)[0]
        remaining.splice(chosen.index, 1)
        finale = shuffle(pool.filter(game => game[2] === chosen.game[2] && qualifies(game)), random)[0]
      }
    }
  }
  const ordered: Game[] = []
  while (remaining.length) {
    const index = remaining.findIndex(game => game[2] !== ordered.at(-1)?.[2] && !(remaining.length === 2 && game[2] !== finale?.[2]))
    ordered.push(remaining.splice(Math.max(0, index), 1)[0])
  }
  if (finale) ordered.push(finale)
  return ordered
}

export type Snapshot = ReturnType<Table['view']>
const invalid = 'Pilihan ini tidak tersedia sekarang.'
const avatarNames = ['Kiko', 'Luma', 'Miko', 'Rumi']
const hints = [
  'Kerjakan bagian dalam kurung lebih dulu, lalu kali dan bagi sebelum tambah atau kurang.',
  'Periksa hubungan antarbagian. Cari perubahan kecil yang berulang.',
  'Kelompokkan posisi atau simbol menjadi beberapa bagian.',
  'Fokus pada perintah saat ini sebelum menentukan pilihan.',
  'Perhatikan kategori petunjuk dan jumlah huruf yang tersedia.',
]
export const emotes = ['❤️', '😂', '😭', '😤', '😜']
const difference = (a: number | undefined, b: number) => a === undefined || b >= a

export class Table {
  readonly players = new Map<Seat, Player>()
  capacity = 2
  host: Seat = 1
  settings: Settings = { ...defaults }
  phase: Phase = 'lobby'
  phaseId = 0
  deadline: number | null = null
  pausedAt: number | null = null
  private restartAt: number | null = null
  notice = ''
  difficulty: Difficulty = 1
  private plan: Game[] = []
  private index = -1
  private round?: Round
  private tie?: Tie
  private winners: Seat[] = []
  private marks: number[] = []
  private stages: number[] = []
  private stage = 0
  private used = new Map<Game[0], Set<string>>()
  private coop = 0
  private newDrop = false
  private votes = new Set<Seat>()
  private pauseVotes = new Set<Seat>()
  private history: ReviewRound[] = []
  private recent: { title: string, score: number, mode: Mode }[] = []
  private emoteAt = new Map<Seat, number>()

  constructor(readonly play: 'online' | 'local' | 'solo', private readonly random = Math.random, readonly tutorial = false) {}
  get active() { return [...this.players.values()].filter(p => !p.withdrawn && p.eliminated === undefined) }
  get people() { return [...this.players.values()].filter(p => !p.bot && !p.withdrawn) }
  get focus() { return this.round?.order[this.round.index] }

  add(seat: Seat, name: string, bot = false, level: Level = 'Normal') {
    this.players.set(seat, initial(seat, cleanName(name) || 'Pemain ' + seat, bot, level))
    this.resetReady()
  }
  private resetReady() { for (const player of this.people) player.ready = false }
  private setPhase(phase: Phase, end: number | null) {
    this.phase = phase
    this.deadline = end
    this.phaseId += 1
    this.votes.clear()
    this.pauseVotes.clear()
  }
  pause(now: number) { if (this.pausedAt === null) this.pausedAt = now }
  resume(now: number) {
    if (this.pausedAt === null) return
    const delta = now - this.pausedAt
    if (this.deadline !== null) this.deadline += delta
    if (this.round) {
      this.round.botsAt += delta
      for (const progress of this.round.progress.values()) {
        if (progress.opened) progress.opened += delta
        if (progress.deadline) progress.deadline += delta
        if (progress.finished !== null) progress.finished += delta
        if (progress.flipUntil) progress.flipUntil += delta
        if (progress.botFinish) progress.botFinish += delta
      }
    }
    this.pausedAt = null
    this.restartAt = null
  }

  disconnect(seat: Seat, now: number) {
    const player = this.players.get(seat)
    if (!player) return
    player.away = now
    player.ready = false
    this.votes.delete(seat)
    this.pauseVotes.delete(seat)
    this.restartAt = null
    if (this.phase === 'countdown') {
      this.setPhase('lobby', null)
      this.notice = 'Hitung mundur dibatalkan karena koneksi putus.'
    }
    if (!this.people.some(p => p.away === undefined)) this.pause(now)
  }
  restore(seat: Seat, now: number) {
    const player = this.players.get(seat)
    if (!player) return
    player.away = undefined
    if (['lobby', 'result', 'review'].includes(this.phase)) player.substitute = false
    this.resume(now)
  }
  remove(seat: Seat, now: number, intentional: boolean) {
    const player = this.players.get(seat)
    if (!player) return
    if (this.phase === 'lobby' || this.phase === 'countdown') {
      this.players.delete(seat)
      this.setPhase('lobby', null)
      this.resetReady()
    } else if (!intentional && this.settings.replacement && this.settings.mode !== 'Co-op' && this.settings.format !== 'Couple Battle') {
      player.substitute = true
    } else {
      player.withdrawn = true
      if (this.settings.mode === 'Royale' && player.eliminated === undefined) this.newDrop = true
      const progress = this.round?.progress.get(seat)
      if (progress && progress.finished === null) progress.finished = now
      if (this.settings.mode === 'Co-op' || this.settings.format === 'Couple Battle' || this.active.length < 2 || !this.people.length) {
        if (this.phase !== 'result') {
          this.notice = 'Pertandingan berakhir karena pemain keluar.'
          this.finish([], now)
        }
      }
    }
    if (seat === this.host) this.host = this.people.find(p => p.away === undefined && p.seat !== seat)?.seat ?? this.host
  }

  command(seat: Seat, command: Command, now: number, latency = 0): string | undefined {
    const player = this.players.get(seat)
    if (!player || player.bot || player.away !== undefined || player.withdrawn || player.substitute && this.phase !== 'review') return invalid
    if (command.kind === 'answer') {
      if (command.phase !== this.phaseId || !validAnswer(command.value) || this.pausedAt !== null || !this.answer(seat, command.slot, command.value, now, latency)) return invalid
      this.tick(now)
      return
    }
    if (command.kind === 'item') {
      if (command.phase !== this.phaseId || !this.selectItem(seat, command.item, command.target)) return invalid
      this.tick(now)
      return
    }
    if (command.kind === 'emote') {
      if (!emotes[command.index] || this.phase === 'watch' || this.round?.game[0] === 'R01' && this.phase === 'answer') return invalid
      if (!difference((this.emoteAt.get(seat) ?? -2000) + 2000, now)) return 'Tunggu sebelum mengirim emote lagi.'
      this.emoteAt.set(seat, now)
      player.emote = { index: command.index, until: now + 1500 }
      return
    }
    if (command.kind === 'take' && this.phase === 'handoff' && seat === this.focus) {
      this.openForPlayers(now)
      return
    }
    if (command.kind === 'retry' && this.settings.mode === 'Practice' && (this.phase === 'result' || this.phase === 'review') && this.round) {
      this.round.progress.set(seat, { cursor: 0, correct: 0, wrong: 0, finished: null, opened: 0, deadline: 0, latency: 0, answers: [], found: [] })
      this.players.set(seat, initial(seat, player.name))
      this.history = []
      this.openForPlayers(now)
      return
    }
    if (command.kind === 'next' && this.phase === 'review' || command.kind === 'rematch' && this.phase === 'result') {
      if (this.pausedAt !== null) return 'Lanjutkan dari jeda terlebih dahulu.'
      this.votes.add(seat)
      const connected = this.people.filter(p => p.away === undefined)
      if (this.play !== 'online' || connected.every(p => this.votes.has(p.seat))) {
        if (command.kind === 'next') this.next(now)
        else if (this.people.length && this.activeMembers().length === this.capacity) this.start(now)
        else this.toLobby()
      }
      return
    }
    if (command.kind === 'pause' || command.kind === 'resume') {
      if (this.play === 'online' && this.phase !== 'review') return 'Jeda tersedia saat rekap ronde.'
      if (command.kind === 'resume' && this.pausedAt === null || command.kind === 'pause' && this.pausedAt !== null) return invalid
      if (this.restartAt !== null) return 'Hitung mundur sedang berjalan.'
      this.pauseVotes.add(seat)
      if (this.play !== 'online' || this.people.filter(p => p.away === undefined).every(p => this.pauseVotes.has(p.seat))) {
        if (command.kind === 'pause') { this.pause(now); this.votes.clear() }
        else if (this.play === 'online') this.restartAt = now + 3000
        else this.resume(now)
        this.pauseVotes.clear()
      }
      return
    }
    if (command.kind === 'lobby' && this.phase === 'result' && (seat === this.host || this.play !== 'online')) {
      this.toLobby()
      return
    }
    if (this.phase !== 'lobby') return invalid
    if (command.kind === 'ready') { player.ready = !player.ready; return }
    if (command.kind === 'name') { player.name = cleanName(command.name) || player.name; return }
    if (command.kind === 'consent') { player.consent = !player.consent; return }
    if (seat !== this.host) return 'Hanya host yang dapat mengatur meja.'
    if (command.kind === 'capacity' && [1, 2, 3, 4].includes(command.count) && (this.play !== 'online' || command.count >= 2)) {
      if (this.people.some(p => p.seat > command.count)) return 'Kursi yang masih ditempati harus tetap terbuka.'
      for (const s of seats) if (s > command.count) this.players.delete(s)
      this.capacity = command.count
    } else if (command.kind === 'fill') {
      for (const s of seats.slice(0, this.capacity)) if (!this.players.has(s)) this.add(s, avatarNames[s - 1], true)
    } else if (command.kind === 'bot' && seats.includes(command.seat) && command.seat <= this.capacity && this.players.get(command.seat)?.bot !== false) {
      if (command.level === null) this.players.delete(command.seat)
      else if (levels.includes(command.level)) this.add(command.seat, avatarNames[command.seat - 1], true, command.level)
      else return invalid
    } else if (command.kind === 'settings' && validSettings(command.settings)) {
      if (this.play === 'online' && ['Practice', 'Survival'].includes(command.settings.mode)) return invalid
      const { mode, format, category, length, difficulty, types, ordered, final, timer, replacement, challenge } = command.settings
      this.settings = { mode, format, category, length, difficulty, types: [...new Set(types)], ordered, final, timer, replacement, challenge }
      for (const p of this.people) p.consent = false
    } else if (command.kind === 'start') {
      if (this.activeMembers().length !== this.capacity || this.play === 'online' && this.people.some(p => !p.ready || p.away !== undefined)) {
        return 'Isi kursi kosong dan tunggu semua pemain siap.'
      }
      if ((this.settings.mode === 'Co-op' || this.settings.format === 'Couple Battle') && (this.people.length !== 2 || this.capacity !== 2)) {
        return 'Mode ini memerlukan tepat dua pemain manusia.'
      }
      this.start(now)
      return
    } else return invalid
    this.resetReady()
  }

  private activeMembers() { return [...this.players.values()].filter(player => !player.withdrawn) }
  private toLobby() {
    this.notice = ''
    this.round = undefined
    for (const player of this.players.values()) if (player.withdrawn) this.players.delete(player.seat)
    this.resetReady()
    this.setPhase('lobby', null)
  }
  private start(now: number) {
    this.notice = ''
    this.index = -1
    this.stages = this.capacity === 4 ? [3, 5, 7] : this.capacity === 3 ? [3, 5] : [3]
    this.stage = 0
    this.tie = undefined
    this.winners = []
    this.round = undefined
    this.history = []
    this.marks = []
    this.coop = 0
    this.used.clear()
    this.newDrop = false
    this.resume(now)
    for (const p of this.activeMembers()) Object.assign(p, {
      ...initial(p.seat, p.name, p.bot, p.level), ready: p.ready, away: p.away, substitute: p.substitute, consent: p.consent,
      eliminated: undefined, emote: undefined,
    })
    for (const p of this.players.values()) if (p.withdrawn) this.players.delete(p.seat)
    this.difficulty = this.settings.difficulty === 'adaptive' ? 1 : this.settings.difficulty
    this.plan = schedule(this.settings, this.random, this.capacity)
    this.setPhase('countdown', now + 3000)
  }

  private challenge(game: Game, fast = false) {
    const available = this.used.get(game[0]) ?? new Set<string>()
    this.used.set(game[0], available)
    let challenge = createChallenge(game, this.difficulty, this.random)
    for (let i = 0; i < 80; i++) {
      const key = JSON.stringify(challenge.tasks.map(task => [task.puzzle, task.solution]))
      if (!available.has(key)) { available.add(key); break }
      challenge = createChallenge(game, this.difficulty, this.random)
    }
    return fast ? { ...challenge, tasks: challenge.tasks.slice(0, 1), total: 1, watch: 0 } : challenge
  }

  private newRound(now: number) {
    for (const player of this.people) if (player.away === undefined) player.substitute = false
    const contenders = this.active.filter(p => !this.tie || this.tie.candidates.includes(p.seat))
    const game = this.tie ? games[0] : this.plan[this.index]
    const base = this.challenge(game, Boolean(this.tie) || this.tutorial)
    const challenges = new Map(contenders.map((p, i) => [p.seat, this.play === 'local' && i ? this.challenge(game, Boolean(this.tie)) : base]))
    const progress = new Map(contenders.map(p => [p.seat, { cursor: 0, correct: 0, wrong: 0, finished: null, opened: 0,
      deadline: 0, latency: 0, answers: [], found: [] } as Progress]))
    const humans = contenders.filter(p => !p.bot).map(p => p.seat)
    const rotation = Math.max(0, this.index) % (humans.length || 1)
    const order = this.play === 'local' ? [...humans.slice(rotation), ...humans.slice(0, rotation)] : []
    const event: Event | undefined = this.settings.mode === 'Party' && (this.index + 1) % 3 === 0 && !this.finalRound()
      ? shuffle<Event>(['Tanpa penalti', ...(game[0] === 'R01' ? [] : ['Waktu ekstra'] as const), 'Serbu petunjuk'], this.random)[0] : undefined
    const offers = new Map<Seat, Item[]>()
    if (this.settings.mode === 'Party' && this.index > 0 && !this.tie) for (const player of contenders) {
      const available = items.filter(item => (item !== 'Double Points' || !this.finalRound()) &&
        (item !== 'Freeze Time' || game[0] !== 'R01') && (item !== 'Sabotage' || base.watch === 0 && event !== 'Serbu petunjuk'))
      offers.set(player.seat, ['Shield', ...shuffle(available.filter(item => item !== 'Shield'), this.random).slice(0, 2)])
    }
    this.round = { game, challenges, progress, offers, order, focus: contenders.map(p => p.seat), index: 0, botsAt: 0, event }
    if (offers.size) this.setPhase('items', this.play === 'local' ? null : now + 5000)
    else this.setPhase('brief', now + 4000)
  }

  private finalRound() { return this.settings.final && ['Classic', 'Party'].includes(this.settings.mode) && this.index === this.plan.length - 1 }
  private selectItem(seat: Seat, item: Item | null, target?: Seat) {
    const round = this.round
    const progress = round?.progress.get(seat)
    if (this.phase !== 'items' || !round || !progress || this.votes.has(seat) ||
      item && !round.offers.get(seat)?.includes(item) || this.play === 'local' && seat !== this.focus) return false
    if (item === 'Sabotage' && (!target || target === seat || !round.focus.includes(target))) return false
    if (item) { progress.item = item; progress.target = target }
    this.votes.add(seat)
    if (this.play === 'local') round.index += 1
    return true
  }
  private applyItems(now: number) {
    const round = this.round!
    for (const [seat, p] of round.progress) {
      const player = this.players.get(seat)!
      if ((player.bot || player.substitute) && !this.votes.has(seat)) {
        p.item = shuffle(round.offers.get(seat) ?? [], this.random)[0]
        p.target = round.focus.find(s => s !== seat)
      }
      p.shielded = p.item === 'Shield'
    }
    for (const p of round.progress.values()) if (p.item === 'Sabotage' && p.target) {
      const target = round.progress.get(p.target)
      if (target?.shielded) target.blocked = true
      else if (target) target.disrupted = true
    }
    round.index = 0
    this.setPhase('brief', now + 4000)
  }
  private actors() {
    const round = this.round!
    return this.play === 'local' && this.focus ? [this.focus] : round.focus
  }
  private openForPlayers(now: number) {
    const watch = this.round!.challenges.get(this.actors()[0])!.watch
    if (watch) this.setPhase('watch', now + watch)
    else this.openAnswer(now)
  }
  private openAnswer(now: number) {
    const round = this.round!
    for (const seat of this.actors()) {
      const p = round.progress.get(seat)!
      const puzzle = round.challenges.get(seat)!
      p.opened = now
      const seconds = this.tie ? 10 : puzzle.game[3] - puzzle.watch / 1000
      const extra = (round.event === 'Waktu ekstra' ? 5 : 0) + (p.item === 'Freeze Time' ? 5 : 0)
      p.deadline = this.settings.mode === 'Practice' && !this.settings.timer ? Infinity : now + (seconds + extra) * 1000
      const player = this.players.get(seat)!
      if (player.bot || player.substitute) p.botFinish = this.botTiming(player, puzzle, now)
    }
    round.botsAt = now + 420
    const end = Math.max(...this.actors().map(seat => round.progress.get(seat)!.deadline))
    this.setPhase('answer', Number.isFinite(end) ? end : null)
  }

  private answer(seat: Seat, slot: number, value: Answer, now: number, latency: number) {
    const round = this.round
    const p = round?.progress.get(seat)
    const challenge = round?.challenges.get(seat)
    if (!round || !p || !challenge || p.finished !== null || slot !== p.cursor || !this.actors().includes(seat)) return false
    if (this.phase === 'watch' && round.game[0] === 'R01' && value === 1) {
      p.wrong = 1
      p.finished = now
      return true
    }
    if (this.phase !== 'answer' || now < p.opened || now >= p.deadline) return false
    const task = challenge.tasks[p.cursor]
    if (!task) return false
    if (task.puzzle.kind === 'pairs' || task.puzzle.kind === 'search') {
      if (!this.boardStep(p, task.puzzle, task.solution as number[], value, now)) return false
      if (p.correct === challenge.total) p.finished = now
      return true
    }
    if (task.puzzle.kind === 'choice' && (typeof value !== 'number' || value >= task.puzzle.options!.length)) return false
    const right = check(task, value)
    p.answers.push(value)
    if (right) p.correct += 1
    else p.wrong += 1
    p.cursor += 1
    p.latency = Math.min(100, Math.max(0, latency))
    const player = this.players.get(seat)!
    if (!right && this.settings.mode === 'Survival') player.lives -= 1
    if (p.cursor >= challenge.tasks.length || player.lives <= 0) p.finished = now
    return true
  }

  private boardStep(p: Progress, puzzle: Puzzle, secret: number[], answer: Answer, now: number) {
    if (puzzle.kind === 'pairs') {
      if (typeof answer !== 'number' || answer >= secret.length || p.found.includes(answer) ||
        (p.flipUntil ?? 0) > now || p.recent?.includes(answer)) return false
      const prior = p.recent?.[0]
      if (prior === undefined) { p.recent = [answer]; return true }
      if (secret[prior] === secret[answer]) {
        p.found.push(prior, answer)
        p.correct += 1
        p.recent = undefined
      } else { p.recent = [prior, answer]; p.flipUntil = now + 700 }
      return true
    }
    if (!Array.isArray(answer) || answer.length !== 2 || !answer.every((cell): cell is number => typeof cell === 'number' && cell < puzzle.options!.length)) return false
    const [start, end] = [...answer].sort((a, b) => a - b)
    const line = Math.floor(start / puzzle.width!) === Math.floor(end / puzzle.width!) ? puzzle.options!.slice(start, end + 1).join('') : ''
    const index = puzzle.words!.indexOf(line)
    if (index >= 0 && !p.found.includes(index)) { p.found.push(index); p.correct += 1 }
    return true
  }

  private botTiming(player: Player, challenge: Challenge, start: number) {
    const level = levels.indexOf(player.level)
    const activeMs = (this.tie ? 10 : challenge.game[3] - challenge.watch / 1000) * 1000
    const reaction = challenge.game[0] === 'R01'
    const elapsed = reaction ? [600, 470, 350, 250][level] + this.random() * [600, 320, 250, 200][level]
      : 400 + activeMs * ([.60, .45, .30, .20][level] + this.random() * [.32, .32, .38, .38][level])
    return start + elapsed
  }

  private botRun(seat: Seat, now: number) {
    const round = this.round!
    const player = this.players.get(seat)!
    const p = round.progress.get(seat)!
    const c = round.challenges.get(seat)!
    if (p.finished !== null) return
    const level = levels.indexOf(player.level)
    const quality = [.52, .68, .82, .91][level] - (this.difficulty - 1) * .08
    const end = p.botFinish ??= this.botTiming(player, c, p.opened)
    if (now < end) return
    const correct = Array.from({ length: c.total }, () => this.random() < quality)
    const board = ['pairs', 'search'].includes(c.tasks[0].puzzle.kind)
    p.correct = correct.filter(Boolean).length
    p.wrong = board ? 0 : c.total - p.correct
    p.finished = Math.min(end, p.deadline)
    p.cursor = c.tasks.length
    if (!board) p.answers = c.tasks.map((task, i) => correct[i] ?
      task.puzzle.kind === 'pipes' ? pipeAnswer(task) : task.solution : 'Salah')
  }

  private timedOut(seat: Seat, now: number) {
    const round = this.round!
    const p = round.progress.get(seat)!
    if (this.settings.mode === 'Survival') {
      const c = round.challenges.get(seat)!
      this.players.get(seat)!.lives = Math.max(0, this.players.get(seat)!.lives -
        (c.game[0] === 'K03' || c.game[0] === 'I01' ? 1 : c.total - p.cursor))
    }
    p.finished = now
  }
  private advanceAnswer(now: number) {
    const round = this.round!
    if (this.play === 'local' && this.focus) {
      round.index += 1
      if (this.focus) { this.setPhase('handoff', null); return }
      for (const [seat, p] of round.progress) if (p.finished === null) {
        p.opened = now
        p.deadline = now + round.game[3] * 1000
        this.botRun(seat, p.deadline)
      }
    }
    this.grade(now)
  }

  private duration(progress: Progress) { return Math.max(0, (progress.finished ?? progress.opened) - progress.opened - progress.latency) }
  private grade(now: number) {
    const round = this.round!
    const perfect = [...round.progress].filter(([seat, p]) => p.correct === round.challenges.get(seat)!.total && p.opened &&
      p.finished !== null && p.finished < p.deadline - (p.item === 'Freeze Time' ? 5000 : 0))
    const fastest = Math.min(...perfect.map(([, p]) => this.duration(p)))
    const speed = new Set(perfect.filter(([, p]) => this.duration(p) <= fastest + 100).map(([seat]) => seat))
    const scores = [...round.progress].map(([seat, p]): Review => {
      const player = this.players.get(seat)!
      const challenge = round.challenges.get(seat)!
      const total = challenge.total
      const bonus = round.focus.length > 1 && speed.has(seat) && !this.tie
      const isPerfect = p.correct === total
      const current = isPerfect ? player.streak + 1 : 0
      const score = scoreRound(p.correct, p.wrong, total, bonus, current, this.finalRound() && !this.tie ? 2 : 1,
        p.item === 'Double Points' ? 2 : 1, round.event === 'Tanpa penalti')
      const duration = isPerfect && p.opened ? this.duration(p) : undefined
      if (!this.tie) {
        player.score += score.total
        player.stageScore += score.total
        player.streak = current === 5 ? 0 : current
        player.bestStreak = Math.max(player.bestStreak, current)
        if (!player.substitute) {
          player.statistics[round.game[2]].right += p.correct
          player.statistics[round.game[2]].total += total
          if (duration !== undefined) player.durations.push(duration)
          if (bonus) player.fastest += 1
        }
      } else score.total = 0
      return { seat, right: p.correct, wrong: p.wrong, total, score, duration, details: challenge.tasks.map((task, index) => ({
        prompt: task.puzzle.prompt, explain: task.explain, answer: p.answers[index], solution: task.solution, options: task.puzzle.options,
      })) }
    })
    if (!this.tie && this.settings.mode === 'Co-op' && scores.every(s => s.right / s.total >= .67 || Math.round(s.right * 100 / s.total) >= 67)) this.coop += 1
    round.review = { number: this.index + 1, name: round.game[1], tie: Boolean(this.tie), scores, event: round.event }
    this.history.push(round.review)
    if (this.history.length > 35) this.history.shift()
    if (!this.tie && this.index + 1 === Math.floor(this.plan.length / 2)) {
      const minimum = Math.min(...this.active.map(p => p.score))
      for (const p of this.active) p.halfway = p.score === minimum ? 1 : 0
    }
    this.setPhase('review', now + (this.settings.mode === 'Practice' ? 86_400_000 : 6000))
  }

  private finish(winners: Seat[], now: number) {
    this.winners = winners
    this.recent.unshift({ title: winners.map(s => this.players.get(s)?.name).join(' & ') || 'Sesi selesai',
      score: Math.max(0, ...winners.map(s => this.players.get(s)!.score)), mode: this.settings.mode })
    this.recent = this.recent.slice(0, 10)
    this.resume(now)
    this.setPhase('result', null)
  }
  private resolveTie(now: number) {
    const tie = this.tie!
    const scores = this.round!.review!.scores.filter(s => this.active.some(p => p.seat === s.seat))
    const solved = scores.filter(s => s.duration !== undefined)
    if (tie.kind === 'win' && solved.length) {
      const best = Math.min(...solved.map(s => s.duration!))
      tie.candidates = solved.filter(s => s.duration! <= best + 100).map(s => s.seat)
    } else if (tie.kind === 'drop' && solved.length) {
      const slowest = Math.max(...solved.map(s => s.duration!))
      tie.candidates = (solved.length < scores.length ? scores.filter(s => s.duration === undefined) :
        solved.filter(s => s.duration! >= slowest - 100)).map(s => s.seat)
    }
    if (++tie.tries < 3 && tie.candidates.length > 1) { this.newRound(now); return }
    const compare = (seat: Seat) => {
      const rounds = this.history.filter(r => !r.tie).slice(this.settings.mode === 'Royale' ? this.marks[this.stage - 1] ?? 0 : 0)
      const data = rounds.flatMap(r => r.scores.filter(s => s.seat === seat))
      const count = data.reduce((sum, s) => sum + s.total, 0)
      const time = data.flatMap(s => s.duration === undefined ? [] : [s.duration]).sort((a, b) => a - b)
      return { seat, accuracy: count ? data.reduce((sum, s) => sum + s.right, 0) / count : 0,
        duration: time.length ? time[Math.floor(time.length / 2)] : Infinity }
    }
    const order = tie.candidates.map(compare).sort((a, b) => (b.accuracy - a.accuracy || a.duration - b.duration) * (tie.kind === 'drop' ? -1 : 1))
    const decided = order.filter(s => s.accuracy === order[0]?.accuracy && s.duration === order[0]?.duration).map(s => s.seat)
    this.tie = undefined
    if (tie.kind === 'win') this.finish(decided, now)
    else { this.endStage(decided.length === 1 ? decided[0] : undefined); this.nextPlanned(now) }
  }
  private endStage(drop?: Seat) {
    if (drop !== undefined) this.players.get(drop)!.eliminated = this.stage + 1
    this.marks.push(this.index + 1)
    this.stage += 1
    for (const player of this.active) { player.stageScore = 0; player.streak = 0 }
    this.newDrop = false
  }
  private next(now: number) {
    if (this.tie) return this.resolveTie(now)
    if (this.settings.mode === 'Practice') return this.finish([], now)
    if (this.settings.mode === 'Survival') {
      if (this.active[0].lives <= 0) return this.finish([], now)
      if ((this.index + 1) % 5 === 0) this.difficulty = Math.min(2, this.difficulty + 1) as Difficulty
      this.plan.push(schedule(this.settings, this.random, 1)[0])
    }
    if (this.settings.mode === 'Royale' && this.index + 1 === this.stages[this.stage] && this.index + 1 < this.plan.length) {
      if (this.active.length > 2 && !this.newDrop) {
        const min = Math.min(...this.active.map(p => p.stageScore))
        const candidates = this.active.filter(p => p.stageScore === min).map(p => p.seat)
        if (candidates.length > 1) {
          this.tie = { kind: 'drop', candidates, tries: 0 }
          return this.newRound(now)
        }
        this.endStage(candidates[0])
      } else this.endStage()
    }
    if (this.index + 1 >= this.plan.length) {
      if (this.settings.mode === 'Co-op') return this.finish(this.coop >= 5 ? this.active.map(p => p.seat) : [], now)
      const points = (p: Player) => this.settings.mode === 'Royale' ? p.stageScore : p.score
      const max = Math.max(...this.active.map(points))
      const candidates = this.active.filter(p => points(p) === max).map(p => p.seat)
      if (candidates.length < 2) return this.finish(candidates, now)
      this.tie = { kind: 'win', candidates, tries: 0 }
      return this.newRound(now)
    }
    this.nextPlanned(now)
  }
  private nextPlanned(now: number) {
    if (this.settings.difficulty === 'adaptive' && this.settings.mode !== 'Survival' && (this.index + 1) % 2 === 0 && this.index >= 1) {
      const humanSeats = this.active.filter(p => !p.bot && !p.substitute).map(p => p.seat)
      const scores = this.history.filter(r => !r.tie).slice(-2).flatMap(r => r.scores.filter(s => humanSeats.includes(s.seat)))
      const count = scores.reduce((sum, s) => sum + s.total, 0)
      const accuracy = scores.reduce((sum, s) => sum + s.right, 0) / count
      if (count) this.difficulty = Math.max(0, Math.min(2, this.difficulty + (accuracy >= .85 ? 1 : accuracy < .4 ? -1 : 0))) as Difficulty
    }
    this.index += 1
    this.newRound(now)
  }

  tick(now: number) {
    const before = this.phaseId
    let update = false
    for (const p of this.players.values()) if (p.emote && now >= p.emote.until) { p.emote = undefined; update = true }
    if (this.pausedAt !== null) {
      if (this.restartAt === null || now < this.restartAt) return update
      this.resume(now)
      update = true
    }
    const due = this.deadline !== null && now >= this.deadline
    const round = this.round
    if (this.phase === 'countdown' && due) this.nextPlanned(now)
    if (!round) return before !== this.phaseId || update
    if (this.phase === 'items' && (due || this.play === 'local' && !this.focus ||
      this.play !== 'local' && this.people.filter(p => round.focus.includes(p.seat) && !p.substitute && p.away === undefined).every(p => this.votes.has(p.seat)))) {
      this.applyItems(now)
      return true
    }
    if (this.phase === 'brief' && due) {
      if (this.play === 'local' && this.focus) this.setPhase('handoff', null)
      else this.openForPlayers(now)
    } else if (this.phase === 'watch' && due) this.openAnswer(now)
    else if (this.phase === 'answer') {
      for (const seat of this.actors()) {
        const p = round.progress.get(seat)!
        const player = this.players.get(seat)!
        if (p.disrupted && now >= p.opened + 3000) { p.disrupted = false; update = true }
        if (p.flipUntil && now >= p.flipUntil) { p.flipUntil = undefined; p.recent = undefined; update = true }
        if (p.finished !== null) continue
        if ((player.bot || player.substitute && p.opened >= (player.away ?? Infinity) + 30_000) && now >= round.botsAt) {
          this.botRun(seat, now)
          if (p.finished !== null) update = true
        }
        if (p.finished === null && now >= p.deadline) { this.timedOut(seat, now); update = true }
      }
      if (this.actors().every(seat => round.progress.get(seat)!.finished !== null)) this.advanceAnswer(now)
    } else if (this.phase === 'review' && due) this.next(now)
    return before !== this.phaseId || update
  }

  view(seat: Seat | undefined, now: number) {
    const round = this.round
    const p = seat ? round?.progress.get(seat) : undefined
    const challenge = seat ? round?.challenges.get(seat) : undefined
    const task = challenge?.tasks[p?.cursor ?? 0]
    const show = task && p && p.finished === null && (this.phase === 'watch' || this.phase === 'answer') &&
      (this.play !== 'local' || seat === this.focus)
    let puzzle: Puzzle | undefined
    let memory: { index: number, symbol: number }[] | undefined
    if (show) {
      const { observe, highlight, ...publicTask } = task.puzzle
      const watching = this.phase === 'watch' && task.puzzle.kind !== 'reaction'
      puzzle = { ...publicTask, prompt: watching ? 'Ingat materi sebelum waktu pengamatan berakhir.' : publicTask.prompt,
        options: watching ? undefined : publicTask.options,
        observe: this.phase === 'watch' || Boolean(task.puzzle.tint) ? observe : undefined,
        highlight: this.phase === 'watch' ? highlight : undefined }
      if (puzzle.kind === 'pairs') memory = [...p.found, ...(p.recent ?? [])].map(index => ({ index, symbol: (task.solution as number[])[index] }))
    }
    const review = (row: ReviewRound) => ({ ...row, scores: row.scores.map(s => ({ ...s, details: this.play !== 'online' || s.seat === seat ? s.details : undefined })) })
    return {
      time: now, deadline: this.restartAt ?? (this.phase === 'answer' && p ? Number.isFinite(p.deadline) ? p.deadline : null : this.deadline),
      phase: this.phase, phaseId: this.phaseId, pausedAt: this.pausedAt, restartAt: this.restartAt, play: this.play, settings: this.settings,
      tutorial: this.tutorial,
      host: this.host, seat, capacity: this.capacity, connected: this.people.filter(p => p.away === undefined).length,
      players: [...this.players.values()].map(({ durations, ...player }) => ({ ...player,
        median: durations.length ? [...durations].sort((a, b) => a - b)[Math.floor(durations.length / 2)] : undefined,
        done: round?.progress.get(player.seat)?.finished != null })),
      round: this.index + 1, length: this.plan.length, game: round?.game, focus: this.focus, stage: this.stage + 1, difficulty: this.difficulty,
      cursor: p?.cursor ?? 0, taskCount: challenge?.total ?? 0, found: p?.found ?? [], memory, puzzle,
      done: p?.finished != null, tie: this.tie?.kind, final: this.finalRound(), event: round?.event,
      item: p?.item, blocked: p?.blocked, disrupted: Boolean(p?.disrupted),
      itemOffers: this.phase === 'items' && seat ? round?.offers.get(seat) ?? [] : [],
      helper: this.phase === 'answer' && p && !p.disrupted && round &&
        (round.event === 'Serbu petunjuk' || this.settings.mode === 'Practice') ? hints[round.game[2]] : undefined,
      note: this.notice, voted: seat ? this.votes.has(seat) : false, pauseVotes: this.pauseVotes.size,
      review: this.phase === 'review' && round?.review ? review(round.review) : undefined,
      history: this.phase === 'result' ? this.history.map(review) : [], recent: this.recent, winners: this.winners, coop: this.coop,
      social: this.phase === 'result' && (this.settings.challenge || this.settings.format === 'Couple Battle') &&
        this.active.length === this.people.length && this.people.every(p => p.consent) && this.winners.length === 1 &&
        ['Classic', 'Party'].includes(this.settings.mode) ? 'Pemain yang kalah memilih camilan atau mengirim emote lucu.' : undefined,
    }
  }
}
