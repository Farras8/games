import type { Direction } from '../shared/protocol'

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
  private readonly stick = document.querySelector<HTMLElement>('#joystick')!
  private readonly knob = this.stick.firstElementChild as HTMLElement
  private readonly action = document.querySelector<HTMLButtonElement>('#touch-action')!
  private readonly drop = document.querySelector<HTMLButtonElement>('#touch-drop')!
  private readonly dash = document.querySelector<HTMLButtonElement>('#touch-dash')!

  constructor(signal: AbortSignal, active: () => boolean, move: () => void, action: (kind: 'interact' | 'drop' | 'dash') => void) {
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
    const press = (kind: 'interact' | 'drop' | 'dash') => (event: PointerEvent | MouseEvent) => {
      if (active() && event.button === 0) action(kind)
    }
    for (const [button, kind] of [[this.action, 'interact'], [this.drop, 'drop'], [this.dash, 'dash']] as const) {
      button.addEventListener('pointerdown', press(kind), { signal })
      button.addEventListener('click', event => { if (event.detail === 0) press(kind)(event) }, { signal })
      button.addEventListener('contextmenu', event => event.preventDefault(), { signal })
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
}
