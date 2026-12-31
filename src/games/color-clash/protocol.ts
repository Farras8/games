import type { Ack, Session } from '../../shared/protocol'
import type { DuelGame, GameId } from '../../shared/game-catalog'
import type { Seat } from './rules'
import type { Command, TableView } from './table'

export const COLOR_VERSION = 1
export type CardSession = { code: string, token: string, seat: Seat }
export type SwitchProposal = { id: string, stage: 'confirm' | 'load', by: Seat, destination: GameId }
export type Transfer = { game: DuelGame, session: Session }
export type CardSnapshot = TableView & { code: string, revision: number, proposal?: SwitchProposal }
export type Admission = { session: CardSession, snapshot: CardSnapshot }
export interface CardClientEvents {
  'locate': (code: string, ack: Ack<boolean>) => void
  'enter': (entry: { version: number, code?: string, name?: string, token?: string, key: string }, ack: Ack<Admission>) => void
  'command': (request: { id: string, command: Command }, ack: Ack) => void
  'leave': (ack: Ack) => void
}
export interface CardServerEvents {
  'table': (snapshot: CardSnapshot) => void
  'closed': (message: string) => void
  'transfer': (transfer: Transfer) => void
  'move:brain': (session: CardSession) => void
  'move:hangman': (session: CardSession) => void
}
