import type { PlayerId } from '../src/sim/model'
import type { Reply } from '../src/shared/protocol'

export type GameProposal<Id extends string, Seat extends number = PlayerId> = {
  id: string
  destination: Id
  by: Seat
  stage: 'confirm' | 'load'
  deadline: number
  loaded: Record<Seat, boolean>
}

export class GameSelection<Id extends string, Seat extends number = PlayerId> {
  gameEpoch = 0
  proposal: GameProposal<Id, Seat> | null = null
  notice = ''
  private participants: Seat[] = []
  private accepted = new Set<Seat>()

  constructor(public gameId: Id, private readonly available: (id: Id) => boolean) {}

  propose(by: Seat, destination: Id, id: string, members: boolean | Seat[], now: number): Reply {
    if (this.proposal?.id === id && this.proposal.by === by && this.proposal.destination === destination) return { ok: true }
    if (this.proposal) return { ok: false, message: 'Selesaikan usulan yang sedang terbuka.' }
    if (destination === this.gameId || !this.available(destination)) return { ok: false, message: 'Game tujuan belum tersedia.' }
    this.participants = Array.isArray(members) ? [...members] : (members ? [1, 2] : [1]) as Seat[]
    if (!this.participants.includes(by)) return this.expired()
    const hasGuest = this.participants.length > 1
    this.accepted = new Set([by])
    this.notice = ''
    this.proposal = { id, destination, by, stage: hasGuest ? 'confirm' : 'load',
      deadline: now + (hasGuest ? 20_000 : 15_000), loaded: Object.fromEntries(
        (Array.isArray(members) ? this.participants : [1, 2]).map(seat => [seat, false])) as Record<Seat, boolean> }
    return { ok: true }
  }

  respond(player: Seat, id: string, response: 'accept' | 'decline' | 'cancel', now: number): Reply {
    const proposal = this.proposal
    if (!proposal || proposal.id !== id || now >= proposal.deadline || !this.participants.includes(player)) return this.expired()
    if (response === 'cancel' && player === proposal.by) {
      this.cancel('Usulan dibatalkan.')
      return { ok: true }
    }
    if (proposal.stage !== 'confirm' || player === proposal.by || response === 'cancel') return this.expired()
    if (response === 'decline') this.cancel('Pasangan memilih tetap di game ini.')
    else {
      this.accepted.add(player)
      if (this.participants.every(seat => this.accepted.has(seat))) {
        proposal.stage = 'load'
        proposal.deadline = now + 15_000
      }
    }
    return { ok: true }
  }

  loaded(player: Seat, id: string, success: boolean, _hasGuest: boolean, now: number): Reply {
    const proposal = this.proposal
    if (!proposal || proposal.id !== id || proposal.stage !== 'load' || now >= proposal.deadline || !this.participants.includes(player)) return this.expired()
    if (!success) this.cancel('Game gagal dimuat. Kalian bisa mencoba lagi.')
    else {
      proposal.loaded[player] = true
      if (this.participants.every(seat => proposal.loaded[seat])) {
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
