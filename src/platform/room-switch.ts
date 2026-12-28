import { findGame, games } from './games'
import type { OnlineClient } from '../online/client'
import type { GameId } from '../shared/game-catalog'
import type { RoomSnapshot } from '../shared/protocol'

export class RoomSwitch {
  private readonly dialog = document.createElement('dialog')
  private readonly title = document.createElement('h2')
  private readonly message = document.createElement('p')
  private readonly actions = document.createElement('div')
  private prompt = ''
  private loading = ''

  constructor(private readonly client: OnlineClient, signal: AbortSignal) {
    this.dialog.className = 'arcade-dialog'
    this.title.id = 'switch-game-heading'
    this.dialog.setAttribute('aria-labelledby', this.title.id)
    this.message.setAttribute('role', 'status')
    this.actions.className = 'catalog-actions'
    this.dialog.append(this.title, this.message, this.actions)
    document.getElementById('game-host')?.append(this.dialog)
    this.dialog.addEventListener('cancel', event => {
      const proposal = this.client.snapshot?.gameProposal
      if (proposal) {
        event.preventDefault()
        if (this.client.session?.player === proposal.by) void this.send({ proposalId: proposal.id, response: 'cancel' })
        else if (proposal.stage === 'confirm') void this.send({ proposalId: proposal.id, response: 'decline' })
      }
    }, { signal })
    signal.addEventListener('abort', () => this.dialog.remove(), { once: true })
  }

  available(id: GameId) { return games.some(game => game.id !== id) }

  choose(snap: RoomSnapshot) {
    const options = games.filter(game => game.id !== snap.gameId)
    if (!options.length || this.dialog.open || snap.gameProposal) return
    this.title.textContent = 'Ganti game'
    this.message.textContent = 'Pilih game untuk room ' + snap.code + '.'
    this.actions.replaceChildren(...options.map(game => this.button(game.title, () => {
      void this.send({ destination: game.id })
    })), this.button('Kembali', () => this.dialog.close(), true))
    this.dialog.showModal()
  }

  update(snap: RoomSnapshot) {
    const proposal = snap.gameProposal
    const seat = this.client.session?.player
    if (!proposal || !seat || !this.client.connected || this.client.closed) {
      if (this.prompt && this.dialog.open) {
        if (this.client.connected && snap.gameNotice) {
          this.message.textContent = snap.gameNotice
          this.actions.replaceChildren(this.button('Coba lagi', () => {
            this.dialog.close()
            this.choose(snap)
          }), this.button('Tetap di sini', () => this.dialog.close(), true))
        } else this.dialog.close()
      }
      this.prompt = this.loading = ''
      return
    }
    const signature = [proposal.id, proposal.stage, proposal.loaded[1], proposal.loaded[2]].join('|')
    if (this.prompt !== signature) {
      this.prompt = signature
      const title = findGame(proposal.destination)?.title ?? 'game baru'
      const proposer = snap.profiles[proposal.by].name || 'Pemain ' + proposal.by
      this.title.textContent = proposal.stage === 'load' ? 'Memuat ' + title : 'Ganti ke ' + title + '?'
      this.message.textContent = proposal.stage === 'load'
        ? 'Pemain 1 · ' + (proposal.loaded[1] ? 'siap' : 'memuat') + '   Pemain 2 · '
          + (!snap.seats[2] ? 'belum masuk' : proposal.loaded[2] ? 'siap' : 'memuat')
        : proposal.by === seat ? 'Menunggu jawaban pasangan.' : proposer + ' mengusulkan game ini.'
      const respond = (response: 'accept' | 'decline' | 'cancel') => void this.send({ proposalId: proposal.id, response })
      const controls = proposal.by === seat ? [this.button('Batalkan', () => respond('cancel'), true)]
        : proposal.stage === 'load' ? [] : [this.button('Setuju', () => respond('accept')),
          this.button('Tetap di sini', () => respond('decline'), true)]
      this.actions.replaceChildren(...controls)
      if (!this.dialog.open) this.dialog.showModal()
    }
    if (proposal.stage === 'load' && this.loading !== proposal.id) {
      this.loading = proposal.id
      const game = findGame(proposal.destination)
      void Promise.resolve().then(() => {
        if (!game) throw new Error('Game belum tersedia')
        return game.prepare()
      }).then(() => this.reportLoad(proposal.id, true), () => this.reportLoad(proposal.id, false))
    }
  }

  private reportLoad(proposalId: string, success: boolean) {
    if (this.client.snapshot?.gameProposal?.id === proposalId) return this.send({ proposalId, success })
  }

  private async send(command: Parameters<OnlineClient['selectGame']>[0]) {
    const result = await this.client.selectGame(command)
    if (!result.ok && this.dialog.open) this.message.textContent = result.message
  }

  private button(label: string, run: () => void, secondary = false) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = secondary ? 'arcade-button secondary' : 'arcade-button'
    button.textContent = label
    button.addEventListener('click', run)
    return button
  }
}
