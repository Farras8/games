import type { Direction } from '../shared/protocol'
import type { MatchState, PlayerId } from '../sim/model'
import { hasUltimate } from '../sim/voyage'

export type TouchAction = 'interact' | 'drop' | 'dash' | 'ultimate'

const NEUTRAL: Direction = { horizontal: 0, vertical: 0 }
const DIRECTIONS: readonly Direction[] = [
  { horizontal: 1, vertical: 0 }, { horizontal: 1, vertical: 1 },
  { horizontal: 0, vertical: 1 }, { horizontal: -1, vertical: 1 },
  { horizontal: -1, vertical: 0 }, { horizontal: -1, vertical: -1 },
  { horizontal: 0, vertical: -1 }, { horizontal: 1, vertical: -1 },
]

export function joystickDirection(x: number, y: number, radius: number): Direction {
  if (Math.hypot(x, y) <= radius * 0.18) return NEUTRAL
  return DIRECTIONS[(Math.round(Math.atan2(y, x) / (Math.PI / 4)) + 8) % 8]
}

export class TouchControls {
  direction = NEUTRAL
  private pointer: number | null = null
  private dropPointer: { id: number, at: number } | null = null
  private canThrow = false
  private readonly stick: HTMLElement
  private readonly knob: HTMLElement
  private readonly action: HTMLButtonElement
  private readonly drop: HTMLButtonElement
  private readonly dash: HTMLButtonElement
  private readonly ultimate: HTMLButtonElement

  constructor(signal: AbortSignal, active: () => boolean, move: () => void, action: (kind: TouchAction) => void,
    panel = document.querySelector<HTMLElement>('#touch-controls')!, throwItem: (direction: Direction) => void = () => {}) {
    this.stick = panel.querySelector<HTMLElement>('[data-stick]')!
    this.knob = this.stick.firstElementChild as HTMLElement
    this.action = panel.querySelector<HTMLButtonElement>('[data-action]')!
    this.drop = panel.querySelector<HTMLButtonElement>('[data-drop]')!
    this.dash = panel.querySelector<HTMLButtonElement>('[data-dash]')!
    this.ultimate = panel.querySelector<HTMLButtonElement>('[data-ultimate]')!
    this.stick.addEventListener('pointerdown', event => {
      if (!active() || this.pointer !== null || event.button !== 0) return
      event.preventDefault()
      this.pointer = event.pointerId
      this.stick.setPointerCapture(event.pointerId)
      this.update(event)
      move()
    }, { signal })
    this.stick.addEventListener('pointermove', event => {
      if (this.pointer !== event.pointerId) return
      this.update(event)
      move()
    }, { signal })
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      this.stick.addEventListener(type, event => {
        if (this.pointer !== event.pointerId) return
        this.clear()
        move()
      }, { signal })
    }
    const press = (kind: TouchAction) => (event: PointerEvent | MouseEvent) => {
      if (active() && event.button === 0) action(kind)
    }
    for (const [button, kind] of [[this.action, 'interact'], [this.drop, 'drop'], [this.dash, 'dash'], [this.ultimate, 'ultimate']] as const) {
      button.addEventListener('pointerdown', event => {
        if (kind !== 'drop' || !this.canThrow) {
          press(kind)(event)
        } else if (active() && event.button === 0 && !this.dropPointer) {
          this.dropPointer = { id: event.pointerId, at: performance.now() }
          button.setPointerCapture(event.pointerId)
          move()
        }
      }, { signal })
      button.addEventListener('click', event => { if (event.detail === 0) press(kind)(event) }, { signal })
      button.addEventListener('contextmenu', event => event.preventDefault(), { signal })
    }
    this.drop.addEventListener('pointerup', event => {
      if (this.dropPointer?.id !== event.pointerId) return
      const held = performance.now() - this.dropPointer.at
      this.dropPointer = null
      if (active()) {
        if (held < 250) action('drop')
        else if (this.direction.horizontal || this.direction.vertical) throwItem(this.direction)
      }
      move()
    }, { signal })
    for (const type of ['pointercancel', 'lostpointercapture'] as const) {
      this.drop.addEventListener(type, event => {
        if (this.dropPointer?.id !== event.pointerId) return
        this.dropPointer = null
        move()
      }, { signal })
    }
  }

  private update(event: PointerEvent) {
    const bounds = this.stick.getBoundingClientRect()
    const x = event.clientX - bounds.left - bounds.width / 2
    const y = event.clientY - bounds.top - bounds.height / 2
    const radius = bounds.width / 2
    const scale = Math.min(1, radius * 0.55 / (Math.hypot(x, y) || 1))
    this.direction = joystickDirection(x, y, radius)
    this.knob.style.translate = x * scale + 'px ' + y * scale + 'px'
  }

  clear() {
    const pointer = this.pointer
    this.pointer = null
    if (pointer !== null && this.stick.hasPointerCapture(pointer)) this.stick.releasePointerCapture(pointer)
    this.direction = NEUTRAL
    this.knob.style.translate = ''
    const drop = this.dropPointer?.id
    this.dropPointer = null
    if (drop !== undefined && this.drop.hasPointerCapture(drop)) this.drop.releasePointerCapture(drop)
  }

  get aiming() { return this.dropPointer !== null }
  get aimDirection() { return this.aiming ? this.direction : undefined }

  throwing(enabled: boolean) {
    this.canThrow = enabled
    const label = enabled ? 'Taruh / Lempar' : 'Taruh'
    if (this.drop.textContent !== label) this.drop.textContent = label
  }

  label(text: string, canDrop: boolean, chopping: boolean) {
    if (this.action.textContent !== text) this.action.textContent = text
    this.action.disabled = chopping
    this.drop.disabled = !canDrop || chopping
  }

  dashLabel(visible: boolean, ticks: number) {
    this.dash.hidden = !visible
    this.dash.disabled = ticks > 0
    const label = ticks > 0 ? String(Math.ceil(ticks / 60)) : '⚡'
    if (this.dash.textContent !== label) this.dash.textContent = label
  }

  ultimateLabel(state: MatchState, player: PlayerId) {
    this.ultimate.hidden = !hasUltimate(state)
    if (this.ultimate.hidden) return
    const effect = state.voyage!.effects[player]
    this.ultimate.disabled = effect.meter < 100 || effect.ready > state.tick
    const label = '★ ' + effect.meter + '%'
    if (this.ultimate.textContent !== label) this.ultimate.textContent = label
  }
}
