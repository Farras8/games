import type { PlayerId } from '../../sim/model'
import { ATHLETES, type SmashInput, type Technique } from './sim'

const bindings = [
  { left: 'KeyA', right: 'KeyD', moves: { KeyW: 'jump', KeyS: 'dive', KeyE: 'hit', KeyQ: 'lob', KeyR: 'drop', KeyF: 'smash' } },
  { left: 'ArrowLeft', right: 'ArrowRight', moves: {
    ArrowUp: 'jump', ArrowDown: 'dive', KeyK: 'hit', KeyL: 'lob', KeyO: 'drop', KeyJ: 'smash',
  } },
] as const
const priority: Technique[] = ['smash', 'drop', 'lob', 'hit', 'dive']

export class SmashControls {
  private readonly keys = new Set<string>()
  private readonly queued = { 1: new Set<Technique>(), 2: new Set<Technique>() }
  private readonly sticks: Record<PlayerId, { x: number, pointer?: number, vertical: number }> = {
    1: { x: 0, vertical: 0 }, 2: { x: 0, vertical: 0 },
  }

  constructor(private readonly root: HTMLElement, signal: AbortSignal,
    private readonly enabled: () => boolean, private readonly single: () => boolean,
    private readonly pause: () => void) {
    window.addEventListener('keydown', event => {
      if (document.querySelector('dialog[open]') || event.ctrlKey || event.metaKey || event.altKey
        || (event.target instanceof HTMLElement && event.target.matches('input, select, textarea, [contenteditable]'))) return
      if (event.code === 'Escape' && !event.repeat) { this.pause(); return }
      if (!this.enabled()) return
      const group = bindings.findIndex(binding =>
        event.code === binding.left || event.code === binding.right || Object.hasOwn(binding.moves, event.code))
      if (group < 0) return
      event.preventDefault()
      this.keys.add(event.code)
      const move = (bindings[group].moves as Record<string, Technique>)[event.code]
      if (move && !event.repeat) this.queued[this.single() ? 1 : group === 0 ? 1 : 2].add(move)
    }, { signal })
    window.addEventListener('keyup', event => this.keys.delete(event.code), { signal })
    for (const id of ATHLETES) {
      const panel = root.querySelector<HTMLElement>('[data-controls="' + id + '"]')!
      const stick = panel.querySelector<HTMLElement>('[data-stick]')!
      const info = this.sticks[id]
      const read = (event: PointerEvent) => {
        if (event.pointerId !== info.pointer || !this.enabled()) return
        const { left, top, width, height } = stick.getBoundingClientRect()
        const dx = Math.max(-1, Math.min(1, (event.clientX - left - width / 2) / (width / 2)))
        const dy = Math.max(-1, Math.min(1, (event.clientY - top - height / 2) / (height / 2)))
        stick.style.setProperty('--dx', 25 * dx + 'px')
        stick.style.setProperty('--dy', 25 * dy + 'px')
        info.x = Math.abs(dx) < .2 ? 0 : Math.sign(dx)
        if (Math.abs(dy) < .35) info.vertical = 0
        if (!info.vertical && Math.abs(dy) >= .65) {
          info.vertical = Math.sign(dy)
          this.queued[id].add(dy < 0 ? 'jump' : 'dive')
        }
      }
      stick.addEventListener('pointerdown', event => {
        if (info.pointer !== undefined || !this.enabled()) return
        info.pointer = event.pointerId
        stick.setPointerCapture(event.pointerId)
        read(event)
      }, { signal })
      stick.addEventListener('pointermove', read, { signal })
      const release = (event: PointerEvent) => {
        if (event.pointerId === info.pointer) this.resetStick(id)
      }
      for (const name of ['pointercancel', 'pointerup', 'lostpointercapture'] as const) {
        stick.addEventListener(name, release, { signal })
      }
      for (const button of Array.from(panel.querySelectorAll<HTMLButtonElement>('[data-shot]'))) {
        const shoot = () => {
          if (this.enabled()) this.queued[id].add(button.dataset.shot as Technique)
        }
        button.addEventListener('pointerdown', event => {
          if (event.button === 0) shoot()
        }, { signal })
        button.addEventListener('click', event => { if (event.detail === 0) shoot() }, { signal })
      }
    }
  }

  take(id: PlayerId): SmashInput {
    const groups = this.single() ? bindings : [bindings[id - 1]]
    const keyAxis = Number(groups.some(binding => this.keys.has(binding.right)))
      - Number(groups.some(binding => this.keys.has(binding.left)))
    const actions = this.queued[id]
    const input = { direction: this.sticks[id].x || keyAxis,
      technique: priority.find(technique => actions.has(technique)), jump: actions.has('jump') }
    actions.clear()
    return input
  }

  private resetStick(id: PlayerId) {
    const info = this.sticks[id]
    const stick = this.root.querySelector<HTMLElement>('[data-controls="' + id + '"] [data-stick]')!
    const pointer = info.pointer
    info.pointer = undefined
    if (pointer !== undefined && stick.hasPointerCapture(pointer)) stick.releasePointerCapture(pointer)
    info.x = info.vertical = 0
    stick.style.setProperty('--dx', '0px')
    stick.style.setProperty('--dy', '0px')
  }

  clear() {
    this.keys.clear()
    for (const id of ATHLETES) {
      this.resetStick(id)
      this.queued[id].clear()
    }
  }
}
