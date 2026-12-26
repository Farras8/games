import { EMOTES } from '../sim/catalog'
import type { PlayerId } from '../sim/model'
import { button, element } from './lobby'

const NAMES = ['Sayang', 'Tertawa', 'Menangis', 'Kesal', 'Jahil']

export class EmoteControls {
  private readonly picker = element('emote-picker')
  private player: PlayerId | null = null
  private index = 0
  private key: string | null = null
  private timer?: ReturnType<typeof setTimeout>

  constructor(signal: AbortSignal, active: () => boolean, focus: (player: PlayerId) => void,
    private readonly send: (player: PlayerId, index?: number) => void) {
    window.addEventListener('keydown', event => {
      if (!this.picker.hidden) {
        if (event.code === 'Escape') { this.close(); this.key = null }
        else if ((this.player === 1 ? ['KeyA', 'KeyD', 'KeyW', 'KeyS'] : ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']).includes(event.code)) {
          this.index = (this.index + (['ArrowLeft', 'ArrowUp', 'KeyA', 'KeyW'].includes(event.code) ? 4 : 1)) % 5
          this.picker.querySelectorAll('button')[this.index]?.focus()
        } else return
        event.preventDefault()
        event.stopImmediatePropagation()
        return
      }
      if (!active() || event.repeat || this.key || (event.code !== 'KeyR' && event.code !== 'KeyO')) return
      this.key = event.code
      const player = event.code === 'KeyR' ? 1 : 2
      this.timer = setTimeout(() => {
        if (!active()) return
        focus(player)
        this.open(player)
      }, 300)
    }, { signal, capture: true })
    window.addEventListener('keyup', event => {
      if (event.code !== this.key) return
      this.key = null
      clearTimeout(this.timer)
      if (!this.picker.hidden) this.choose(this.index)
      else if (active()) send(event.code === 'KeyR' ? 1 : 2)
    }, { signal, capture: true })
    element('touch-emote').addEventListener('click', () => {
      if (!active()) return
      if (!this.picker.hidden) { this.close(); return }
      focus(1)
      this.open(1)
    }, { signal })
    window.addEventListener('blur', () => { this.close(); this.key = null }, { signal })
    signal.addEventListener('abort', () => this.close(), { once: true })
  }

  get openPlayer() { return this.player }

  close() {
    clearTimeout(this.timer)
    this.picker.hidden = true
    this.player = null
  }

  private open(player: PlayerId) {
    this.player = player
    this.index = 0
    this.picker.replaceChildren(...EMOTES.map((emoji, index) => {
      const option = button(emoji, () => this.choose(index))
      option.setAttribute('aria-label', NAMES[index])
      return option
    }))
    this.picker.hidden = false
    this.picker.querySelector('button')?.focus({ preventScroll: true })
  }

  private choose(index: number) {
    const player = this.player
    this.close()
    if (player) this.send(player, index)
  }
}
