import { dashEnabled } from '../sim/expansion'
import { chooseTarget, hasDropAction } from '../sim/interaction'
import type { FrameInput, MatchState, PlayerId } from '../sim/model'
import { ITEMS, PLAYERS } from '../sim/rules'
import { isVoyage } from '../sim/voyage'
import type { Direction } from '../shared/protocol'
import { field, select } from './lobby'
import { TouchControls, type TouchAction } from './touch'

export class LocalTouch {
  readonly root = document.querySelector<HTMLElement>('#local-touch')!
  private readonly panels: Record<PlayerId, HTMLElement>
  private readonly controls: Record<PlayerId, TouchControls>
  private readonly presses = { 1: new Set<TouchAction>(), 2: new Set<TouchAction>() }
  private readonly throws: Partial<Record<PlayerId, Direction>> = {}
  private playing = false

  constructor(signal: AbortSignal, ready: (player: PlayerId) => void, emote: (player: PlayerId, button: HTMLButtonElement) => void) {
    const template = document.querySelector<HTMLTemplateElement>('#local-touch-template')!
    const panel = (player: PlayerId) => {
      const node = template.content.firstElementChild!.cloneNode(true) as HTMLElement
      node.classList.add('p' + player)
      node.setAttribute('aria-label', 'Kontrol Koki ' + player)
      node.querySelector('[data-title]')!.textContent = player === 1 ? '● Koki 1' : '◆ Koki 2'
      node.querySelector('[data-ready]')!.addEventListener('click', () => ready(player), { signal })
      const emoteButton = node.querySelector<HTMLButtonElement>('[data-emote]')!
      emoteButton.setAttribute('aria-label', 'Pilih emote Koki ' + player)
      emoteButton.addEventListener('click', () => {
        if (this.playing) emote(player, emoteButton)
      }, { signal })
      this.root.append(node)
      return node
    }
    this.panels = { 1: panel(1), 2: panel(2) }
    for (const player of PLAYERS) {
      try {
        const size = localStorage.getItem('dapur-local-stick-' + player)
        if (size === 'small' || size === 'large') this.panels[player].dataset.stickSize = size
      } catch { /* optional */ }
    }
    const controls = (player: PlayerId) => new TouchControls(signal, () => this.playing, () => {},
      press => this.presses[player].add(press), this.panels[player], direction => { this.throws[player] = direction })
    this.controls = { 1: controls(1), 2: controls(2) }
    signal.addEventListener('abort', () => this.root.replaceChildren(), { once: true })
  }

  render(state: MatchState, visible: boolean, playing: boolean, ready?: Record<PlayerId, boolean>) {
    if (this.playing && !playing) this.clear()
    this.playing = visible && playing
    this.root.hidden = !visible
    if (!visible) return
    for (const player of PLAYERS) {
      const panel = this.panels[player]
      const chef = state.chefs[player]
      const button = panel.querySelector<HTMLButtonElement>('[data-ready]')!
      button.hidden = !ready
      button.setAttribute('aria-pressed', String(Boolean(ready?.[player])))
      button.textContent = ready?.[player] ? 'Siap ✓' : 'Siap'
      panel.querySelector<HTMLElement>('.local-touch-actions')!.hidden = Boolean(ready)
      const text = chef.held ? ITEMS[chef.held].name : 'Tangan kosong'
      const held = panel.querySelector('[data-held]')!
      if (held.textContent !== text) held.textContent = text
      this.controls[player].label(chooseTarget(state, player)?.label ?? 'Aksi', hasDropAction(state, player), Boolean(chef.chopping))
      this.controls[player].throwing(isVoyage(state))
      this.controls[player].dashLabel(Boolean(dashEnabled(state)), (state.expansion?.effects[player].dashReady ?? 0) - state.tick)
      this.controls[player].ultimateLabel(state, player)
    }
  }

  consume(frame: FrameInput) {
    for (const player of PLAYERS) {
      const input = frame[player]
      const { horizontal, vertical } = this.controls[player].direction
      if (this.controls[player].aiming) Object.assign(input, { horizontal: 0, vertical: 0 })
      else if (horizontal || vertical) Object.assign(input, { horizontal, vertical })
      input.throwDirection = this.throws[player] ?? input.throwDirection
      delete this.throws[player]
      const presses = this.presses[player]
      input.interactPressed ||= presses.has('interact')
      input.dropPressed ||= presses.has('drop')
      input.dashPressed ||= presses.has('dash')
      input.ultimatePressed ||= presses.has('ultimate')
      presses.clear()
    }
    return frame
  }

  aimDirection(player: PlayerId) {
    return this.controls[player].aimDirection
  }

  clear() {
    for (const player of PLAYERS) {
      this.controls[player].clear()
      this.presses[player].clear()
      delete this.throws[player]
    }
  }

  hide() {
    this.clear()
    this.playing = false
    this.root.hidden = true
  }

  sizeFields() {
    return PLAYERS.map(player => field('Joystick P' + player, select([['small', 'Ringkas'], ['large', 'Besar']],
      this.panels[player].dataset.stickSize ?? 'large', size => {
        this.panels[player].dataset.stickSize = size
        try { localStorage.setItem('dapur-local-stick-' + player, size) } catch { /* optional */ }
      })))
  }
}
