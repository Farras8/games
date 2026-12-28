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
  private trigger?: HTMLButtonElement

  constructor(signal: AbortSignal, private readonly active: () => boolean, private readonly onOpen: () => void,
    private readonly send: (player: PlayerId, index?: number) => void) {
    window.addEventListener('keydown', event => {
      if (!this.picker.hidden) {
        if (event.code === 'Escape') this.close(true)
        else if ((this.player === 1 ? ['KeyA', 'KeyD', 'KeyW', 'KeyS'] : ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']).includes(event.code)) {
          const direction = ['ArrowLeft', 'ArrowUp', 'KeyA', 'KeyW'].includes(event.code) ? -1 : 1
          this.index = (this.index + direction + EMOTES.length) % EMOTES.length
          this.picker.querySelectorAll('button')[this.index]?.focus({ preventScroll: true })
        } else return
        event.preventDefault()
        event.stopImmediatePropagation()
        return
      }
      if (!this.active() || event.repeat || this.key || event.altKey || event.ctrlKey || event.metaKey
        || (event.code !== 'KeyR' && event.code !== 'KeyO')) return
      this.key = event.code
      const player = event.code === 'KeyR' ? 1 : 2
      this.timer = setTimeout(() => {
        if (this.active()) this.open(player)
      }, 300)
    }, { signal, capture: true })
    window.addEventListener('keyup', event => {
      if (event.code !== this.key) return
      this.key = null
      clearTimeout(this.timer)
      if (!this.picker.hidden) this.choose(this.index)
      else if (this.active()) this.send(event.code === 'KeyR' ? 1 : 2)
    }, { signal, capture: true })
    const touch = element<HTMLButtonElement>('touch-emote')
    touch.addEventListener('click', () => this.toggle(1, touch), { signal })
    window.addEventListener('blur', () => this.close(), { signal })
    signal.addEventListener('abort', () => this.close(), { once: true })
  }

  get openPlayer() { return this.player }

  toggle(player: PlayerId, trigger: HTMLButtonElement) {
    if (!this.active()) return
    if (trigger === this.trigger) {
      this.close(true)
      return
    }
    this.close()
    this.open(player, trigger)
  }

  close(restoreFocus = false) {
    clearTimeout(this.timer)
    this.key = null
    this.picker.hidden = true
    this.player = null
    this.trigger?.setAttribute('aria-expanded', 'false')
    if (restoreFocus) this.trigger?.focus({ preventScroll: true })
    this.trigger = undefined
  }

  private open(player: PlayerId, trigger?: HTMLButtonElement) {
    this.onOpen()
    this.player = player
    this.trigger = trigger
    trigger?.setAttribute('aria-expanded', 'true')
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
    this.close(true)
    if (player && this.active()) this.send(player, index)
  }
}
