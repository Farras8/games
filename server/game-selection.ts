import type { PlayerId } from '../src/sim/model'
import type { Reply } from '../src/shared/protocol'

export type GameProposal<Id extends string> = {
  id: string
  destination: Id
  by: PlayerId
  stage: 'confirm' | 'load'
  deadline: number
  loaded: Record<PlayerId, boolean>
}

export class GameSelection<Id extends string> {
  gameEpoch = 0
  proposal: GameProposal<Id> | null = null
  notice = ''

  constructor(public gameId: Id, private readonly available: (id: Id) => boolean) {}

  propose(by: PlayerId, destination: Id, id: string, hasGuest: boolean, now: number): Reply {
    if (this.proposal?.id === id && this.proposal.by === by && this.proposal.destination === destination) return { ok: true }
    if (this.proposal) return { ok: false, message: 'Selesaikan usulan yang sedang terbuka.' }
    if (destination === this.gameId || !this.available(destination)) return { ok: false, message: 'Game tujuan belum tersedia.' }
    this.notice = ''
    this.proposal = { id, destination, by, stage: hasGuest ? 'confirm' : 'load',
      deadline: now + (hasGuest ? 20_000 : 15_000), loaded: { 1: false, 2: false } }
    return { ok: true }
  }

  respond(player: PlayerId, id: string, response: 'accept' | 'decline' | 'cancel', now: number): Reply {
    const proposal = this.proposal
    if (!proposal || proposal.id !== id || now >= proposal.deadline) return this.expired()
    if (response === 'cancel' && player === proposal.by) {
      this.cancel('Usulan dibatalkan.')
      return { ok: true }
    }
    if (proposal.stage !== 'confirm' || player === proposal.by || response === 'cancel') return this.expired()
    if (response === 'decline') this.cancel('Pasangan memilih tetap di game ini.')
    else {
      proposal.stage = 'load'
      proposal.deadline = now + 15_000
    }
    return { ok: true }
  }

  loaded(player: PlayerId, id: string, success: boolean, hasGuest: boolean, now: number): Reply {
    const proposal = this.proposal
    if (!proposal || proposal.id !== id || proposal.stage !== 'load' || now >= proposal.deadline) return this.expired()
    if (!success) this.cancel('Game gagal dimuat. Kalian bisa mencoba lagi.')
    else {
      proposal.loaded[player] = true
      if (proposal.loaded[1] && (!hasGuest || proposal.loaded[2])) {
        if (!this.available(proposal.destination)) this.cancel('Game tujuan sudah tidak tersedia.')
        else {
          this.gameId = proposal.destination
          this.gameEpoch += 1
          this.proposal = null
        }
      }
    }
    return { ok: true }
  }

  cancel(notice: string) {
    if (!this.proposal) return false
    this.proposal = null
    this.notice = notice
    return true
  }

  tick(now: number) {
    if (!this.proposal || now < this.proposal.deadline) return false
    return this.cancel(this.proposal.stage === 'load'
      ? 'Waktu memuat game habis. Kalian bisa mencoba lagi.'
      : 'Usulan ganti game sudah kedaluwarsa.')
  }

  private expired(): Reply {
    return { ok: false, message: 'Usulan ganti game sudah berubah atau berakhir.' }
  }
}
