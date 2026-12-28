import type { DuelGame } from '../../shared/game-catalog'
import { botDelay, decide } from './bot'
import { defaults, EMOTES, LEVELS, SEATS, teamOf, validSettings, type Level, type Seat, type Settings } from './rules'
import { Round, type Action, type RoundResult } from './sim'

export type Phase = 'lobby' | 'countdown' | 'playing' | 'round' | 'result'
export type Player = {
  type: 'human' | 'bot'
  name: string
  level: Level
  ready: boolean
  away: number | null
  substitute: boolean
}
export type Command =
  | { kind: 'capacity', count: number } | { kind: 'fill' }
  | { kind: 'seat', seat: Seat, level: Level | null }
  | { kind: 'move-seat', from: Seat, to: Seat }
  | { kind: 'name', name: string } | { kind: 'rules', rules: Settings }
  | { kind: 'ready' | 'start' | 'again' | 'lobby' | 'pause' | 'resume' | 'next' }
  | { kind: 'emote', index: number }
  | { kind: 'action', round: number, step: number, action: Action }
  | { kind: 'switch', destination: DuelGame }
  | { kind: 'switch-reply', proposal: string, response: 'accept' | 'decline' | 'cancel' }
  | { kind: 'switch-loaded', proposal: string, success: boolean }

export const human = (name: string): Player =>
  ({ type: 'human', name, level: 'Normal', ready: false, away: null, substitute: false })
const botNames = ['Ceres', 'Vega', 'Sirius', 'Luna']
const bot = (seat: Seat, level: Level = 'Normal'): Player =>
  ({ type: 'bot', name: botNames[seat - 1], level, ready: true, away: null, substitute: false })
export const cleanName = (value: unknown) => typeof value === 'string' ? value.replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, 22) : ''
export type History = { names: string[], winner: string, points: number, time: number }
export type TableView = ReturnType<Table['view']>

export class Table {
  readonly players: Partial<Record<Seat, Player>> = {}
  rules = { ...defaults }
  capacity = 2
  host: Seat = 1
  phase: Phase = 'lobby'
  round?: Round
  roundId = 0
  roundNumber = 0
  dealer?: Seat
  countdown = 0
  resumeAt = 0
  scores = [0, 0, 0, 0]
  history: History[] = []
  notice = ''
  suspended = false
  private hold: 'pause' | 'away' | 'private' | null = null
  private pauseVotes = new Set<Seat>()
  private forwardVotes = new Set<Seat>()
  private readonly emotes = new Map<Seat, { text: string, until: number, sent: number }>()
  private botStep = ''
  private readonly botJobs = new Map<Seat, number>()

  constructor(readonly mode: 'online' | 'solo' | 'local' | 'lesson', private readonly random = Math.random) {}

  get openSeats() { return SEATS.slice(0, this.capacity) }
  get seats() { return this.openSeats.filter(seat => this.players[seat]) }
  get humans() { return this.seats.filter(seat => this.players[seat]?.type === 'human') }
  get onlineHumans() { return this.humans.filter(seat => this.players[seat]!.away === null) }
  get paused() { return this.hold === 'pause' }
  get blocked() { return this.hold === 'away' }

  botSeat(seat: Seat) { return this.players[seat]?.type === 'bot' || this.players[seat]?.substitute }

  add(seat: Seat, player: Player) {
    this.players[seat] = player
    this.resetReady()
  }

  expire(seat: Seat, intentional = false) {
    const player = this.players[seat]
    if (!player) return
    if (this.phase === 'lobby') {
      delete this.players[seat]
      this.resetReady()
    } else if (this.phase === 'countdown') {
      this.phase = 'lobby'
      this.expire(seat, intentional)
    } else if (this.rules.replacement || this.phase === 'result') {
      if (intentional) this.players[seat] = { ...bot(seat), name: player.name }
      else player.substitute = true
    } else {
      delete this.players[seat]
      this.backToLobby()
      this.notice = 'Pertandingan berakhir karena satu pemain kehilangan koneksi.'
    }
    this.chooseHost()
  }

  chooseHost() {
    if (!this.onlineHumans.includes(this.host) && this.onlineHumans.length) this.host = this.onlineHumans[0]
  }

  disconnect(seat: Seat, now: number) {
    const player = this.players[seat]
    if (!player) return
    player.away = now
    player.ready = false
    this.pauseVotes.delete(seat)
    this.forwardVotes.delete(seat)
    if (this.phase === 'countdown') {
      this.phase = 'lobby'
      this.resetReady()
      this.notice = 'Hitung mundur dibatalkan karena koneksi terputus.'
    }
  }

  restore(seat: Seat) {
    const player = this.players[seat]
    if (player) {
      player.away = null
      player.substitute = false
    }
    this.chooseHost()
  }

  private resetReady() {
    for (const seat of this.humans) this.players[seat]!.ready = false
  }

  private backToLobby() {
    for (const seat of this.humans) if (this.players[seat]?.substitute) this.players[seat] = bot(seat)
    this.phase = 'lobby'
    this.round = undefined
    this.hold = null
    this.forwardVotes.clear()
    this.pauseVotes.clear()
    this.resumeAt = 0
    this.resetReady()
  }

  private start(now: number, newMatch = true) {
    if (newMatch) {
      this.scores = [0, 0, 0, 0]
      this.roundNumber = 0
    }
    this.notice = ''
    this.forwardVotes.clear()
    this.pauseVotes.clear()
    this.resumeAt = 0
    this.hold = null
    this.round = undefined
    this.phase = 'countdown'
    this.countdown = now + (this.mode === 'lesson' ? 0 : 3000)
  }

  private deal(now: number) {
    this.dealer = this.mode === 'lesson' ? this.seats[1] : this.dealer && this.seats.includes(this.dealer)
      ? this.seats[(this.seats.indexOf(this.dealer) + 1) % this.seats.length]
      : this.seats[Math.floor(this.random() * this.seats.length)]
    this.round = new Round(this.seats, this.rules, this.dealer, now, this.random, this.mode === 'lesson')
    this.roundId += 1
    this.roundNumber += 1
    this.phase = 'playing'
  }

  winnerLabel(result: RoundResult) {
    if (!result.winner) return 'Seri'
    return result.team ? 'Tim ' + result.team : this.players[result.winner]?.name ?? 'Kursi ' + result.winner
  }

  private scoreRound(now: number) {
    const result = this.round?.result
    if (!result || this.phase !== 'playing') return
    const index = (result.team ?? result.winner ?? 0) - 1
    if (index >= 0) this.scores[index] += result.points
    this.forwardVotes.clear()
    this.phase = this.rules.championship ? (this.scores[index] >= 500 ? 'result' : 'round') : result.winner ? 'result' : 'round'
    if (this.phase === 'result' && this.mode !== 'lesson') {
      this.history.unshift({ names: this.seats.map(seat => this.players[seat]!.name), winner: this.winnerLabel(result), points: this.scores[index], time: now })
      this.history.length = Math.min(10, this.history.length)
    }
  }

  setPrivateHold(value: boolean, now: number) {
    if (this.mode === 'online' || this.phase !== 'playing' || this.paused) return
    this.changeHold(value ? 'private' : null, now)
  }

  private changeHold(hold: typeof this.hold, now: number) {
    if (hold === this.hold) return false
    if (!this.hold && hold) this.round?.freeze(now)
    if (this.hold && !hold) this.round?.resume(now)
    this.hold = hold
    this.botStep = ''
    return true
  }

  command(seat: Seat, command: Command, now: number): string | undefined {
    const player = this.players[seat]
    if (!player || this.botSeat(seat) || player.away !== null) return 'Kursi ini sedang tidak aktif.'
    if (command.kind === 'emote') {
      if (!Number.isInteger(command.index) || !EMOTES[command.index]) return 'Emote tidak dikenal.'
      const prior = this.emotes.get(seat)
      if (prior && prior.sent + 2000 > now) return 'Tunggu sebentar untuk mengirim emote lagi.'
      this.emotes.set(seat, { text: EMOTES[command.index], sent: now, until: now + 1500 })
      return
    }
    if (command.kind === 'action') {
      if (this.phase !== 'playing' || this.hold || command.round !== this.roundId || command.step !== this.round?.step
        || !command.action || !this.round.act(seat, command.action, now)) return 'Aksi ini tidak tersedia pada giliran sekarang.'
      this.scoreRound(now)
      return
    }
    if (command.kind === 'pause' || command.kind === 'resume') {
      if (this.phase !== 'playing' || this.blocked || this.resumeAt || (command.kind === 'resume') !== this.paused) return 'Status jeda sudah berubah.'
      this.pauseVotes.add(seat)
      if (this.mode !== 'online' || this.onlineHumans.every(id => this.pauseVotes.has(id))) {
        if (this.paused && this.mode === 'online') this.resumeAt = now + 3000
        else this.changeHold(this.paused ? null : 'pause', now)
        this.pauseVotes.clear()
      }
      return
    }
    if (command.kind === 'next' || command.kind === 'again' || command.kind === 'lobby') {
      if (command.kind === 'lobby' && (this.phase === 'result' || this.phase === 'round')) {
        if (seat !== this.host && this.mode === 'online') return 'Host mengatur meja berikutnya.'
        this.backToLobby()
      } else if (this.phase === (command.kind === 'next' ? 'round' : 'result')) {
        this.forwardVotes.add(seat)
        if (this.mode !== 'online' || this.onlineHumans.every(id => this.forwardVotes.has(id))) this.start(now, command.kind !== 'next')
      } else return 'Pilihan ini belum tersedia.'
      return
    }
    if (this.phase !== 'lobby') return 'Pengaturan tersedia di lobi.'
    if (command.kind === 'name') {
      player.name = cleanName(command.name) || 'Pemain ' + seat
      return
    }
    if (command.kind === 'ready') {
      player.ready = !player.ready
      return
    }
    if (seat !== this.host) return 'Hanya host yang dapat mengatur meja.'
    if (command.kind === 'capacity' && Number.isInteger(command.count) && command.count >= 2 && command.count <= 4) {
      const outside = this.seats.filter(id => id > command.count)
      if (outside.some(id => this.players[id]?.type === 'human')) return 'Kursi teman harus tetap terbuka.'
      for (const id of outside) delete this.players[id]
      this.capacity = command.count
      if (this.capacity < 4) this.rules.teams = false
    } else if (command.kind === 'fill') {
      for (const id of this.openSeats) if (!this.players[id]) this.players[id] = bot(id)
    } else if (command.kind === 'seat' && this.openSeats.includes(command.seat) && this.players[command.seat]?.type !== 'human') {
      if (command.level === null) delete this.players[command.seat]
      else if (LEVELS.includes(command.level)) this.players[command.seat] = bot(command.seat, command.level)
      else return 'Tingkat bot tidak dikenal.'
    } else if (command.kind === 'move-seat' && this.rules.teams && this.openSeats.includes(command.to)
      && this.openSeats.includes(command.from) && command.to !== command.from && this.players[command.from] && this.players[command.to]) {
      const from = this.players[command.from]
      this.players[command.from] = this.players[command.to]
      this.players[command.to] = from
      if (this.host === command.from) this.host = command.to
      else if (this.host === command.to) this.host = command.from
    } else if (command.kind === 'rules' && validSettings(command.rules)) {
      const { championship, teams, timer, stacking, jumpIn, swap, replacement } = command.rules
      this.rules = { championship, teams: teams && this.capacity === 4, timer, stacking, swap, replacement,
        jumpIn: jumpIn && this.mode !== 'local' }
    } else if (command.kind === 'start') {
      if (this.seats.length !== this.capacity || this.mode === 'online' && this.humans.some(id => !this.players[id]?.ready || this.players[id]?.away !== null)) {
        return 'Isi semua kursi dan tunggu semua pemain siap.'
      }
      this.start(now)
      return
    } else return 'Pilihan meja tidak sah.'
    this.resetReady()
  }

  tick(now: number) {
    let changed = false
    for (const [seat, emote] of this.emotes) {
      if (now < emote.until) continue
      // Keep the send timestamp until the rate limit ends.
      if (now >= emote.sent + 2000) this.emotes.delete(seat)
      else if (emote.text) { emote.text = ''; changed = true }
    }
    if (this.phase === 'countdown' && now >= this.countdown) {
      this.deal(now)
      return true
    }
    const round = this.round
    if (this.phase !== 'playing' || !round) return changed
    if (this.mode === 'online') {
      const player = this.players[round.decision.by]!
      const waits = round.decision.kind !== 'last' && round.decision.kind !== 'jump' && player.away !== null && !player.substitute
      if (this.suspended || waits) {
        if (this.resumeAt) {
          this.resumeAt = 0
          changed = true
        }
        return (this.paused ? false : this.changeHold('away', now)) || changed
      }
      if (this.blocked) changed = this.changeHold(null, now) || changed
    }
    if (this.resumeAt && now >= this.resumeAt) {
      this.resumeAt = 0
      changed = this.changeHold(null, now) || changed
    }
    if (this.hold) return changed
    if (round.tick(now)) {
      this.scoreRound(now)
      return true
    }
    const decision = round.decision
    const signature = this.roundId + ':' + round.step
    if (signature !== this.botStep) {
      this.botStep = signature
      this.botJobs.clear()
      for (const seat of this.seats) {
        if (!this.botSeat(seat)) continue
        if (decision.by !== seat && decision.kind !== 'last' && decision.kind !== 'jump') continue
        this.botJobs.set(seat, now + botDelay[this.players[seat]!.level] + Math.floor(this.random() * 250))
      }
    }
    for (const [seat, time] of this.botJobs) {
      if (time > now) continue
      this.botJobs.delete(seat)
      if (!this.botSeat(seat)) continue
      const action = decide(round.view(seat), seat, this.players[seat]!.level, this.random, this.rules.teams)
      if (action && round.act(seat, action, now)) {
        this.scoreRound(now)
        return true
      }
    }
    return changed
  }

  view(seat: Seat | undefined, now: number) {
    return {
      mode: this.mode, seat, host: this.host, phase: this.phase, rules: this.rules, countdown: this.countdown,
      paused: this.paused, resumeAt: this.resumeAt, blocked: this.blocked, notice: this.notice, roundId: this.roundId, roundNumber: this.roundNumber,
      seats: this.openSeats.map(id => ({ id, player: this.players[id], emote: (this.emotes.get(id)?.until ?? 0) > now ? this.emotes.get(id)?.text : undefined })),
      round: this.round?.view(seat), scores: [...this.scores], history: [...this.history],
      votes: [...this.forwardVotes], pauseVotes: [...this.pauseVotes], time: now,
    }
  }
}
