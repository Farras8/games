import type { Ack, Session } from '../../shared/protocol'
import type { DuelGame, GameId } from '../../shared/game-catalog'
import type { Action, Seat, Snapshot } from './engine'

export type HangmanSession = { code: string, token: string, seat: Seat }
export type RoomTransfer = { game: DuelGame, session: Session } | { game: Exclude<GameId, DuelGame>, session: HangmanSession }
export type SwitchAction =
  | { kind: 'switch', destination: GameId }
  | { kind: 'switch-reply', proposal: string, response: 'accept' | 'decline' | 'cancel' }
  | { kind: 'switch-loaded', proposal: string, success: boolean }
export type Command = Action | SwitchAction
export type RoomSnapshot = Snapshot & {
  code: string, revision: number,
  proposal?: { id: string, destination: GameId, by: Seat, stage: 'confirm' | 'load' },
}
export type Admission = { session: HangmanSession, snapshot: RoomSnapshot }
export interface ClientEvents {
  enter: (entry: { code?: string, token?: string, name?: string }, ack: Ack<Admission>) => void
  action: (event: { id: string, command: Command }, ack: Ack) => void
  leave: (ack: Ack) => void
}
export interface ServerEvents {
  state: (view: RoomSnapshot) => void
  closed: (message: string) => void
  transfer: (event: RoomTransfer) => void
}
