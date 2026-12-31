import type { Ack } from '../../shared/protocol'
import type { GameId } from '../../shared/game-catalog'
import type { RoomTransfer } from '../hangman/protocol'
import type { Command, Seat, Snapshot } from './engine'

export const BRAIN_VERSION = 1
export type BrainSession = { code: string, token: string, seat: Seat }
export type BrainSwitch = { id: string, stage: 'confirm' | 'load', by: Seat, destination: GameId }
export type BrainSnapshot = Snapshot & { code: string, revision: number, proposal?: BrainSwitch }
export type Admission = { session: BrainSession, snapshot: BrainSnapshot }
export interface BrainClientEvents {
  locate: (code: string, ack: Ack<boolean>) => void
  'resolve-room': (code: string, ack: Ack<GameId | null>) => void
  enter: (entry: { version: number, code?: string, token?: string, name?: string }, ack: Ack<Admission>) => void
  command: (entry: { id: string, command: Command }, ack: Ack) => void
  leave: (ack: Ack) => void
}
export interface BrainServerEvents {
  state: (snapshot: BrainSnapshot) => void
  closed: (message: string) => void
  'timing:probe': (ack: () => void) => void
  transfer: (event: RoomTransfer) => void
}
