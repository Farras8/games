import { cleanName } from '../../platform/preferences'
import { alphabet, categories, categoryIds, eligible, levels, WordQueue, type Category, type Level, type Word } from './words'

export const modes = {
  classic: ['Classic', 'Pecahkan satu kata dengan kesempatan terbatas.'],
  versus: ['Versus', 'Rebut kemenangan ronde sebelum lawan.'],
  secret: ['Secret Word', 'Bergantian memilih kata rahasia untuk lawan.'],
  coop: ['Co-op', 'Pecahkan 10 kata bersama dan bergantian menebak.'],
  royale: ['Battle Royale', 'Selesaikan kata dan bertahan dari eliminasi.'],
  time: ['Time Attack', 'Kejar skor setinggi mungkin sebelum waktu habis.'],
  survival: ['Survival', 'Selesaikan sebanyak mungkin kata dengan 10 nyawa.'],
  chaos: ['Chaos', 'Duel dengan Shield, Reveal, dan Smoke.'],
} as const
export type Mode = keyof typeof modes
export type Play = 'solo' | 'local' | 'online'
export type Seat = 1 | 2 | 3 | 4
export const seats: Seat[] = [1, 2, 3, 4]
export const emotes = ['👍', '😂', '🤔', '❤️', '😅', '👀']
export const challenges = ['Tanpa tantangan', 'Pemenang memilih camilan berikutnya', 'Yang kalah pilih film malam ini', 'Main lagi dengan kategori pilihan lawan'] as const
export const powers = { shield: 2, reveal: 3, smoke: 3 } as const
export type Power = keyof typeof powers
export type Settings = {
  mode: Mode, level: Level, categories: Category[], rounds: 3 | 5 | 7, count: number,
  bot: Exclude<Level, 'Extreme'>, challenge: typeof challenges[number],
}
export type Phase = 'lobby' | 'choose' | 'handoff' | 'countdown' | 'play' | 'recap' | 'result'
export type Player = {
  seat: Seat, name: string, bot: boolean, ready: boolean, connected: boolean, withdrawn: boolean,
  eliminated: boolean, wins: number, score: number, solved: number, attempts: number, correct: number,
  emote: string, emotedAt: number,
}
type Board = {
  player: Seat, finisher?: Seat, word: Word, letters: string[], lives: number, maximum: number, hintUsed: boolean, revealed: string[],
  inputEpoch: number,
  status: 'playing' | 'solved' | 'failed', started: number, deadline: number, ended: number,
  score: number, combo: number, energy: number, shield: boolean, smokeUntil: number, powerAt: number, drafting: boolean,
}
export type Recap = { seat: Seat, answer: string, hint: string, status: Board['status'], score: number, elapsed: number }
export type Result = { winners: Seat[], reason: string, rounds: { winner?: Seat, entries: Recap[] }[] }
type PlayAction =
  | { kind: 'letter' | 'word', value: string }
  | { kind: 'hint' }
  | { kind: 'draft', value: boolean }
  | { kind: 'choose', index: number }
  | { kind: 'power', power: Power }
export type Action =
  | (PlayAction & { epoch: number })
  | { kind: 'settings', value: Settings }
  | { kind: 'bot' | 'kick-bot', seat: Seat }
  | { kind: 'ready' | 'rematch' | 'start' | 'lobby' | 'handoff' }
  | { kind: 'emote', index: number }

export function modeChoices(play: Play): Mode[] {
  if (play === 'solo') return ['classic', 'versus', 'royale', 'time', 'survival', 'chaos']
  if (play === 'local') return ['versus', 'secret', 'coop']
  return ['versus', 'secret', 'coop', 'royale', 'time', 'chaos']
}
export function capacity(mode: Mode, play: Play): [number, number] {
  if (mode === 'classic' || mode === 'survival' || mode === 'time' && play === 'solo') return [1, 1]
  if (mode === 'royale') return [3, 4]
  if (mode === 'coop' || mode === 'time') return [2, 4]
  return [2, 2]
}
export const defaults = (play: Play): Settings => ({
  mode: play === 'solo' ? 'classic' : 'versus', level: 'Normal', categories: [...categoryIds],
  rounds: 3, count: play === 'solo' ? 1 : 2, bot: 'Normal', challenge: challenges[0],
})
export function validSettings(value: Settings, play: Play) {
  if (!value || !modeChoices(play).includes(value.mode) || !Object.hasOwn(levels, value.level) ||
    ![3, 5, 7].includes(value.rounds) || !['Easy', 'Normal', 'Hard'].includes(value.bot) || !challenges.includes(value.challenge) ||
    !Array.isArray(value.categories) || !value.categories.length || value.categories.length > categoryIds.length ||
    !value.categories.every(category => Object.hasOwn(categories, category)) || new Set(value.categories).size !== value.categories.length) return false
  const [min, max] = capacity(value.mode, play)
  return Number.isInteger(value.count) && value.count >= min && value.count <= max
}
const visible = (board: Board, letter: string) => board.letters.includes(letter) || board.revealed.includes(letter)
const solved = (board: Board) => [...board.word.answer].every(letter => visible(board, letter))
const elapsed = (board: Board) => Math.max(0, board.ended - board.started)
const active = (player: Player) => !player.withdrawn && !player.eliminated

export class Match {
  settings: Settings
  phase: Phase = 'lobby'
  host: Seat = 1
  players = new Map<Seat, Player>()
  round = 0
  epoch = 0
  deadline = Infinity
  notice = ''
  pausedAt?: number
  result?: Result
  private queue?: WordQueue
  private signature = ''
  private boards = new Map<Seat, Board>()
  private lives = 10
  private survivalStreak = 0
  private history: Result['rounds'] = []
  private recap: Recap[] = []
  private roundWinner?: Seat
  private turn: Seat = 1
  private order: Seat[] = []
  private second?: Word
  private choices: Word[] = []
  private chooser: Seat = 1
  private chooseAfterHandoff = false
  private raceCloses = Infinity
  private timeCap = Infinity
  private timeEnds = new Map<Seat, number>()
  private timeHistory: Recap[] = []
  private botAt = new Map<Seat, number>()
  private sudden = false
  private forced?: Word
  private pendingRematch = new Set<Seat>()

  constructor(readonly play: Play, private readonly random = Math.random, readonly practice = false) {
    this.settings = defaults(play)
  }

  get humans() { return [...this.players.values()].filter(p => !p.bot && !p.withdrawn) }
  get working() { return this.phase !== 'lobby' && this.phase !== 'result' }
  get canStart() {
    return this.phase === 'lobby' && this.players.size === this.settings.count &&
      this.humans.every(p => this.play !== 'online' || p.ready && p.connected)
  }

  add(seat: Seat, name: unknown, bot = false) {
    this.players.set(seat, {
      seat, name: cleanName(name) || (bot ? 'Bot ' + seat : 'Pemain ' + seat), bot, ready: false, connected: true,
      withdrawn: false, eliminated: false, wins: 0, score: 0, solved: 0, attempts: 0, correct: 0, emote: '', emotedAt: -Infinity,
    })
    this.resetReady()
  }
  resetReady() { for (const p of this.humans) p.ready = false }
  configure(settings: Settings) {
    if (!validSettings(settings, this.play)) return 'Pilih aturan dan minimal satu kategori yang sah.'
    if (this.play === 'online' && this.humans.some(player => player.seat > settings.count)) return 'Masih ada pemain pada kursi yang ingin ditutup.'
    this.settings = { ...settings, categories: [...settings.categories] }
    for (const [seat, player] of this.players) {
      if (seat > settings.count || player.bot && (settings.mode === 'coop' || settings.mode === 'secret')) this.players.delete(seat)
    }
    this.resetReady()
  }
  setConnected(seat: Seat, value: boolean) {
    const player = this.players.get(seat)
    if (!player) return
    player.connected = value
    if (!value) {
      player.ready = false
      this.pendingRematch.delete(seat)
    }
  }
  ambient(now: number) {
    let changed = false
    for (const player of this.players.values()) if (player.emote && now >= player.emotedAt + 3000) {
      player.emote = ''
      changed = true
    }
    for (const board of this.boards.values()) if (board.smokeUntil > 0 && now >= board.smokeUntil) {
      board.smokeUntil = 0
      changed = true
    }
    return changed
  }
  remove(seat: Seat, now: number) {
    const player = this.players.get(seat)
    if (!player) return
    if (this.working) {
      player.withdrawn = true
      player.connected = false
      const board = this.boards.get(seat)
      if (board?.status === 'playing' && this.settings.mode !== 'coop') this.finishBoard(board, now, false)
      const remaining = [...this.players.values()].filter(active)
      if (this.settings.mode === 'coop') {
        if (this.humans.length < 2) this.finish([], 'Pemain Co-op tersisa kurang dari dua.')
        else if (this.turn === seat) this.advanceTurn(now)
      } else if (remaining.length <= 1) {
        this.finish(remaining.map(p => p.seat), 'Pemain lain meninggalkan pertandingan.')
      }
    } else {
      this.players.delete(seat)
      this.resetReady()
    }
    this.pendingRematch.delete(seat)
    if (this.host === seat) this.host = this.humans[0]?.seat ?? 1
  }

  start(now: number, tutorialWord?: Word) {
    const signature = JSON.stringify([this.settings.level, [...this.settings.categories].sort(), this.play === 'local' && this.settings.mode === 'versus'])
    if (signature !== this.signature || !this.queue) {
      this.queue = new WordQueue(eligible(this.settings.categories, this.settings.level), this.random)
      this.signature = signature
    }
    for (const player of this.players.values()) Object.assign(player, {
      wins: 0, score: 0, solved: 0, attempts: 0, correct: 0, eliminated: false, emote: '',
    })
    this.round = 0
    this.sudden = false
    this.lives = 10
    this.survivalStreak = 0
    this.result = undefined
    this.history = []
    this.timeHistory = []
    this.timeEnds.clear()
    this.timeCap = Infinity
    this.pendingRematch.clear()
    this.notice = ''
    this.pausedAt = undefined
    this.forced = tutorialWord
    this.next(now)
  }

  pause(now: number) { if (this.play !== 'online' && this.working) this.pausedAt ??= now }
  resume(now: number) {
    if (this.pausedAt === undefined) return
    const delta = now - this.pausedAt
    this.pausedAt = undefined
    this.deadline += delta
    this.raceCloses += delta
    this.timeCap += delta
    for (const board of this.boards.values()) if (board.status === 'playing') {
      board.started += delta
      board.deadline += delta
      board.smokeUntil += delta
    }
    for (const [seat, end] of this.timeEnds) this.timeEnds.set(seat, end + delta)
    for (const [seat, at] of this.botAt) this.botAt.set(seat, at + delta)
  }

  private phaseTo(phase: Phase, deadline = Infinity) {
    this.phase = phase
    this.deadline = deadline
    this.epoch++
  }

  private board(seat: Seat, word: Word, now: number): Board {
    const maximum = this.settings.mode === 'survival' ? 10 : levels[this.settings.level].lives
    return { player: seat, word, letters: [], lives: this.settings.mode === 'survival' ? this.lives : maximum, maximum,
      hintUsed: false, revealed: [], status: 'playing', started: now, deadline: Infinity, ended: now,
      score: 0, combo: 0, energy: 0, shield: false, smokeUntil: 0, powerAt: -Infinity, drafting: false, inputEpoch: this.epoch }
  }

  private next(now: number) {
    this.round++
    this.roundWinner = undefined
    this.recap = []
    this.raceCloses = Infinity
    this.boards.clear()
    this.botAt.clear()
    this.order = [...this.players.values()].filter(active).map(p => p.seat).sort()
    const mode = this.settings.mode
    if (mode === 'secret') {
      this.chooser = this.order[(this.round - 1) % 2]
      this.turn = this.order.find(seat => seat !== this.chooser)!
      this.choices = this.queue!.take(3)
      if (this.play === 'local') {
        this.chooseAfterHandoff = true
        this.phaseTo('handoff')
      } else this.phaseTo('choose', now + 30_000)
      return
    }
    if (mode === 'versus' && this.play === 'local') {
      if (this.round % 2 === 0) this.order.reverse()
      const [first, second] = this.queue!.take(2, true)
      this.turn = this.order[0]
      this.second = second
      this.boards.set(this.turn, this.board(this.turn, first, now))
      this.phaseTo('handoff')
      return
    }
    const word = this.forced ?? this.queue!.take()[0]
    this.forced = undefined
    if (mode === 'coop') {
      this.turn = this.order[(this.round - 1) % this.order.length]
      this.boards.set(this.turn, this.board(this.turn, word, now))
    } else for (const seat of this.order) this.boards.set(seat, this.board(seat, word, now))
    this.phaseTo('countdown', now + (this.practice ? 0 : 3000))
  }

  private begin(now: number) {
    const mode = this.settings.mode
    if (mode === 'time') this.timeCap = now + 150_000
    this.phaseTo('play', mode === 'coop' ? now + 15_000 : Infinity)
    for (const board of this.boards.values()) {
      board.started = now
      if (mode === 'time') {
        this.timeEnds.set(board.player, now + 90_000)
        board.deadline = now + 90_000
        board.inputEpoch = this.epoch
      } else if (!['classic', 'survival', 'coop'].includes(mode)) board.deadline = now + 60_000
      this.planBot(board.player, now)
    }
  }

  private choose(index: number, now: number) {
    const word = this.choices[index]
    this.queue!.putBack(this.choices.filter((_, i) => i !== index), word)
    this.choices = []
    this.boards.set(this.turn, this.board(this.turn, word, now))
    if (this.play === 'local') {
      this.chooseAfterHandoff = false
      this.phaseTo('handoff')
    } else this.phaseTo('countdown', now + 3000)
  }
  private advanceTurn(now: number) {
    const index = this.order.indexOf(this.turn)
    for (let offset = 1; offset <= this.order.length; offset++) {
      const seat = this.order[(index + offset) % this.order.length]
      if (!this.players.get(seat)?.withdrawn) { this.turn = seat; break }
    }
    this.phaseTo('play', now + 15_000)
  }

  private boardFor(seat: Seat) {
    return this.settings.mode === 'coop' ? this.boards.values().next().value : this.boards.get(seat)
  }
  private hintAvailable(board: Board) {
    const rules = levels[this.settings.level]
    return this.settings.level !== 'Easy' && !board.hintUsed && board.maximum - board.lives >= rules.hintAfter
  }
  private record(board: Board): Recap {
    return {
      seat: board.finisher ?? board.player, answer: board.word.answer, hint: board.word.hint,
      status: board.status, score: board.score, elapsed: elapsed(board),
    }
  }
  private finishBoard(board: Board, now: number, wasSolved: boolean, full = false, actor = board.player) {
    if (board.status !== 'playing') return
    board.ended = now
    board.drafting = false
    board.status = wasSolved ? 'solved' : 'failed'
    if (wasSolved) {
      board.finisher = actor
      board.score = 100 + 10 * board.lives + (board.hintUsed || board.revealed.length ? 0 : 20) + (full ? 25 : 0)
      const player = this.players.get(actor)!
      player.score += board.score
      player.solved++
      if (this.settings.mode === 'survival') {
        this.survivalStreak++
        if (this.survivalStreak % 3 === 0) this.lives = Math.min(10, this.lives + 1)
      }
      if (this.settings.mode === 'versus' || this.settings.mode === 'chaos') {
        if (this.play !== 'local') this.raceCloses = Math.min(this.raceCloses, now + 200)
      }
    }
    if (this.settings.mode === 'time') {
      this.timeHistory.push(this.record(board))
      const end = this.timeEnds.get(actor)!
      if (wasSolved) this.timeEnds.set(actor, Math.min(this.timeCap, end + 5000))
      if (!this.players.get(actor)?.withdrawn && now < this.timeEnds.get(actor)!) {
        this.epoch++
        const next = this.board(actor, this.timeWord(actor), now)
        next.deadline = this.timeEnds.get(actor)!
        this.boards.set(actor, next)
      }
    }
  }
  private timeWords: Word[] = []
  private timeIndices = new Map<Seat, number>()
  private timeWord(seat: Seat) {
    const index = (this.timeIndices.get(seat) ?? 0) + 1
    this.timeIndices.set(seat, index)
    this.timeWords[index] ??= this.queue!.take()[0]
    return this.timeWords[index]
  }
  private inputEpoch(seat: Seat) {
    return this.settings.mode === 'time' && this.phase === 'play' ? this.boardFor(seat)?.inputEpoch ?? this.epoch : this.epoch
  }

  private lose(board: Board, amount: number, now: number, actor: Seat) {
    const before = board.lives
    board.lives = Math.max(0, before - amount)
    if (this.settings.mode === 'survival') this.lives = board.lives
    if (this.settings.mode === 'time') {
      const end = this.timeEnds.get(actor)! - 2000 * (before - board.lives)
      this.timeEnds.set(actor, end)
      board.deadline = end
    }
    if (!board.lives || board.deadline <= now) this.finishBoard(board, now, false)
  }

  private guess(seat: Seat, board: Board, action: Extract<PlayAction, { kind: 'letter' | 'word' }>, now: number) {
    if (typeof action.value !== 'string') return 'Tebakan tidak valid.'
    const input = action.value.trim()
    const full = action.kind === 'word'
    if (!/^[A-Za-z]+$/.test(input) || input.length !== (full ? board.word.answer.length : 1)) return 'Gunakan huruf A–Z dengan panjang yang sesuai.'
    const value = input.toUpperCase()
    if (full && [...board.word.answer].some((letter, i) => visible(board, letter) && value[i] !== letter)) return 'Gunakan huruf yang sudah terbuka.'
    if (!full && (visible(board, value) || board.letters.includes(value))) return 'Huruf ini sudah dipilih.'
    const correct = full ? value === board.word.answer : board.word.answer.includes(value)
    const player = this.players.get(seat)!
    player.attempts++
    board.drafting = false
    if (!full) board.letters.push(value)
    if (correct) {
      player.correct++
      if (!full && this.settings.mode === 'chaos') {
        board.combo++
        board.energy = Math.min(5, board.energy + (board.combo === 3 ? 2 : 1))
        if (board.combo === 3) board.combo = 0
      }
      if (full || solved(board)) this.finishBoard(board, now, true, full, seat)
    } else {
      board.combo = 0
      if (board.shield && !full) board.shield = false
      else this.lose(board, full ? 2 : 1, now, seat)
    }
    if (this.settings.mode === 'coop' && board.status === 'playing') this.advanceTurn(now)
  }

  private power(seat: Seat, board: Board, power: Power, now: number) {
    if (this.settings.mode !== 'chaos' || !Object.hasOwn(powers, power) || board.energy < powers[power] || now < board.powerAt + 5000) return 'Kemampuan belum siap.'
    if (power === 'shield') {
      if (board.shield) return 'Shield sudah aktif.'
      board.shield = true
    } else if (power === 'reveal') {
      const hidden = [...new Set(board.word.answer)].filter(letter => !visible(board, letter))
      if (hidden.length <= 1) return 'Reveal membutuhkan dua huruf berbeda yang belum terbuka.'
      board.revealed.push(hidden[Math.floor(this.random() * hidden.length)])
    } else {
      const opponent = [...this.boards.values()].find(other => other.player !== seat)
      if (!opponent || opponent.status !== 'playing' || opponent.smokeUntil > now || opponent.deadline - now <= 5000 ||
        [...opponent.word.answer].filter(letter => visible(opponent, letter)).length < 2) return 'Smoke membutuhkan lawan dengan dua kotak terbuka dan lebih dari lima detik.'
      opponent.smokeUntil = now + 3000
    }
    board.energy -= powers[power]
    board.powerAt = now
  }

  act(seat: Seat, action: Action, now: number): string | undefined {
    const player = this.players.get(seat)
    if (!player || player.withdrawn || !action || typeof action.kind !== 'string') return 'Kursi atau aksi tidak tersedia.'
    if (action.kind === 'emote') {
      if (!Number.isInteger(action.index) || !emotes[action.index] || now - player.emotedAt < 2000) return 'Tunggu sebelum mengirim reaksi lagi.'
      player.emote = emotes[action.index]
      player.emotedAt = now
      return
    }
    if (this.phase === 'lobby') {
      if (action.kind === 'ready') { player.ready = !player.ready; return }
      if (seat !== this.host) return 'Pengaturan tersedia untuk host.'
      if (action.kind === 'settings') return this.configure(action.value)
      if (action.kind === 'start' && this.canStart) { this.start(now); return }
      if (action.kind === 'bot' && this.play === 'online' && this.settings.mode !== 'secret' && this.settings.mode !== 'coop' &&
        seats.slice(0, this.settings.count).includes(action.seat) && !this.players.has(action.seat)) {
        this.add(action.seat, '', true)
        return
      }
      if (action.kind === 'kick-bot' && this.players.get(action.seat)?.bot) {
        this.players.delete(action.seat)
        this.resetReady()
        return
      }
      return 'Lengkapi kursi dan tunggu seluruh pemain siap.'
    }
    if (this.phase === 'result') {
      if (action.kind === 'lobby' && seat === this.host) {
        for (const [id, member] of this.players) if (member.withdrawn) this.players.delete(id)
        this.phaseTo('lobby')
        this.pendingRematch.clear()
        this.resetReady()
        return
      }
      if (action.kind === 'rematch') {
        if (this.humans.some(member => !member.connected) || [...this.players.values()].some(member => member.withdrawn) ||
          this.players.size !== this.settings.count) return 'Atur ulang kursi sebelum bermain lagi.'
        this.pendingRematch.add(seat)
        if (this.play !== 'online' || this.humans.every(member => this.pendingRematch.has(member.seat))) this.start(now)
        return
      }
    }
    if (this.phase === 'handoff' && action.kind === 'handoff' && this.play === 'local') {
      this.phaseTo(this.chooseAfterHandoff ? 'choose' : 'countdown', now + (this.chooseAfterHandoff ? 30_000 : 3000))
      return
    }
    if (!('epoch' in action) || action.epoch !== this.inputEpoch(seat) || this.pausedAt !== undefined) return 'Tahap permainan sudah berubah.'
    if (this.phase === 'choose' && action.kind === 'choose' && seat === this.chooser && now < this.deadline && Number.isInteger(action.index) && this.choices[action.index]) {
      this.choose(action.index, now)
      return
    }
    if (this.phase !== 'play' || (this.settings.mode === 'coop' && seat !== this.turn)) return 'Tunggu giliranmu.'
    const board = this.boardFor(seat)
    if (!board || board.status !== 'playing' || now >= board.deadline || now >= this.deadline || now > this.raceCloses) return 'Waktu atau kesempatan sudah habis.'
    if (action.kind === 'letter' || action.kind === 'word') return this.guess(seat, board, action, now)
    if (action.kind === 'hint' && this.hintAvailable(board)) { board.hintUsed = true; return }
    if (action.kind === 'draft' && typeof action.value === 'boolean') { board.drafting = action.value; return }
    if (action.kind === 'power') return this.power(seat, board, action.power, now)
    return 'Aksi belum tersedia.'
  }

  private planBot(seat: Seat, now: number) {
    if (!this.players.get(seat)?.bot) return
    const delay = { Easy: 4000, Normal: 2000, Hard: 1000 }[this.settings.bot]
    this.botAt.set(seat, now + delay + this.random() * 2000)
  }
  private bot(board: Board, now: number) {
    const available = [...alphabet].filter(letter => !board.letters.includes(letter) && !board.revealed.includes(letter))
    if (!available.length) return
    const settings = this.settings
    const actor = board.player
    const level = settings.bot
    let letter = available[Math.floor(this.random() * available.length)]
    if (level !== 'Easy') {
      const pattern = [...board.word.answer].map(char => visible(board, char) ? char : '_')
      const wrong = board.letters.filter(char => !pattern.includes(char))
      const candidates = this.queue!.pool.filter(({ answer, category }) => category === board.word.category &&
        answer.length === pattern.length && !wrong.some(char => answer.includes(char)) &&
        pattern.every((char, index) => char === '_' ? !pattern.includes(answer[index]) : char === answer[index]))
      if (candidates.length === 1 && board.letters.length >= (level === 'Hard' ? 3 : 5)) {
        this.guess(actor, board, { kind: 'word', value: candidates[0].answer }, now)
        return
      }
      let best = -1
      for (const char of available) {
        const hits = candidates.filter(word => word.answer.includes(char)).length
        const score = level === 'Hard' ? hits * (candidates.length * 1.3 - hits) : hits
        if (score > best) { letter = char; best = score }
      }
    }
    this.guess(actor, board, { kind: 'letter', value: letter }, now)
  }

  private endRound(now: number) {
    const mode = this.settings.mode
    const boards = [...this.boards.values()]
    if (mode === 'versus' && this.play === 'local' && this.second) {
      this.turn = this.order[1]
      this.boards.set(this.turn, this.board(this.turn, this.second, now))
      this.second = undefined
      this.phaseTo('handoff')
      return
    }
    this.recap = boards.map(board => this.record(board))
    if (mode === 'versus' || mode === 'chaos') {
      const [first, second] = boards.filter(board => board.status === 'solved').sort((a, b) =>
        (this.play === 'local' ? elapsed(a) - elapsed(b) : a.ended - b.ended))
      if (first && !second) this.roundWinner = first.player
      if (first && second) {
        const gap = this.play === 'local' ? elapsed(second) - elapsed(first) : second.ended - first.ended
        if (gap > 200) this.roundWinner = first.player
        else if (first.lives !== second.lives) this.roundWinner = first.lives > second.lives ? first.player : second.player
      }
      if (this.roundWinner) this.players.get(this.roundWinner)!.wins++
    }
    if (mode === 'royale') {
      const participants = boards.filter(board => active(this.players.get(board.player)!))
      const successful = participants.filter(board => board.status === 'solved')
      const slowest = Math.max(...successful.map(elapsed))
      const bestProgress = Math.max(...participants.map(board => this.progress(board)))
      for (const board of participants) {
        const eliminate = !successful.length ? this.progress(board) < bestProgress
          : successful.length < participants.length ? board.status !== 'solved'
          : elapsed(board) === slowest && successful.filter(other => elapsed(other) === slowest).length === 1
        if (eliminate) this.players.get(board.player)!.eliminated = true
      }
    }
    this.history.push({ winner: this.roundWinner, entries: this.recap })
    this.phaseTo('recap', now + (this.practice ? 1800 : 5000))
  }

  private afterRecap(now: number) {
    const mode = this.settings.mode
    const players = [...this.players.values()].filter(active)
    const success = this.recap.some(entry => entry.status === 'solved')
    if (mode === 'classic') { this.finish(success ? [1] : [], success ? 'Kata berhasil dipecahkan.' : 'Kesempatan habis.'); return }
    if (mode === 'secret' && this.round >= 6) { this.finishRanked(players, p => p.score, 'Skor sebagai penebak menentukan hasil.'); return }
    if (mode === 'coop' && (!success || this.round === 10)) {
      this.finish(success ? players.map(p => p.seat) : [], success ? 'Tim menyelesaikan 10 kata.' : 'Kesempatan tim habis.')
      return
    }
    if (mode === 'survival' && this.lives === 0) { this.finish([], 'Nyawa sesi habis.'); return }
    if (mode === 'royale' && (players.length <= 1 || this.round >= 5)) {
      this.finishRanked(players, p => p.solved * 100_000 + p.score, 'Hasil ditentukan dari pemain yang bertahan.')
      return
    }
    if (mode === 'versus' || mode === 'chaos') {
      const best = Math.max(...players.map(p => p.wins))
      const leaders = players.filter(p => p.wins === best)
      if (best > this.settings.rounds / 2 || (this.round >= this.settings.rounds && (leaders.length === 1 || this.sudden))) {
        this.finish(leaders.map(p => p.seat), leaders.length === 1 ? 'Kemenangan ronde menentukan juara.' : 'Ronde penentu berakhir seri.')
        return
      }
      this.sudden = this.round >= this.settings.rounds
    }
    this.next(now)
  }
  private finishRanked(players: Player[], score: (player: Player) => number, reason: string) {
    const best = Math.max(...players.map(score))
    this.finish(players.filter(p => score(p) === best).map(p => p.seat), reason)
  }
  private finish(winners: Seat[], reason: string) {
    this.result = { winners, reason, rounds: this.settings.mode === 'time' ? [{ entries: this.timeHistory }] : this.history }
    this.phaseTo('result')
  }
  private progress(board: Board) { return [...board.word.answer].filter(letter => visible(board, letter)).length }

  tick(now: number): boolean {
    if (this.pausedAt !== undefined) return false
    if (this.phase === 'choose' && now >= this.deadline) { this.choose(0, now); return true }
    if (this.phase === 'countdown' && now >= this.deadline) {
      if (this.settings.mode === 'time') {
        this.timeWords = [[...this.boards.values()][0].word]
        this.timeIndices.clear()
      }
      this.begin(now)
      return true
    }
    if (this.phase === 'recap' && now >= this.deadline) { this.afterRecap(now); return true }
    if (this.phase !== 'play') return false
    if (this.settings.mode === 'coop' && now >= this.deadline) {
      this.lose(this.boardFor(this.turn)!, 1, now, this.turn)
      if (this.boardFor(this.turn)!.status === 'playing') this.advanceTurn(now)
      else this.endRound(now)
      return true
    }
    let changed = false
    for (const board of [...this.boards.values()]) {
      if (board.status !== 'playing') continue
      if (now >= board.deadline || now > this.raceCloses) {
        this.finishBoard(board, Math.min(now, board.deadline), false)
        changed = true
      } else if (now >= (this.botAt.get(board.player) ?? Infinity)) {
        this.bot(board, now)
        this.planBot(board.player, now)
        changed = true
      }
    }
    if ([...this.boards.values()].every(board => board.status !== 'playing')) {
      if (this.settings.mode === 'time') this.finishRanked([...this.players.values()].filter(active), p => p.score, 'Waktu Time Attack habis.')
      else this.endRound(now)
      return true
    }
    return changed
  }

  view(seat: Seat, now: number) {
    const current = this.play === 'local' && this.working ? this.phase === 'choose' ? this.chooser : this.turn : seat
    const board = this.phase === 'handoff' || this.phase === 'choose' ? undefined : this.boardFor(current)
    const playing = this.phase === 'play' && board?.status === 'playing' && this.pausedAt === undefined &&
      (this.settings.mode !== 'coop' || current === this.turn) && (this.play !== 'online' || this.players.get(current)?.connected === true)
    const time = this.pausedAt ?? now
    const deadline = this.phase === 'play' ? Math.min(this.deadline, board?.deadline ?? Infinity) : this.deadline
    const revealed = board ? [...board.word.answer].map(letter => visible(board, letter) ? letter : '_') : []
    let smoke = 0
    const display = revealed.map(letter => letter !== '_' && board && time < board.smokeUntil && smoke++ < 2 ? '•' : letter)
    return {
      seat: current, host: this.host, phase: this.phase, round: this.round,
      epoch: this.inputEpoch(current), settings: { ...this.settings, categories: [...this.settings.categories] },
      players: [...this.players.values()].map(({ emotedAt, ...player }) => ({ ...player, emote: time - emotedAt < 3000 ? player.emote : '' })),
      opponents: [...this.boards.values()].filter(other => other.player !== current && this.play !== 'local' && this.settings.mode !== 'coop')
        .map(other => ({ seat: other.player, lives: other.lives, open: this.progress(other), length: other.word.answer.length, status: other.status, drafting: other.drafting })),
      board: board ? {
        category: board.word.category, pattern: display, inputPattern: revealed, lives: board.lives, maximum: board.maximum,
        hint: this.settings.level === 'Easy' || board.hintUsed ? board.word.hint : undefined,
        canHint: playing && this.hintAvailable(board), used: [...new Set([...board.letters, ...board.revealed])],
        wrong: board.letters.filter(letter => !board.word.answer.includes(letter)),
        energy: board.energy, shield: board.shield, status: board.status,
      } : undefined,
      remaining: Number.isFinite(deadline) ? Math.max(0, deadline - time) : null,
      canGuess: Boolean(playing), canStart: this.canStart, turn: this.turn, chooser: this.chooser, sudden: this.sudden,
      handoff: this.chooseAfterHandoff ? this.chooser : this.turn,
      choices: this.phase === 'choose' && current === this.chooser ? this.choices.map(word => ({ ...word })) : [],
      recap: this.phase === 'recap' ? this.recap : [], roundWinner: this.phase === 'recap' ? this.roundWinner : undefined,
      result: this.phase === 'result' ? this.result : undefined, notice: this.notice, rematch: [...this.pendingRematch],
    }
  }
}
export type Snapshot = ReturnType<Match['view']>
