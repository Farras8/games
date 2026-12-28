import type { PlayerId } from '../../sim/model'
import { DEFAULT_RULES, EMOTES, type Aim, type Difficulty, type SmashRules, type Ultimate } from './rules'

export const SMASH_HZ = 60
export const NET = 1.55
export const BASELINE = 6
export const ATHLETES = [1, 2] as const
export const SHOTS = ['hit', 'lob', 'drop', 'smash'] as const
export type Shot = typeof SHOTS[number]
export type Stroke = Shot | 'dive' | 'block' | 'feed'
export type Technique = Shot | 'dive' | 'jump'
export type Training = 'serve' | 'rally' | 'smash' | 'free' | 'aim' | 'block' | 'ultimate'
export type SmashFormat = 'classic' | 'series' | 'point'
export type SmashInput = { direction: number, technique?: Technique, aim?: Aim, jump?: boolean, speed?: number,
  ultimate?: Aim, emote?: number }
export const opponents = (player: PlayerId): PlayerId => player === 1 ? 2 : 1
const side = (player: PlayerId) => player === 1 ? -1 : 1
const clamp = (number: number, min: number, max: number) => Math.min(max, Math.max(min, number))
const moveToward = (from: number, to: number, by: number) => from + clamp(to - from, -by, by)

type Flight = { start: number, duration: number, x: number, y: number, target: number, arc: number, effect?: Ultimate }
type Point = { x: number, y: number }
type Athlete = Point & {
  vx: number, jumpAge: number, diveAge: number, diveDirection: number, recovery: number,
  stamina: number, spentAt: number, pending: { shot: Shot, until: number, at: number, aim: Aim } | null,
  meter: number, armedAt: number | null, used: boolean, slowUntil: number, dashUntil: number, dashDirection: Aim,
  emote: { index: number, at: number } | null,
}
type Counters = { perfect: number, saves: number, smashes: number, smashPoints: number, blocks: number,
  direct: Record<Shot, number>, longWin: boolean }
type Feedback = { player: PlayerId, text: string, at: number }
export type Score = Record<PlayerId, number>
export type SmashState = {
  format: SmashFormat, phase: 'serve' | 'rally' | 'point' | 'between' | 'finished', tick: number, until: number,
  firstServer: PlayerId, server: PlayerId, game: number, rally: number, hits: number, longest: number,
  score: Score, wins: Score, games: Score[], players: Record<PlayerId, Athlete>, stats: Record<PlayerId, Counters>,
  shuttle: Point, flight: Flight | null, last: { player: PlayerId, shot: Stroke } | null, winner: PlayerId | null,
  feedback: Feedback | null, feedbackByPlayer: Record<PlayerId, Feedback | null>,
  point: { player: PlayerId, reason: 'net' | 'out' | 'in', x: number } | null,
  rules: SmashRules, event: number, served: boolean, pointRun: { player: PlayerId, count: number } | null,
  team: { remaining: number, chances: number, total: number, streak: number, best: number,
    contribution: Score, countedHit: number, won: boolean } | null,
}

const score = (): Score => ({ 1: 0, 2: 0 })
const counters = (): Counters => ({ perfect: 0, saves: 0, smashes: 0, smashPoints: 0, blocks: 0,
  direct: { hit: 0, lob: 0, drop: 0, smash: 0 }, longWin: false })
const athlete = (id: PlayerId, server: PlayerId): Athlete => ({
  x: side(id) * (id === server ? 2.4 : 3), y: 0, vx: 0, jumpAge: 0, diveAge: 0,
  diveDirection: 0, recovery: 0, stamina: 100, spentAt: -60, pending: null,
  meter: 0, armedAt: null, used: false, slowUntil: 0, dashUntil: 0, dashDirection: 0, emote: null,
})
const athletes = (server: PlayerId) => ({ 1: athlete(1, server), 2: athlete(2, server) })

export function createSmash(format: SmashFormat = 'classic', server: PlayerId = 1, rules = DEFAULT_RULES): SmashState {
  if (rules.mode === 'team') server = 1
  const state: SmashState = {
    format, phase: 'serve', tick: 0, until: 300, firstServer: server, server, game: 1, rally: 1,
    hits: 0, longest: 0, score: score(), wins: score(), games: [], players: athletes(server),
    stats: { 1: counters(), 2: counters() }, shuttle: { x: 0, y: 0 }, flight: null,
    last: null, winner: null, feedback: null, feedbackByPlayer: { 1: null, 2: null }, point: null,
    rules: { ...rules, ultimates: { ...rules.ultimates } }, event: 0, served: false, pointRun: null,
    team: rules.mode === 'team' ? { remaining: 3600, chances: 3, total: 0, streak: 0, best: 0,
      contribution: score(), countedHit: 0, won: false } : null,
  }
  holdShuttle(state)
  return state
}

function holdShuttle(state: SmashState) {
  state.shuttle = { x: state.players[state.server].x - side(state.server) * .37, y: 1.08 }
}

export function prepareServe(state: SmashState, server: PlayerId, newGame = false) {
  state.rally += 1
  state.server = server
  state.phase = 'serve'
  state.until = state.tick + 300
  const previous = state.players
  state.players = athletes(server)
  for (const id of ATHLETES) {
    state.players[id].meter = newGame ? 0 : previous[id].meter
    state.players[id].emote = previous[id].emote
  }
  if (state.team) state.team.countedHit = 0
  state.point = state.flight = state.last = null
  state.hits = 0
  holdShuttle(state)
}

export function continueSmash(state: SmashState) {
  if (state.phase !== 'between') return
  state.game += 1
  state.score = score()
  state.pointRun = null
  prepareServe(state, state.game % 2 ? state.firstServer : opponents(state.firstServer), true)
}

export function clearSmashInput(state: SmashState) {
  for (const id of ATHLETES) {
    state.players[id].pending = null
    state.players[id].vx = 0
  }
}

export function winningPoint(own: number, other: number, format: SmashFormat) {
  return format === 'point' || own >= 10 || (own >= 7 && own - other >= 2)
}

const SHOT_FLIGHT: Record<Stroke, { target: number, time: number, arc: number }> = {
  hit: { target: 3.4, time: .85, arc: 2.2 },
  lob: { target: 5.45, time: 1.35, arc: 4.15 },
  drop: { target: .95, time: .75, arc: 1.48 },
  smash: { target: 3.8, time: .48, arc: 0 },
  dive: { target: 3, time: 1.12, arc: 3.1 },
  block: { target: 1.25, time: .72, arc: 1.5 },
  feed: { target: 3, time: 1.2, arc: 3.3 },
}

const TARGETS: Record<Shot, [number, number, number]> = {
  hit: [2.4, 3.4, 4.4], lob: [4.65, 5.45, 5.7], drop: [.7, .95, 1.45], smash: [2.6, 3.8, 5],
}
const SMASH_HEIGHT = 1.95
const SMASH_COST = 30
export const PRACTICE_SMASH_POSITION = -2.1
const PRACTICE_SMASH_TARGET = -3.35
const shotDistance = (shot: Shot, id: PlayerId, aim: Aim) => TARGETS[shot][1 + aim * side(id)]
const isShot = (stroke: Stroke): stroke is Shot => (SHOTS as readonly string[]).includes(stroke)
const hazards = (state: SmashState) => state.rules.mode === 'chaos' && state.rules.hazards
export const beachWind = (state: SmashState) => (Math.floor((state.rally - 1) / 2) % 2 ? -1 : 1)
  * (state.game % 2 ? 1 : -1)
export const hotZone = (state: SmashState) => state.rally % 2 ? 1.5 : 4.5

function feedback(state: SmashState, player: PlayerId, text: string) {
  const value = { player, text, at: state.tick }
  state.feedback = value
  state.feedbackByPlayer[player] = value
}

function flightAt(flight: Flight, t: number): Point {
  if (t === 1) return { x: flight.target, y: 0 }
  return {
    x: flight.x + (flight.target - flight.x) * (t * (1.16 - .16 * t)),
    y: flight.y * (1 - t) + flight.arc * 4 * t * (1 - t)
      + (flight.effect === 'tornado' && t > .5 ? .45 * Math.sin(Math.PI * (t - .5) * 2) : 0),
  }
}

function timeAtNet(fromX: number, targetX: number) {
  const ratio = Math.abs(fromX / (targetX - fromX))
  return (1.16 - Math.sqrt(1.16 * 1.16 - .64 * ratio)) / .32
}

function smashProblem(from: Point, target: number, stamina: number) {
  if (stamina < SMASH_COST) return 'Stamina rendah'
  if (from.y < SMASH_HEIGHT) return 'Kok terlalu rendah untuk Smash'
  if (from.y * (1 - timeAtNet(from.x, target)) <= NET) return 'Dekati net untuk Smash'
  return ''
}

export function canSmashNow(state: SmashState, id: PlayerId, aim: Aim = 0) {
  if (state.phase !== 'rally' || state.team || state.last?.player !== opponents(id)) return false
  const player = state.players[id]
  const shuttle = state.shuttle
  const height = shuttle.y - player.y
  const target = -side(id) * shotDistance('smash', id, state.rules.mode === 'classic' ? 0 : aim)
  return !player.recovery && !player.diveAge && !player.pending && shuttle.x * side(id) > 0
    && Math.abs(shuttle.x - player.x) <= .95 && height >= .3 && height <= 2.15
    && !smashProblem(shuttle, target, player.stamina)
}

export function smashPracticePrompt(state: SmashState) {
  if (state.phase === 'serve') return 'Bersiap di tanda lantai'
  if (state.phase === 'point') return state.last?.player === 1 && state.last.shot === 'smash'
    ? 'Smash berhasil!' : 'Ikuti petunjuk pada umpan berikutnya'
  if (state.phase !== 'rally' || !state.flight) return ''
  if (state.last?.player === 1) return state.last.shot === 'smash' ? 'Smash berhasil!' : state.feedbackByPlayer[1]?.text ?? ''
  if (canSmashNow(state, 1)) return 'Tekan Smash!'
  const player = state.players[1]
  const progress = (state.tick - state.flight.start) / state.flight.duration
  if (Math.abs(player.x - PRACTICE_SMASH_POSITION) > .65 && !player.jumpAge) return 'Dekati tanda lantai'
  if (!player.jumpAge && progress >= .53 && progress <= .72) return 'Lompat sekarang!'
  if (progress > .76 && state.shuttle.y < SMASH_HEIGHT) return 'Kok terlalu rendah'
  return player.jumpAge ? 'Tunggu kok dekat raket' : 'Tunggu umpan turun'
}

function sendShuttle(state: SmashState, id: PlayerId, choice: Stroke, perfect = false, serving = false,
  aim: Aim = 0, pressedAt = state.tick, needsGuard = false) {
  const player = state.players[id]
  const from = state.shuttle
  let stroke = choice
  let note = perfect ? 'Perfect' : 'Good'
  const advanced = state.rules.mode !== 'classic'
  const previousEffect = state.flight?.effect
  const armed = player.armedAt !== null && player.armedAt < pressedAt ? state.rules.ultimates[id] : null
  const plan = (shot: Stroke, direction: Aim, effect?: Ultimate): Flight => {
    const preset = SHOT_FLIGHT[shot]
    let target = preset.target
    if (advanced && !serving && isShot(shot)) target = shotDistance(shot, id, direction)
    if (serving && shot === 'hit') target = 2.6
    else if (shot === 'lob' && perfect) target = advanced ? Math.min(5.9, target + .3) : 5.75
    else if (shot === 'lob' && Math.abs(from.x - player.x) > .85 && !serving) target = 6.2
    else if (shot === 'drop' && perfect) target = advanced ? Math.max(.55, target - .25) : .7
    const long = target > BASELINE
    target *= -side(id)
    if (hazards(state) && state.rules.arena === 'sunset' && shot === 'lob' && !serving && !long) {
      target = -side(id) * Math.min(BASELINE, Math.abs(target + .25 * beachWind(state)))
    }
    const length = Math.abs(from.x - target)
    const rawDuration = 60 * preset.time * clamp(length / 5, .7, 1.35)
      * (perfect && (shot === 'hit' || shot === 'smash') ? .9 : 1) * (effect === 'fire' ? .85 : 1)
    const duration = Math.max(24, Math.round(shot === 'block' || shot === 'feed' ? 60 * preset.time : rawDuration))
      + (effect === 'tornado' ? 6 : 0)
    const atNet = timeAtNet(from.x, target)
    const minimumArc = (NET + .11 - from.y * (1 - atNet)) / Math.max(.0001, 4 * atNet * (1 - atNet))
    return { ...from, target, duration, start: state.tick, effect,
      arc: Math.max(preset.arc, shot === 'smash' ? 0 : Math.min(5, minimumArc)) }
  }
  let successful = true
  if (state.team && choice === 'smash') stroke = 'feed'
  if (advanced && !state.team && choice === 'hit' && perfect && state.last?.shot === 'smash') {
    stroke = 'block'
    note = 'Blok!'
  }
  let flight = plan(stroke, aim)
  if (stroke === 'smash') {
    const problem = smashProblem(from, flight.target, player.stamina)
    if (problem) {
      if (needsGuard) return false
      note = problem
      stroke = 'hit'
      perfect = false
      successful = false
      flight = plan(stroke, 0)
    } else spend(state, player, SMASH_COST)
  } else if (choice === 'drop' && from.y < 1.15) {
    if (needsGuard) return false
    stroke = 'hit'
    perfect = false
    successful = false
    flight = plan(stroke, 0)
    note = 'Kok terlalu rendah untuk Drop'
  }
  if (previousEffect === 'ice') player.slowUntil = state.tick + 48
  if (!serving && successful && isShot(stroke) && armed
    && (armed === 'ice' || armed === 'ghost' || armed === 'guard'
      || (armed === 'fire' && stroke === 'smash') || (armed === 'tornado' && stroke === 'lob'))) {
    flight = plan(stroke, aim, armed)
    useUltimate(state, player)
  }
  if (state.rules.mode === 'chaos' && !serving) player.meter = Math.min(100, player.meter + 15 + (perfect ? 5 : 0))
  if (perfect) state.stats[id].perfect += 1
  if (stroke === 'dive') state.stats[id].saves += 1
  if (stroke === 'smash') state.stats[id].smashes += 1
  if (stroke === 'block') state.stats[id].blocks += 1
  state.last = { player: id, shot: stroke }
  state.flight = flight
  state.phase = 'rally'
  state.served = true
  state.hits += 1
  state.longest = Math.max(state.longest, state.hits)
  feedback(state, id, serving ? 'Servis' : stroke === 'dive' ? 'Terselamatkan' :
    Math.abs(flight.target) > BASELINE ? 'Terlalu jauh' : note)
  return true
}

function award(state: SmashState, reason: 'net' | 'out' | 'in', x: number) {
  const last = state.last!
  const id = reason === 'in' ? (x < 0 ? 2 : 1) : opponents(last.player)
  if (state.team) {
    state.team.chances -= 1
    state.team.streak = 0
  } else {
    state.score[id] += 1
    state.pointRun = { player: id, count: state.pointRun?.player === id ? state.pointRun.count + 1 : 1 }
    if (state.hits >= 4) state.stats[id].longWin = true
    if (reason === 'in' && last.player === id && state.hits > 1 && isShot(last.shot)) state.stats[id].direct[last.shot] += 1
  }
  if (reason === 'in' && last.shot === 'smash' && last.player === id) state.stats[id].smashPoints += 1
  state.phase = 'point'
  state.point = { player: id, reason, x }
  state.flight = null
  state.until = state.tick + 72
  clearSmashInput(state)
  for (const athlete of Object.values(state.players)) {
    athlete.armedAt = null
    athlete.slowUntil = athlete.dashUntil = 0
  }
}

function finishPoint(state: SmashState, training?: Training) {
  const id = state.point!.player
  if (state.team) {
    prepareServe(state, opponents(state.server))
    return
  }
  if (training === 'aim' || training === 'block' || training === 'ultimate') {
    prepareServe(state, 2)
    return
  }
  if (!training && winningPoint(state.score[id], state.score[opponents(id)], state.format)) {
    state.games.push({ ...state.score })
    state.wins[id] += 1
    if (state.format !== 'series' || state.wins[id] >= 2) {
      state.phase = 'finished'
      state.winner = id
    } else state.phase = 'between'
    return
  }
  prepareServe(state, training === 'serve' ? 1 : training === 'smash' ? 2 : id)
  if (training === 'smash') state.players[1].x = PRACTICE_SMASH_POSITION
}

function spend(state: SmashState, player: Athlete, amount: number) {
  player.stamina -= amount
  player.spentAt = state.tick
}

function useUltimate(state: SmashState, player: Athlete) {
  player.meter -= 100
  player.used = true
  player.armedAt = null
  state.event += 1
}

function applyExtras(state: SmashState, id: PlayerId, input: SmashInput) {
  const player = state.players[id]
  if (input.emote !== undefined && EMOTES[input.emote]
    && (!player.emote || state.tick - player.emote.at >= 120)) {
    player.emote = { index: input.emote, at: state.tick }
    state.event += 1
  }
  if (state.phase !== 'rally' || state.rules.mode !== 'chaos' || input.ultimate === undefined
    || player.used || player.meter < 100) return
  if (state.rules.ultimates[id] !== 'dash') {
    player.armedAt = player.armedAt === null ? state.tick : null
    state.event += 1
    return
  }
  const direction = input.ultimate
  const destination = side(id) * clamp((player.x + direction * 1.2) * side(id), .35, 5.95)
  if (player.jumpAge || player.diveAge || player.recovery || Math.abs(destination - player.x) < .001) return
  player.dashDirection = direction
  player.dashUntil = state.tick + 9
  useUltimate(state, player)
}

function movePlayer(state: SmashState, id: PlayerId, input: SmashInput) {
  const player = state.players[id]
  const hot = hazards(state) && state.rules.arena === 'volcano' && Math.abs(Math.abs(player.x) - hotZone(state)) <= .5
  if (state.tick - player.spentAt >= 45) player.stamina = Math.min(100, player.stamina + (hot ? .125 : .25))
  if (player.recovery > 0) player.recovery -= 1
  const dashing = player.dashUntil > state.tick
  if ((input.technique === 'jump' || input.jump) && !dashing && !player.jumpAge && !player.diveAge && !player.recovery && player.stamina >= 10) {
    player.jumpAge = 1
    spend(state, player, 10)
  }
  if (input.technique === 'dive' && !dashing && !player.diveAge && !player.jumpAge && !player.recovery
    && player.stamina >= 35 && state.shuttle.x * side(id) > 0 && state.shuttle.y <= 1.5) {
    spend(state, player, 35)
    player.diveDirection = Math.sign(state.shuttle.x - player.x) || -side(id)
    player.diveAge = 1
    player.pending = null
  }
  if (player.jumpAge) {
    const t = player.jumpAge / 39
    player.y = 3.8 * t * (1 - t)
    player.jumpAge = t >= 1 ? 0 : player.jumpAge + 1
  }
  if (dashing) player.vx = 8 * player.dashDirection
  else if (player.diveAge) {
    player.vx = 5.8 * player.diveDirection
    player.diveAge += 1
    if (player.diveAge > 15) {
      player.diveAge = 0
      player.recovery = 27
    }
  } else {
    const limit = 4.8 * (input.speed ?? 1) * (player.slowUntil > state.tick ? .85 : 1)
    const skating = hazards(state) && state.rules.arena === 'frozen' && !input.direction
    if (player.dashUntil === state.tick) player.vx = 0
    player.vx = moveToward(player.vx, input.direction * limit * (player.recovery > 12 ? .5 : 1),
      player.jumpAge ? .14 : skating ? .405 : .54)
  }
  player.x = side(id) * clamp((player.x + player.vx / 60) * side(id), .35, 5.95)
  if (input.technique && input.technique !== 'jump' && input.technique !== 'dive'
    && !player.pending && !player.recovery && !player.diveAge) {
    player.pending = { shot: input.technique, until: state.tick + 6, at: state.tick, aim: input.aim ?? 0 }
  }
}

export function stepSmash(state: SmashState, input: Record<PlayerId, SmashInput>, training?: Training) {
  if (state.phase === 'between' || state.phase === 'finished') return
  const timed = state.served && state.phase !== 'point' ? state.team : null
  advanceSmash(state, input, training)
  if (timed) timed.remaining = Math.max(0, timed.remaining - 1)
  const team = state.team
  if (team && (team.total >= 20 || !team.chances || !team.remaining)) {
    team.won = team.total >= 20
    state.phase = 'finished'
    clearSmashInput(state)
  }
}

function advanceSmash(state: SmashState, input: Record<PlayerId, SmashInput>, training?: Training) {
  state.tick += 1
  if (state.phase === 'point') {
    if (state.tick >= state.until) finishPoint(state, training)
    return
  }
  for (const id of ATHLETES) applyExtras(state, id, input[id])
  if (state.phase === 'serve') {
    if (state.server === 2 && (training === 'block' || training === 'aim' || training === 'ultimate' || training === 'smash')) {
      if (state.until - state.tick === 255) {
        const bot = state.players[2]
        const smash = training === 'block'
        bot.x = 2.3
        state.shuttle = { x: 2.12, y: smash ? 3.8 : 1.7 }
        if (training === 'ultimate') state.players[1].meter = 100
        if (training === 'smash') state.players[1].x = PRACTICE_SMASH_POSITION
        sendShuttle(state, 2, smash ? 'smash' : training === 'smash' ? 'lob' : 'hit', false, !smash)
        if (smash && state.flight) state.flight.target = -[3.4, 3.1, 3.7, 2.8, 4][(state.rally - 1) % 5]
        if (training === 'smash' && state.flight) {
          state.flight = { ...state.flight, target: PRACTICE_SMASH_TARGET, duration: 160, arc: 2.65 }
        }
      }
      return
    }
    const choice = input[state.server].technique
    for (const id of ATHLETES) {
      if (input[id].technique === 'smash' && !state.team) {
        feedback(state, id, id === state.server ? 'Servis pakai Pukul atau Lob' : 'Tunggu servis lawan')
      }
    }
    if (choice === 'hit' || choice === 'lob' || state.tick >= state.until) {
      sendShuttle(state, state.server, choice === 'lob' ? 'lob' : 'hit', false, true)
    }
    return
  }
  for (const id of ATHLETES) movePlayer(state, id, input[id])
  const flight = state.flight!
  const receive = opponents(state.last!.player)
  const player = state.players[receive]
  const pending = player.pending
  const start = clamp((state.tick - flight.start - 1) / flight.duration, 0, 1)
  const end = Math.min(1, start + 1 / flight.duration)
  let previous = flightAt(flight, start)
  // Check the swept path in order. The maximum gap is smaller than the net and contact tolerances.
  for (let part = 0; part <= 8; part += 1) {
    const t = start + (end - start) * part / 8
    const at = flightAt(flight, t)
    state.shuttle = at
    if (previous.x * side(receive) < 0 && at.x * side(receive) >= 0) {
      const ratio = -previous.x / (at.x - previous.x)
      const height = previous.y + ratio * (at.y - previous.y)
      if (height <= NET) {
        state.shuttle = { x: 0, y: height }
        award(state, 'net', 0)
        return
      }
      const team = state.team
      if (team && state.hits > 1 && team.countedHit !== state.hits) {
        team.countedHit = state.hits
        team.total += 1
        team.streak += 1
        team.best = Math.max(team.best, team.streak)
        team.contribution[state.last!.player] += 1
        if (team.total >= 20) return
      }
    }
    if (t >= 1) {
      award(state, Math.abs(at.x) > BASELINE ? 'out' : 'in', at.x)
      return
    }
    const dx = Math.abs(at.x - player.x)
    const height = at.y - player.y
    const guard = state.rules.mode === 'chaos' && state.rules.ultimates[receive] === 'guard'
      && player.armedAt !== null && pending && player.armedAt < pending.at
    if (at.x * side(receive) > 0 && dx <= (guard ? 1.2 : .95)) {
      if (dx <= .95 && player.diveAge && height >= .1 && height <= 1.1) {
        player.diveAge = 0
        player.recovery = 27
        sendShuttle(state, receive, 'dive')
        return
      }
      if (pending && height >= .3 && height <= 2.15) {
        const returned = sendShuttle(state, receive, pending.shot, pending.at === state.tick && part === 0 && dx <= .30,
          false, pending.aim, pending.at, dx > .95)
        if (returned) {
          player.pending = null
          player.recovery = pending.shot === 'smash' ? 19 : 11
          return
        }
      }
    }
    previous = at
  }
  for (const id of ATHLETES) {
    const player = state.players[id]
    if (player.pending && state.tick >= player.pending.until) {
      const shot = player.pending.shot
      player.pending = null
      player.recovery = 11
      const tooEarly = state.last?.player !== id && Math.abs(state.shuttle.x - player.x) <= 1.2 && state.shuttle.y - player.y > 2.15
      const miss = shot === 'smash' && !state.team
        ? tooEarly ? 'Lompat atau tunggu kok turun' : 'Smash di luar jangkauan'
        : state.rules.mode === 'classic' ? 'Meleset' : tooEarly ? 'Terlalu awal' : 'Di luar jangkauan'
      feedback(state, id, miss)
    }
  }
}

export function smashBot(state: SmashState, training: Training, difficulty: Difficulty = 'normal', rival = -1): SmashInput {
  const speed = { relaxed: .7, normal: .8, hard: 1 }[difficulty]
  const reaction = { relaxed: 21, normal: 15, hard: 9 }[difficulty]
  const idle = { direction: 0, speed }
  if (training === 'aim' || training === 'block' || training === 'ultimate' || training === 'smash') return idle
  if (state.phase === 'serve' && state.server === 2 && state.until - state.tick <= 255) {
    return { ...idle, technique: state.rally % 2 === 0 ? 'lob' : 'hit' }
  }
  if (state.phase !== 'rally' || !state.flight || state.last?.player === 2) return idle
  const player = state.players[2]
  const flight = state.flight
  const target = Math.min(5.8, flight.target)
  const direction = Math.abs(target - player.x) > .12 ? Math.sign(target - player.x) : 0
  if (state.tick - flight.start < reaction) return idle
  const incoming = flightAt(flight, Math.min(.999, (state.tick - flight.start + 5) / flight.duration))
  const inReach = incoming.x > 0 && Math.abs(player.x - incoming.x) <= .88
  const y = incoming.y - player.y
  let technique: Technique | undefined = inReach && y >= .3 && y <= 2.15
    ? (training === 'free' && state.hits % 2 === 0 ? 'lob' : 'hit')
    : undefined
  if (state.rules.mode === 'duel' && difficulty !== 'relaxed' && technique) {
    if (difficulty === 'hard' && state.last?.shot === 'smash') {
      const current = state.shuttle
      technique = Math.abs(current.x - player.x) <= .26 && current.x > 0 && current.y - player.y >= .3
        && current.y - player.y <= 2.15 ? 'hit' : undefined
    } else if (incoming.y >= 1.95 && player.stamina >= 30 && (rival >= 3 || state.hits % 3 === 0)) technique = 'smash'
    else technique = Math.abs(state.players[1].x) > 3.1 ? 'drop' : 'lob'
  }
  if (difficulty === 'hard' && !technique && player.stamina >= 35 && incoming.x > 0 && incoming.y < .65
    && Math.abs(player.x - incoming.x) < 1.45) technique = 'dive'
  const hold = rival === 1 ? Math.max(3.5, target) : rival === 2 ? Math.min(2.5, target) : target
  const aim = rival === 4 && state.pointRun?.player === 1 && state.pointRun.count >= 2 ? -1
    : state.rules.mode === 'duel' && difficulty !== 'relaxed' ? (Math.abs(state.players[1].x) > 3.1 ? -1 : 1) : 0
  return { direction: rival === 1 || rival === 2 ? (Math.abs(hold - player.x) > .12 ? Math.sign(hold - player.x) : 0) : direction,
    technique, speed, aim }
}

export function smashDemo(state: SmashState, training: 'aim' | 'block'): SmashInput {
  const player = state.players[1]
  const { x, y } = state.shuttle
  const shouldSwing = state.phase === 'rally' && state.last?.player === 2 && x < 0
    && Math.abs(x - player.x) <= .29 && y >= .3 && y <= 2.15
  return { direction: 0, technique: shouldSwing ? 'hit' : undefined, aim: training === 'aim' ? 1 : 0 }
}
