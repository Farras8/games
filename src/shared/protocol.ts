import type { ActionHint } from '../sim/interaction'
import type { result } from '../sim/match'
import type { Controls, MatchEvent, MatchState, PlayerId } from '../sim/model'
import type { Challenge, Profile, Settings } from '../sim/catalog'
import type { Series } from '../sim/series'

export const PROTOCOL = 3
export const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const ROOM_CODE = /^[A-HJ-NP-Z2-9]{6}$/
export const RECOVERY_MS = 30_000
export const MOVE_LEASE_MS = 300

export type Phase = 'lobby' | 'countdown' | 'playing' | 'paused' | 'results'
export type Direction = Pick<Controls, 'horizontal' | 'vertical'>
export type Availability = 'ready' | 'rotate' | 'window' | 'guide' | 'hidden' | 'practice'
export type PauseReason = 'manual' | Exclude<Availability, 'ready'> | 'disconnect'
export type SeatStatus = { connected: boolean, vote: boolean, available: Availability, until: number | null }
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
  voyageRules?: boolean
}
export type Snapshot = RoomState & {
  generation: number
  movement: Record<PlayerId, Direction & { sequence: number }>
  match: MatchState
  outcome: ReturnType<typeof result> | null
}
export type Session = { id: string, code: string, player: PlayerId, token: string }
export type Failure = { ok: false, message: string, code?: 'expired' | 'duplicate' }
export type Reply<T = void> = Failure | ({ ok: true } & (T extends void ? object : { value: T }))
export type Ack<T = void> = (response: Reply<T>) => void
export type Entry = { requestId: string, version: number }
export type InRoom = { id: string, round: number, phaseEpoch: number }
export type Vote = InRoom & { requestId: string, value: boolean }
export type Input = { id: string, round: number, generation: number }
export type Move = Input & Direction & { sequence: number }
export type Action = Input & { actionId: string, kind: 'interact' | 'drop' | 'dash' | 'emote' | 'throw' | 'ultimate',
  target?: ActionHint | null, emote?: number, direction?: Direction }
export type LobbyChange =
  | { kind: 'settings', settings: Settings }
  | { kind: 'profile', profile: Profile }
  | { kind: 'challenge' }
  | { kind: 'challenge-vote', challengeId: number, revision: number, value: boolean }
  | { kind: 'rules' }
  | { kind: 'end-series' }
  | { kind: 'end-voyage' }
  | { kind: 'next-level' }
export type ActionResult = { id: string, round: number, generation: number, actionId: string, tick: number, reply: Reply }

export interface ClientEvents {
  'room:create': (entry: Entry, ack: Ack<Session>) => void
  'room:join': (entry: Entry & { code: string }, ack: Ack<Session>) => void
  'room:resume': (entry: Entry & { id: string, token: string }, ack: Ack<Session>) => void
  'room:ready': (vote: Vote, ack: Ack) => void
  'match:continue': (vote: Vote, ack: Ack) => void
  'match:rematch': (vote: Vote, ack: Ack) => void
  'room:availability': (presence: { id: string, available: Availability }) => void
  'room:configure': (change: InRoom & LobbyChange, ack: Ack) => void
  'match:pause': (request: InRoom & { requestId: string }, ack: Ack) => void
  'room:leave': (request: { id: string, requestId: string }, ack: Ack) => void
  'input:move': (move: Move) => void
  'input:action': (action: Action) => void
}

export interface ServerEvents {
  'timing:probe': (ack: () => void) => void
  'match:snapshot': (snapshot: Snapshot & { phaseEpoch: number }) => void
  'match:event': (batch: { id: string, round: number, generation: number, tick: number, events: MatchEvent[] }) => void
  'action:result': (result: ActionResult) => void
  'room:closed': (notice: { id: string, message: string, series?: Series }) => void
}

export type RoomSnapshot = Parameters<ServerEvents['match:snapshot']>[0]
