import { randomBytes, randomInt, randomUUID } from 'node:crypto'
import type { Socket } from 'socket.io'
import { cleanProfile, defaultProfile, SOCIAL_CHALLENGES, TEAM_CHALLENGES, type Challenge, type Profile, type Settings } from '../src/sim/catalog'
import { newSeries, recordRound, settingsForRound } from '../src/sim/series'
import { resetMotion } from '../src/sim/hazards'
import type { ActionHint } from '../src/sim/interaction'
import type { FrameInput, PlayerId } from '../src/sim/model'
import { COUNTDOWN_TICKS, HZ, PLAYERS } from '../src/sim/rules'
import { CAMPAIGN, campaignActive, campaignBoss, campaignStars } from '../src/sim/voyage-campaign'
import { DAPUR, SMASH, releasedGames, type GameId } from '../src/shared/game-catalog'
import { GameSelection } from './game-selection'
import { serverGames } from './games'
import { clearSmashInput, continueSmash, createSmash, opponents, stepSmash, type SmashInput, type SmashState } from '../src/games/smash-rush/sim'
import { CHALLENGES, DEFAULT_RULES, ULTIMATES, validRules } from '../src/games/smash-rush/rules'
import {
  MOVE_LEASE_MS, RECOVERY_MS,
  type Action, type ActionResult, type Availability, type ClientEvents, type Direction,
  type GameScope, type LobbyChange, type Move, type PauseReason, type Phase, type Reply, type RoomSnapshot, type ServerEvents, type Session,
} from '../src/shared/protocol'

export type Peer = Socket<ClientEvents, ServerEvents>
const NEUTRAL: Direction = { horizontal: 0, vertical: 0 }
const IDLE_MS = { lobby: 600_000, paused: 300_000, results: 300_000 }
const EXPIRY_MESSAGES = {
  lobby: 'Lobi sudah berakhir. Buat room baru.',
  paused: 'Jeda terlalu lama. Ronde dibatalkan.',
  results: 'Room sudah berakhir.',
}
type Seat = {
  socket: Peer | null
  token: string
  until: number | null
  vote: boolean
  available: Availability
  movement: Direction & { sequence: number }
  movedAt: number
  nextProbe: number
  latency: number[]
  queue: Action[]
  actions: Map<string, ActionResult | null>
}

export class Room {
  readonly id = randomBytes(16).toString('hex')
  readonly seats: Record<PlayerId, Seat | null> = { 1: null, 2: null }
  match
  settings: Settings
  smash?: SmashState
  private smashChallenge: Challenge | null = null
  private smashEdit = { 1: false, 2: false }
  profiles = { 1: defaultProfile(1), 2: defaultProfile(2) }
  challenge: Challenge | null = null
  series = newSeries()
  endVotes = { 1: false, 2: false }
  phase: Phase = 'lobby'
  phaseEpoch = 0
  private generation = 0
  private revision = 0
  private countdown = 0
  private pause: RoomSnapshot['pause'] = null
  private activity: number
  private abandonVotes: Record<PlayerId, boolean> = { 1: false, 2: false }
  private readonly gameProfiles: Partial<Record<GameId, Record<PlayerId, Profile>>> = {}
  private readonly selection: GameSelection<GameId>

  constructor(readonly code: string, now: number, private readonly remove: (room: Room) => void, gameId: GameId = DAPUR) {
    this.activity = now
    this.selection = new GameSelection(gameId, id => releasedGames.includes(id))
    this.match = this.game.create(1)
    this.settings = this.game.defaults()
    if (gameId === SMASH) this.smash = createSmash('classic', randomInt(1, 3) as PlayerId)
  }

  private get game() { return serverGames[DAPUR] }
  private get seriesComplete() {
    return this.smash ? this.smash.phase === 'finished' : this.series.complete
  }

  get gameScope(): GameScope {
    return { gameId: this.selection.gameId, gameEpoch: this.selection.gameEpoch }
  }

  matchesGame(scope: GameScope) {
    return scope.gameId === this.selection.gameId && scope.gameEpoch === this.selection.gameEpoch
  }

  get switching() { return this.selection.proposal !== null }

  proposeGame(player: PlayerId, destination: GameId, now: number): Reply {
    if (this.phase !== 'lobby' && (this.phase !== 'results' || !this.seriesComplete)) {
      return { ok: false, message: 'Selesaikan ronde atau seri sebelum ganti game.' }
    }
    if ((this.seats[2] && !this.seats[2].socket) || !this.seats[1]?.socket) {
      return { ok: false, message: 'Tunggu teman tersambung kembali.' }
    }
    const reply = this.selection.propose(player, destination, randomUUID(), Boolean(this.seats[2]), now)
    if (reply.ok) this.selectionChanged(now, true)
    return reply
  }

  respondGame(player: PlayerId, id: string, response: 'accept' | 'decline' | 'cancel', now: number): Reply {
    const reply = this.selection.respond(player, id, response, now)
    if (reply.ok) this.selectionChanged(now, !this.switching)
    return reply
  }

  gameLoaded(player: PlayerId, id: string, success: boolean, now: number): Reply {
    const epoch = this.selection.gameEpoch
    const previousGame = this.selection.gameId
    const reply = this.selection.loaded(player, id, success, Boolean(this.seats[2]), now)
    if (!reply.ok) return reply
    if (this.selection.gameEpoch !== epoch) {
      this.gameProfiles[previousGame] = this.profiles
      const previousProfiles = this.gameProfiles[this.selection.gameId]
      this.profiles = {
        1: { ...(previousProfiles?.[1] ?? defaultProfile(1)), name: this.profiles[1].name },
        2: { ...(previousProfiles?.[2] ?? defaultProfile(2)), name: this.profiles[2].name },
      }
      this.settings = this.game.defaults()
      this.series = newSeries()
      this.challenge = null
      this.smash = this.selection.gameId === SMASH ? createSmash('classic', randomInt(1, 3) as PlayerId) : undefined
      this.smashChallenge = null
      this.newRound(this.match.round + 1)
      this.generation += 1
      this.transition('lobby', now)
    }
    this.selectionChanged(now, !this.switching && this.selection.gameEpoch === epoch)
    return reply
  }

  private selectionChanged(now: number, resetReady: boolean) {
    this.activity = now
    if (resetReady) {
      this.phaseEpoch += 1
      for (const seat of Object.values(this.seats)) if (seat) seat.vote = false
    }
    this.broadcast(now)
  }

  private newSeat(token = randomBytes(32).toString('hex')): Seat {
    return {
      token, available: 'hidden', vote: false,
      movement: { ...NEUTRAL, sequence: 0 }, movedAt: 0, nextProbe: 0, latency: [], queue: [], actions: new Map(), socket: null, until: null,
    }
  }

  reserve(player: PlayerId, token: string, name: string, now: number): Session {
    this.seats[player] = { ...this.newSeat(token), until: now + RECOVERY_MS }
    this.profiles[player].name = name
    return { id: this.id, code: this.code, token, player }
  }

  attach(player: PlayerId, socket: Peer, now: number, previous?: Seat): Session {
    const seat = previous ?? this.newSeat()
    seat.socket = socket
    seat.available = 'hidden'
    seat.until = null
    seat.vote = false
    seat.nextProbe = 0
    seat.latency = []
    this.seats[player] = seat
    if (this.phase === 'lobby') this.activity = now
    return { id: this.id, code: this.code, token: seat.token, player }
  }

  broadcast(now: number, volatile = false) {
    const status = (player: PlayerId) => {
      const seat = this.seats[player]
      return seat && { connected: Boolean(seat.socket), vote: seat.vote, available: seat.available, until: seat.until }
    }
    const snapshot: RoomSnapshot = {
      id: this.id, code: this.code, revision: ++this.revision, voyageRules: true,
      ...this.gameScope, gameProposal: this.selection.proposal, gameNotice: this.selection.notice,
      abandonVotes: this.abandonVotes,
      round: this.match.round, phase: this.phase, phaseEpoch: this.phaseEpoch, generation: this.generation,
      seats: { 1: status(1), 2: status(2) }, countdown: this.countdown, pause: this.pause, serverTime: now,
      movement: {
        1: this.seats[1]?.movement ?? { ...NEUTRAL, sequence: 0 },
        2: this.seats[2]?.movement ?? { ...NEUTRAL, sequence: 0 },
      },
      match: this.match,
      outcome: this.phase === 'results' && !this.smash ? this.game.result(this.match) : null,
      smash: this.smash,
      smashLobby: this.smash && { challenge: this.smashChallenge, editVotes: this.smashEdit },
      settings: this.settings, profiles: this.profiles, challenge: this.challenge, series: this.series, endVotes: this.endVotes,
    }
    for (const player of PLAYERS) {
      const socket = this.seats[player]?.socket
      const match = this.game.view(this.match, player)
      const smash = this.smash
      const opponent = opponents(player)
      const publicSmash = smash && { ...smash, players: { ...smash.players,
        [opponent]: { ...smash.players[opponent], pending: null } } }
      const view = match === this.match && !smash ? snapshot : { ...snapshot, match, smash: publicSmash }
      if (volatile) socket?.volatile.emit('match:snapshot', view)
      else socket?.emit('match:snapshot', view)
    }
  }

  private transition(phase: Phase, now: number) {
    this.phase = phase
    this.phaseEpoch += 1
    this.abandonVotes = { 1: false, 2: false }
    this.smashEdit = { 1: false, 2: false }
    this.activity = now
    resetMotion(this.match)
    if (this.smash) clearSmashInput(this.smash)
    for (const seat of Object.values(this.seats)) {
      if (!seat) continue
      seat.vote = false
      seat.movement = { ...NEUTRAL, sequence: 0 }
      seat.queue.length = 0
      for (const [actionId, response] of seat.actions) if (response === null) seat.actions.delete(actionId)
    }
  }

  private begin(now: number) {
    this.transition('countdown', now)
    this.countdown = COUNTDOWN_TICKS
    this.pause = null
    this.broadcast(now)
  }

  private newRound(round: number) {
    this.match = this.game.create(round, settingsForRound(this.series, this.settings), undefined, this.profiles)
    this.endVotes = { 1: false, 2: false }
    for (const id of PLAYERS) this.seats[id]?.actions.clear()
  }

  configure(player: PlayerId, change: LobbyChange, now: number): Reply {
    if (this.switching) return { ok: false, message: 'Tunggu keputusan ganti game.' }
    const rejected = { ok: false as const, message: 'Pilihan tidak tersedia pada tahap ini.' }
    if (typeof change.kind !== 'string') return rejected
    if (this.smash && !change.kind.startsWith('smash-') && !['profile', 'abandon-match'].includes(change.kind)) return rejected
    if (change.kind === 'smash-format' || change.kind === 'smash-rules') {
      if (!this.smash || this.phase !== 'lobby' || player !== 1) return rejected
      const rules = change.kind === 'smash-rules'
        ? { ...this.smash.rules, mode: change.mode, arena: change.arena, hazards: change.hazards } : this.smash.rules
      if (!validRules(rules.mode, rules.arena, rules.hazards, change.format)) return rejected
      if (this.smash.format !== change.format || rules.mode !== this.smash.rules.mode
        || rules.arena !== this.smash.rules.arena || rules.hazards !== this.smash.rules.hazards) {
        this.smash = createSmash(change.format, this.smash.firstServer, rules)
        this.smashChallenge = null
        this.transition('lobby', now)
      }
    } else if (change.kind === 'smash-ultimate') {
      if (this.phase !== 'lobby' || this.smash?.rules.mode !== 'chaos' || !ULTIMATES.includes(change.ultimate)) return rejected
      this.smash.rules.ultimates[player] = change.ultimate
      this.smashChallenge = null
      this.transition('lobby', now)
    } else if (change.kind === 'smash-challenge' || change.kind === 'smash-challenge-vote') {
      if (this.phase !== 'lobby' || !this.smash || this.smash.team) return rejected
      if (change.kind === 'smash-challenge') {
        const id = change.challengeId
        if (id !== null && (!Number.isInteger(id) || !CHALLENGES[id])) return rejected
        this.smashChallenge = id === null ? null : { id, revision: this.phaseEpoch + 1, votes: { 1: false, 2: false } }
        this.transition('lobby', now)
      } else {
        if (this.smashChallenge?.revision !== change.revision || typeof change.value !== 'boolean') return rejected
        if (change.value) this.smashChallenge.votes[player] = true
        else this.smashChallenge = null
      }
    } else if (change.kind === 'smash-edit') {
      if (this.phase !== 'results' || this.smash?.phase !== 'finished' || typeof change.value !== 'boolean'
        || !PLAYERS.every(id => this.seats[id]?.socket)) return rejected
      this.smashEdit[player] = change.value
      for (const seat of Object.values(this.seats)) if (seat) seat.vote = false
      if (PLAYERS.every(id => this.smashEdit[id])) {
        this.smash = createSmash(this.smash.format, opponents(this.smash.firstServer), this.smash.rules)
        this.smashChallenge = null
        this.newRound(this.match.round + 1)
        this.transition('lobby', now)
      }
    } else if (change.kind === 'abandon-match') {
      if (this.phase !== 'paused' && (this.phase !== 'results' || this.seriesComplete)) return rejected
      if (!PLAYERS.every(id => this.seats[id]?.socket)) return rejected
      this.abandonVotes[player] = !this.abandonVotes[player]
      for (const seat of Object.values(this.seats)) if (seat) seat.vote = false
      if (PLAYERS.every(id => this.abandonVotes[id])) {
        this.series = newSeries(this.series.bestTeam)
        this.challenge = null
        if (this.smash) this.smash = createSmash(this.smash.format, this.smash.firstServer, this.smash.rules)
        this.smashChallenge = null
        this.newRound(this.match.round + 1)
        this.generation += 1
        this.transition('lobby', now)
      }
    } else if (change.kind === 'end-voyage') {
      if (this.phase !== 'playing' || !campaignActive(this.match) || campaignBoss(this.match) || !campaignStars(this.match)) return rejected
      this.endVotes[player] = !this.endVotes[player]
      if (this.endVotes[1] && this.endVotes[2]) {
        this.match.expansion!.phase = 'done'
        recordRound(this.series, this.match, this.settings)
        this.transition('results', now)
      }
    } else if (change.kind === 'next-level') {
      const next = (this.settings.level ?? 0) + 1
      if (this.phase !== 'results' || player !== 1 || this.settings.mode !== 'campaign'
        || !campaignStars(this.match) || !CAMPAIGN[next]) return rejected
      this.settings = { ...this.settings, level: next, map: CAMPAIGN[next].map }
      this.series = newSeries(this.series.bestTeam)
      this.challenge = null
      this.transition('lobby', now)
    } else if (change.kind === 'end-series') {
      if ((this.phase !== 'playing' && this.phase !== 'paused') || !this.match.expansion?.deciding) return rejected
      this.endVotes[player] = !this.endVotes[player]
      if (this.endVotes[1] && this.endVotes[2]) {
        this.match.expansion.winner = null
        this.match.expansion.phase = 'done'
        recordRound(this.series, this.match, this.settings)
        this.challenge = null
        this.transition('results', now)
      }
    } else if (change.kind === 'rules') {
      if (this.phase !== 'results' || !this.series.complete) return rejected
      this.challenge = null
      this.series = newSeries(this.series.bestTeam)
      this.transition('lobby', now)
    } else {
      if (this.phase !== 'lobby') return rejected
      if (change.kind === 'profile') {
        const profile = cleanProfile(change.profile, player)
        if (JSON.stringify(profile) === JSON.stringify(this.profiles[player])) return { ok: true }
        this.profiles[player] = profile
        for (const seat of Object.values(this.seats)) if (seat) seat.vote = false
      } else {
        if (change.kind === 'settings') {
          const settings = this.game.parseSettings(change.settings)
          if (player !== 1 || !settings) return rejected
          if (JSON.stringify(settings) === JSON.stringify(this.settings)) return { ok: true }
          if (settings.mode !== this.settings.mode) this.challenge = null
          this.settings = settings
        } else if (change.kind === 'challenge') {
          const length = this.settings.mode === 'coop' ? TEAM_CHALLENGES.length : SOCIAL_CHALLENGES.length
          const prior = this.challenge?.id
          const id = prior === undefined ? randomInt(length) : (prior + 1 + randomInt(length - 1)) % length
          this.challenge = { id, revision: this.phaseEpoch + 1, votes: { 1: false, 2: false } }
        } else if (change.kind === 'challenge-vote') {
          if (!this.challenge || this.challenge.id !== change.challengeId
            || this.challenge.revision !== change.revision || typeof change.value !== 'boolean') return rejected
          if (change.value && this.challenge.votes[player]) return { ok: true }
          if (change.value) this.challenge.votes[player] = true
          else this.challenge = null
        } else return rejected
        for (const seat of Object.values(this.seats)) if (seat) seat.vote = false
      }
      this.phaseEpoch += 1
      this.activity = now
    }
    this.broadcast(now)
    return { ok: true }
  }

  vote(player: PlayerId, phase: Phase, value: boolean, now: number): Reply {
    if (this.switching || PLAYERS.some(id => this.abandonVotes[id] || this.smashEdit[id])) {
      return { ok: false, message: 'Tunggu keputusan kedua pemain.' }
    }
    const seat = this.seats[player]
    if (phase !== this.phase || !seat || !PLAYERS.every(id => this.seats[id]?.socket)) {
      return { ok: false, message: 'Tunggu kedua koki tersambung.' }
    }
    if (value && seat.available !== 'ready') return { ok: false, message: 'Perangkatmu belum siap.' }
    if (seat.vote !== value) this.activity = now
    seat.vote = value
    if (PLAYERS.every(id => this.seats[id]?.vote && this.seats[id]?.available === 'ready')) {
      if (this.smash) {
        if (phase === 'results') {
          this.newRound(this.match.round + 1)
          if (this.smash.phase === 'between') continueSmash(this.smash)
          else {
            this.smash = createSmash(this.smash.format, opponents(this.smash.firstServer), this.smash.rules)
            this.smashChallenge = null
          }
        }
        if (phase === 'lobby' && !PLAYERS.every(id => this.smashChallenge?.votes[id])) this.smashChallenge = null
      } else if (phase === 'results') {
        if (this.series.complete) {
          this.series = newSeries(this.series.bestTeam)
          this.challenge = null
        }
        this.newRound(this.match.round + 1)
      } else if (phase === 'lobby') {
        if (this.challenge && !(this.challenge.votes[1] && this.challenge.votes[2])) this.challenge = null
        this.newRound(this.series.rounds.length ? this.match.round + 1 : this.match.round)
      }
      this.begin(now)
    } else this.broadcast(now)
    return { ok: true }
  }

  setAvailability(player: PlayerId, availability: Availability, now: number) {
    const seat = this.seats[player]
    if (!seat || seat.available === availability) return
    seat.available = availability
    if (availability !== 'ready') {
      seat.vote = false
      if (this.phase === 'countdown' || this.phase === 'playing') {
        this.requestPause(player, availability, now)
        return
      }
    }
    this.broadcast(now)
  }

  requestPause(player: PlayerId, reason: PauseReason, now: number) {
    if (this.phase !== 'countdown' && this.phase !== 'playing') return
    this.transition('paused', now)
    this.pause = { by: player, reason }
    this.broadcast(now)
  }

  disconnected(player: PlayerId, socket: Peer, now: number) {
    const seat = this.seats[player]
    if (!seat || seat.socket !== socket) return
    seat.socket = null
    seat.until = now + RECOVERY_MS
    this.selection.cancel('Pergantian dibatalkan karena koneksi terputus.')
    this.abandonVotes = { 1: false, 2: false }
    this.smashEdit = { 1: false, 2: false }
    for (const other of Object.values(this.seats)) if (other) other.vote = false
    this.endVotes = { 1: false, 2: false }
    if (this.phase === 'playing' || this.phase === 'countdown') {
      this.requestPause(player, 'disconnect', now)
    } else this.broadcast(now)
  }

  leave(player: PlayerId, now: number, expired = false) {
    const seat = this.seats[player]
    if (!seat) return
    this.selection.cancel('Pergantian dibatalkan karena pemain keluar.')
    if (this.phase === 'lobby' && player === 2) {
      seat.socket?.emit('room:closed', { id: this.id, message: 'Kamu keluar dari room.' })
      this.seats[2] = null
      this.profiles[2] = defaultProfile(2)
      for (const profiles of Object.values(this.gameProfiles)) profiles[2] = defaultProfile(2)
      this.challenge = null
      this.smashChallenge = null
      if (this.smash) this.smash.rules.ultimates[2] = DEFAULT_RULES.ultimates[2]
      if (this.seats[1]) this.seats[1].vote = false
      this.activity = now
      this.broadcast(now)
      return
    }
    const message = this.phase === 'results' ? 'Lawan meninggalkan room.'
      : this.phase === 'lobby' ? 'Pembuat room sudah keluar.'
        : expired ? 'Koneksi terputus terlalu lama. Ronde dibatalkan.' : 'Seorang koki keluar. Ronde dibatalkan.'
    this.close(message)
  }

  close(message: string) {
    for (const seat of Object.values(this.seats)) seat?.socket?.emit('room:closed', { id: this.id, message, series: this.series })
    this.remove(this)
  }

  move(player: PlayerId, payload: Move, now: number) {
    const seat = this.seats[player]!
    if (!this.matchesGame(payload) || this.phase !== 'playing' || payload.round !== this.match.round
      || payload.generation !== this.generation || payload.sequence <= seat.movement.sequence) return
    seat.movement = { horizontal: payload.horizontal, vertical: payload.vertical, sequence: payload.sequence }
    seat.movedAt = now
  }

  action(player: PlayerId, payload: Action) {
    if (!this.matchesGame(payload)) return
    if (this.smash) {
      if (!['racket', 'emote', 'ultimate'].includes(payload.kind) || payload.rally !== this.smash.rally) return
    } else if (payload.kind === 'racket' || payload.rally !== undefined) return
    const seat = this.seats[player]!
    const saved = seat.actions.get(payload.actionId)
    if (saved && saved.generation === payload.generation && saved.round === payload.round) {
      seat.socket?.emit('action:result', saved)
      return
    }
    if (this.phase !== 'playing' || payload.round !== this.match.round || payload.generation !== this.generation) return
    if (seat.actions.has(payload.actionId)) return
    if (seat.queue.length >= 4 || seat.actions.size >= 12_000) {
      this.confirm(seat, payload, { ok: false, message: 'Tunggu aksi sebelumnya.' }, false)
      return
    }
    seat.actions.set(payload.actionId, null)
    seat.queue.push(payload)
  }

  private confirm(seat: Seat, payload: Action, reply: Reply, remember = true) {
    const response = {
      id: this.id, ...this.gameScope, round: this.match.round, generation: this.generation,
      tick: this.smash?.tick ?? this.match.tick, actionId: payload.actionId, reply,
    }
    if (remember) seat.actions.set(payload.actionId, response)
    seat.socket?.emit('action:result', response)
  }

  tick(now: number) {
    if (this.selection.tick(now)) this.selectionChanged(now, true)
    for (const player of PLAYERS) {
      const seat = this.seats[player]
      const until = seat?.until
      if (until != null && now >= until) {
        const continues = this.phase === 'lobby' && player === 2
        this.leave(player, now, true)
        if (!continues) return
      }
      if (seat?.socket && now >= seat.nextProbe && (this.phase === 'lobby' || this.phase === 'playing')) {
        seat.nextProbe = now + 3000
        const from = performance.now()
        const socket = seat.socket
        socket.timeout(900).emit('timing:probe', error => {
          if (!error && seat.socket === socket) seat.latency = [...seat.latency.slice(-6), performance.now() - from]
        })
      }
    }
    if (this.phase === 'lobby' || this.phase === 'paused' || this.phase === 'results') {
      if (now - this.activity >= IDLE_MS[this.phase]) this.close(EXPIRY_MESSAGES[this.phase])
      return
    }
    if (this.phase === 'countdown') {
      this.countdown -= 1
      if (this.countdown === 0) {
        this.transition('playing', now)
        this.generation += 1
        this.broadcast(now)
      } else if (this.countdown % HZ === 0) this.broadcast(now)
      return
    }
    if (this.smash) {
      this.tickSmash(this.smash, now)
      return
    }

    const selected: Partial<Record<PlayerId, Action>> = {}
    const hints: Partial<Record<PlayerId, ActionHint | null>> = {}
    const forPlayer = (player: PlayerId) => {
      const seat = this.seats[player]!
      if (now - seat.movedAt >= MOVE_LEASE_MS) seat.movement = { ...seat.movement, ...NEUTRAL }
      const first = seat.queue[0]
      const distinct = new Set<Action['kind']>()
      let count = 0
      for (const pending of seat.queue) {
        if (distinct.has(pending.kind)) break
        distinct.add(pending.kind)
        count += 1
      }
      const actions = first ? seat.queue.splice(0, count) : []
      const emote = actions.find(entry => entry.kind === 'emote')
      const action = actions.find(entry => entry.kind === 'interact') ?? actions.find(entry => entry.kind === 'drop')
        ?? actions.find(entry => entry.kind === 'throw')
        ?? actions.find(entry => entry.kind === 'ultimate')
        ?? actions.find(entry => entry.kind === 'dash')
      if (action) {
        selected[player] = action
        if (action.kind === 'interact') hints[player] = action.target ?? null
      }
      for (const entry of actions) {
        if (entry === emote) this.confirm(seat, entry, { ok: true })
        else if (entry !== action) this.confirm(seat, entry, { ok: false, message: 'Aksi utama didahulukan.' })
      }
      const sortedLatency = [...seat.latency].sort((a, b) => a - b)
      const latency = sortedLatency[Math.floor(sortedLatency.length / 2)] ?? 0
      return { ...seat.movement, interactPressed: action?.kind === 'interact', dropPressed: action?.kind === 'drop',
        timingLead: Math.round(Math.min(100, latency / 2) * HZ / 1000),
        throwDirection: action?.kind === 'throw' ? action.direction : undefined,
        ultimatePressed: action?.kind === 'ultimate',
        dashPressed: action?.kind === 'dash', emote: emote?.emote }
    }
    const frame: FrameInput = { 1: forPlayer(1), 2: forPlayer(2) }
    const previous = this.match.expansion?.phase
    const tick = this.match.tick
    const events = this.game.step(this.match, frame, hints)
    const emoteStarted = PLAYERS.some(player => frame[player].emote !== undefined
      && this.match.expansion?.effects[player].emote?.at === tick)
    for (const player of PLAYERS) {
      const action = selected[player]
      if (!action) continue
      const rejection = events.find(event => event.kind === 'rejected' && event.player === player)
      this.confirm(this.seats[player]!, action, rejection?.kind === 'rejected'
        ? { ok: false, message: rejection.message } : { ok: true })
    }
    const worldEvents = events.filter(event => event.kind !== 'rejected')
    if (worldEvents.length) {
      for (const seat of Object.values(this.seats)) seat?.socket?.emit('match:event', {
        id: this.id, ...this.gameScope, round: this.match.round, generation: this.generation, tick: this.match.tick, events: worldEvents,
      })
    }
    if (events.some(event => event.kind === 'finished')) {
      recordRound(this.series, this.match, this.settings)
      this.transition('results', now)
      this.broadcast(now)
    } else if (previous !== this.match.expansion?.phase) {
      this.generation += 1
      this.phaseEpoch += 1
      for (const seat of Object.values(this.seats)) {
        if (!seat) continue
        seat.queue.length = 0
        seat.movement = { ...NEUTRAL, sequence: 0 }
        for (const [id, answer] of seat.actions) if (!answer) seat.actions.delete(id)
      }
      this.broadcast(now)
    } else if (emoteStarted) this.broadcast(now)
    else if (worldEvents.length || (this.match.tick % 3 === 0 && !this.match.voyage?.campaign?.transition)) this.broadcast(now, true)
  }

  private tickSmash(state: SmashState, now: number) {
    const priority = ['smash', 'drop', 'lob', 'hit', 'dive', 'jump']
    const input = (id: PlayerId): SmashInput => {
      const seat = this.seats[id]!
      const actions = seat.queue.splice(0)
      const direction = now - seat.movedAt < MOVE_LEASE_MS ? seat.movement.horizontal : 0
      const ordered = actions.filter(action => action.kind === 'racket')
        .sort((a, b) => priority.indexOf(a.technique!) - priority.indexOf(b.technique!))
      const jump = ordered.some(action => action.technique === 'jump')
      const swing = ordered.find(action => action.technique !== 'jump')
      for (const action of actions) this.confirm(seat, action, { ok: true })
      const ultimate = actions.find(action => action.kind === 'ultimate')
      return { direction, jump, technique: swing?.technique, aim: swing?.aim,
        ultimate: ultimate && (ultimate.aim ?? 0), emote: actions.find(action => action.kind === 'emote')?.emote }
    }
    const previous = state.phase
    const previousEvent = state.event
    stepSmash(state, { 1: input(1), 2: input(2) })
    if (state.phase === 'between' || state.phase === 'finished') {
      this.transition('results', now)
      this.broadcast(now)
    } else if (previous !== state.phase || state.event !== previousEvent) {
      this.broadcast(now)
    } else if (state.tick % 3 === 0) this.broadcast(now, true)
  }
}
