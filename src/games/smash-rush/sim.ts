import type { PlayerId } from '../../sim/model'

export const SMASH_HZ = 60
export const NET = 1.55
export const BASELINE = 6
export const ATHLETES = [1, 2] as const
export const SHOTS = ['hit', 'lob', 'drop', 'smash'] as const
export type Shot = typeof SHOTS[number]
export type Stroke = Shot | 'dive'
export type Technique = Stroke | 'jump'
export type Training = 'serve' | 'rally' | 'smash' | 'free'
export type SmashFormat = 'classic' | 'series' | 'point'
export type SmashInput = { direction: number, technique?: Technique, jump?: boolean, speed?: number }
export const opponents = (player: PlayerId): PlayerId => player === 1 ? 2 : 1
const side = (player: PlayerId) => player === 1 ? -1 : 1
const clamp = (number: number, min: number, max: number) => Math.min(max, Math.max(min, number))
const moveToward = (from: number, to: number, by: number) => from + clamp(to - from, -by, by)

type Flight = { start: number, duration: number, x: number, y: number, target: number, arc: number }
type Point = { x: number, y: number }
type Athlete = Point & {
  vx: number, jumpAge: number, diveAge: number, diveDirection: number, recovery: number,
  stamina: number, spentAt: number, pending: { shot: Shot, until: number, at: number } | null,
}
type Counters = { perfect: number, saves: number, smashes: number, smashPoints: number }
export type Score = Record<PlayerId, number>
export type SmashState = {
  format: SmashFormat, phase: 'serve' | 'rally' | 'point' | 'between' | 'finished', tick: number, until: number,
  firstServer: PlayerId, server: PlayerId, game: number, rally: number, hits: number, longest: number,
  score: Score, wins: Score, games: Score[], players: Record<PlayerId, Athlete>, stats: Record<PlayerId, Counters>,
  shuttle: Point, flight: Flight | null, last: { player: PlayerId, shot: Stroke } | null, winner: PlayerId | null,
  feedback: { player: PlayerId, text: string, at: number } | null,
  point: { player: PlayerId, reason: 'net' | 'out' | 'in', x: number } | null,
}

const score = (): Score => ({ 1: 0, 2: 0 })
const counters = (): Counters => ({ perfect: 0, saves: 0, smashes: 0, smashPoints: 0 })
const athlete = (id: PlayerId, server: PlayerId): Athlete => ({
  x: side(id) * (id === server ? 2.4 : 3), y: 0, vx: 0, jumpAge: 0, diveAge: 0,
  diveDirection: 0, recovery: 0, stamina: 100, spentAt: -60, pending: null,
})
const athletes = (server: PlayerId) => ({ 1: athlete(1, server), 2: athlete(2, server) })

export function createSmash(format: SmashFormat = 'classic', server: PlayerId = 1): SmashState {
  const state: SmashState = {
    format, phase: 'serve', tick: 0, until: 300, firstServer: server, server, game: 1, rally: 1,
    hits: 0, longest: 0, score: score(), wins: score(), games: [], players: athletes(server),
    stats: { 1: counters(), 2: counters() }, shuttle: { x: 0, y: 0 }, flight: null,
    last: null, winner: null, feedback: null, point: null,
  }
  holdShuttle(state)
  return state
}

function holdShuttle(state: SmashState) {
  state.shuttle = { x: state.players[state.server].x - side(state.server) * .37, y: 1.08 }
}

function prepareServe(state: SmashState, server: PlayerId) {
  state.rally += 1
  state.server = server
  state.phase = 'serve'
  state.until = state.tick + 300
  state.players = athletes(server)
  state.point = state.flight = state.last = null
  state.hits = 0
  holdShuttle(state)
}

export function continueSmash(state: SmashState) {
  if (state.phase !== 'between') return
  state.game += 1
  state.score = score()
  prepareServe(state, state.game % 2 ? state.firstServer : opponents(state.firstServer))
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
}

function flightAt(flight: Flight, t: number): Point {
  return {
    x: flight.x + (flight.target - flight.x) * (t * (1.16 - .16 * t)),
    y: flight.y * (1 - t) + flight.arc * 4 * t * (1 - t),
  }
}

function sendShuttle(state: SmashState, id: PlayerId, choice: Stroke, perfect = false, serving = false) {
  const player = state.players[id]
  const from = state.shuttle
  let stroke = choice
  let note = perfect ? 'Perfect' : 'Good'
  const plan = (shot: Stroke): Flight => {
    const preset = SHOT_FLIGHT[shot]
    let target = preset.target
    if (serving && shot === 'hit') target = 2.6
    else if (shot === 'lob' && perfect) target = 5.75
    else if (shot === 'lob' && Math.abs(from.x - player.x) > .85 && !serving) target = 6.2
    else if (shot === 'drop' && perfect) target = .7
    target *= -side(id)
    const length = Math.abs(from.x - target)
    const duration = Math.max(24, Math.round(60 * preset.time * clamp(length / 5, .7, 1.35)
      * (perfect && (shot === 'hit' || shot === 'smash') ? .9 : 1)))
    const ratio = Math.abs(from.x / (target - from.x))
    const atNet = (1.16 - Math.sqrt(1.16 * 1.16 - .64 * ratio)) / .32
    const minimumArc = (NET + .11 - from.y * (1 - atNet)) / Math.max(.0001, 4 * atNet * (1 - atNet))
    return { ...from, target, duration, start: state.tick,
      arc: Math.max(preset.arc, shot === 'smash' ? 0 : Math.min(5, minimumArc)) }
  }
  let flight = plan(stroke)
  if (choice === 'smash') {
    const ratio = Math.abs(from.x / (flight.target - from.x))
    const netTime = (1.16 - Math.sqrt(1.16 * 1.16 - .64 * ratio)) / .32
    if (player.stamina < 30 || from.y < 1.95 || flightAt(flight, netTime).y <= NET) {
      note = player.stamina < 30 ? 'Stamina rendah' : 'Sudut smash terlalu rendah'
      stroke = 'hit'
      perfect = false
      flight = plan(stroke)
    } else spend(state, player, 30)
  } else if (choice === 'drop' && from.y < 1.15) {
    stroke = 'hit'
    perfect = false
    flight = plan(stroke)
    note = 'Kok terlalu rendah untuk Drop'
  }
  if (perfect) state.stats[id].perfect += 1
  if (stroke === 'dive') state.stats[id].saves += 1
  if (stroke === 'smash') state.stats[id].smashes += 1
  state.last = { player: id, shot: stroke }
  state.flight = flight
  state.phase = 'rally'
  state.hits += 1
  state.longest = Math.max(state.longest, state.hits)
  state.feedback = { player: id, text: serving ? 'Servis' : stroke === 'dive' ? 'Terselamatkan' :
    Math.abs(flight.target) > BASELINE ? 'Terlalu jauh' : note, at: state.tick }
}

function award(state: SmashState, reason: 'net' | 'out' | 'in', x: number) {
  const last = state.last!
  const id = reason === 'in' ? (x < 0 ? 2 : 1) : opponents(last.player)
  state.score[id] += 1
  if (reason === 'in' && last.shot === 'smash' && last.player === id) state.stats[id].smashPoints += 1
  state.phase = 'point'
  state.point = { player: id, reason, x }
  state.flight = null
  state.until = state.tick + 72
  clearSmashInput(state)
}

function finishPoint(state: SmashState, training?: Training) {
  const id = state.point!.player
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
}

function spend(state: SmashState, player: Athlete, amount: number) {
  player.stamina -= amount
  player.spentAt = state.tick
}

function movePlayer(state: SmashState, id: PlayerId, input: SmashInput) {
  const player = state.players[id]
  if (state.tick - player.spentAt >= 45) player.stamina = Math.min(100, player.stamina + .25)
  if (player.recovery > 0) player.recovery -= 1
  if ((input.technique === 'jump' || input.jump) && !player.jumpAge && !player.diveAge && !player.recovery && player.stamina >= 10) {
    player.jumpAge = 1
    spend(state, player, 10)
  }
  if (input.technique === 'dive' && !player.diveAge && !player.jumpAge && !player.recovery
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
  if (player.diveAge) {
    player.vx = 5.8 * player.diveDirection
    player.diveAge += 1
    if (player.diveAge > 15) {
      player.diveAge = 0
      player.recovery = 27
    }
  } else {
    const limit = 4.8 * (input.speed ?? 1)
    player.vx = moveToward(player.vx, input.direction * limit * (player.recovery > 12 ? .5 : 1), player.jumpAge ? .14 : .54)
  }
  player.x = side(id) * clamp((player.x + player.vx / 60) * side(id), .35, 5.95)
  if (input.technique && input.technique !== 'jump' && input.technique !== 'dive'
    && !player.pending && !player.recovery && !player.diveAge) {
    player.pending = { shot: input.technique, until: state.tick + 6, at: state.tick }
  }
}

export function stepSmash(state: SmashState, input: Record<PlayerId, SmashInput>, training?: Training) {
  if (state.phase === 'between' || state.phase === 'finished') return
  state.tick += 1
  if (state.phase === 'point') {
    if (state.tick >= state.until) finishPoint(state, training)
    return
  }
  if (state.phase === 'serve') {
    const choice = input[state.server].technique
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
    }
    if (t >= 1) {
      award(state, Math.abs(at.x) > BASELINE ? 'out' : 'in', at.x)
      return
    }
    const dx = Math.abs(at.x - player.x)
    const height = at.y - player.y
    if (at.x * side(receive) > 0 && dx <= .95) {
      if (player.diveAge && height >= .1 && height <= 1.1) {
        player.diveAge = 0
        player.recovery = 27
        sendShuttle(state, receive, 'dive')
        return
      }
      if (pending && height >= .3 && height <= 2.15) {
        player.pending = null
        player.recovery = pending.shot === 'smash' ? 19 : 11
        sendShuttle(state, receive, pending.shot, pending.at === state.tick && part === 0 && dx <= .30)
        return
      }
    }
    previous = at
  }
  for (const id of ATHLETES) {
    const player = state.players[id]
    if (player.pending && state.tick >= player.pending.until) {
      player.pending = null
      player.recovery = 11
      state.feedback = { player: id, text: 'Meleset', at: state.tick }
    }
  }
}

export function smashBot(state: SmashState, training: Training): SmashInput {
  const idle = { direction: 0, speed: .8 }
  if (state.phase === 'serve' && state.server === 2 && state.until - state.tick <= 255) {
    return { ...idle, technique: training === 'smash' || state.rally % 2 === 0 ? 'lob' : 'hit' }
  }
  if (state.phase !== 'rally' || !state.flight || state.last?.player === 2) return idle
  const player = state.players[2]
  const flight = state.flight
  const target = Math.min(5.8, flight.target)
  const direction = Math.abs(target - player.x) > .12 ? Math.sign(target - player.x) : 0
  if (state.tick - flight.start < 15) return idle
  const incoming = flightAt(flight, Math.min(.999, (state.tick - flight.start + 5) / flight.duration))
  const inReach = incoming.x > 0 && Math.abs(player.x - incoming.x) <= .88
  const y = incoming.y - player.y
  const technique = inReach && y >= .3 && y <= 2.15
    ? (training === 'smash' || (training === 'free' && state.hits % 2 === 0) ? 'lob' : 'hit')
    : undefined
  return { direction, technique, speed: .8 }
}
