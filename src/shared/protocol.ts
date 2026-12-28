import type { ActionHint } from '../sim/interaction'
import type { result } from '../sim/match'
import type { Controls, MatchEvent, MatchState, PlayerId } from '../sim/model'
import type { Challenge, Profile, Settings } from '../sim/catalog'
import type { Series } from '../sim/series'
import type { SmashFormat, SmashState, Technique } from '../games/smash-rush/sim'
import type { Aim, Arena, SmashMode, Ultimate } from '../games/smash-rush/rules'

import type { GameId } from './game-catalog'
export { ROOM_ALPHABET, ROOM_CODE } from './game-catalog'

export const PROTOCOL = 6
export const RECOVERY_MS = 30_000
export const MOVE_LEASE_MS = 300

export type Phase = 'lobby' | 'countdown' | 'playing' | 'paused' | 'results'
export type Direction = Pick<Controls, 'horizontal' | 'vertical'>
export type Availability = 'ready' | 'rotate' | 'window' | 'guide' | 'hidden' | 'practice'
export type PauseReason = 'manual' | Exclude<Availability, 'ready'> | 'disconnect'
export type SeatStatus = { connected: boolean, vote: boolean, available: Availability, until: number | null }
export type GameScope = { gameId: GameId, gameEpoch: number }
export type RoomGameProposal = {
  id: string
  destination: GameId
  by: PlayerId
  stage: 'confirm' | 'load'
  deadline: number
  loaded: Record<PlayerId, boolean>
}
export type RoomState = {
  id: string
  code: string
  revision: number
  phase: Phase
  seats: Record<PlayerId, SeatStatus | null>
  round: number
  pause: { by: PlayerId, reason: PauseReason } | null
  countdown: number
  serverTime: number
  settings: Settings
  profiles: Record<PlayerId, Profile>
  challenge: Challenge | null
  series: Series
  endVotes: Record<PlayerId, boolean>
  abandonVotes: Record<PlayerId, boolean>
  voyageRules?: boolean
  gameProposal: RoomGameProposal | null
  gameNotice: string
} & GameScope
export type Snapshot = RoomState & {
  generation: number
  movement: Record<PlayerId, Direction & { sequence: number }>
  match: MatchState
  outcome: ReturnType<typeof result> | null
  smash?: SmashState
  smashLobby?: { challenge: Challenge | null, editVotes: Record<PlayerId, boolean> }
}
export type Session = { id: string, code: string, player: PlayerId, token: string }
export type Failure = { ok: false, message: string, code?: 'expired' | 'duplicate' }
export type Reply<T = void> = Failure | ({ ok: true } & (T extends void ? object : { value: T }))
export type Ack<T = void> = (response: Reply<T>) => void
export type Entry = { requestId: string, version: number }
export type InRoom = { id: string, round: number, phaseEpoch: number }
export type Vote = InRoom & { requestId: string, value: boolean }
export type Input = { id: string, round: number, generation: number } & GameScope
export type Move = Input & Direction & { sequence: number }
export type Action = Input & { actionId: string, kind: 'interact' | 'drop' | 'dash' | 'emote' | 'throw' | 'ultimate' | 'racket',
  target?: ActionHint | null, emote?: number, direction?: Direction, technique?: Technique, rally?: number, aim?: Aim }
export type LobbyChange =
  | { kind: 'settings', settings: Settings }
  | { kind: 'profile', profile: Profile }
  | { kind: 'challenge' }
  | { kind: 'challenge-vote', challengeId: number, revision: number, value: boolean }
  | { kind: 'rules' }
  | { kind: 'end-series' }
  | { kind: 'end-voyage' }
  | { kind: 'next-level' }
  | { kind: 'abandon-match' }
  | { kind: 'smash-format', format: SmashFormat }
  | { kind: 'smash-rules', format: SmashFormat, mode: SmashMode, arena: Arena, hazards: boolean }
  | { kind: 'smash-ultimate', ultimate: Ultimate }
  | { kind: 'smash-challenge', challengeId: number | null }
  | { kind: 'smash-challenge-vote', revision: number, value: boolean }
  | { kind: 'smash-edit', value: boolean }
export type ActionResult = Input & { actionId: string, tick: number, reply: Reply }

export interface ClientEvents {
  'room:create': (entry: Entry & { gameId?: GameId }, ack: Ack<Session>) => void
  'room:join': (entry: Entry & { code: string }, ack: Ack<Session>) => void
  'room:resume': (entry: Entry & { id: string, token: string }, ack: Ack<Session>) => void
  'room:ready': (vote: Vote, ack: Ack) => void
  'match:continue': (vote: Vote, ack: Ack) => void
  'match:rematch': (vote: Vote, ack: Ack) => void
  'room:availability': (presence: { id: string, available: Availability }) => void
  'room:configure': (change: InRoom & LobbyChange, ack: Ack) => void
  'room:propose-game': (request: InRoom & GameScope & { requestId: string, destination: GameId }, ack: Ack) => void
  'room:respond-game': (request: InRoom & GameScope & { proposalId: string, response: 'accept' | 'decline' | 'cancel' }, ack: Ack) => void
  'room:game-loaded': (request: InRoom & GameScope & { proposalId: string, success: boolean }, ack: Ack) => void
  'match:pause': (request: InRoom & { requestId: string }, ack: Ack) => void
  'room:leave': (request: { id: string, requestId: string }, ack: Ack) => void
  'input:move': (move: Move) => void
  'input:action': (action: Action) => void
}

export interface ServerEvents {
  'timing:probe': (ack: () => void) => void
  'match:snapshot': (snapshot: Snapshot & { phaseEpoch: number }) => void
  'match:event': (batch: Input & { tick: number, events: MatchEvent[] }) => void
  'action:result': (result: ActionResult) => void
  'room:closed': (notice: { id: string, message: string, series?: Series }) => void
}

export type RoomSnapshot = Parameters<ServerEvents['match:snapshot']>[0]
