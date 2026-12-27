import type { Controls, FrameInput, PlayerId } from '../sim/model'
import type { Direction } from '../shared/protocol'

const KEYS = {
  1: { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', interact: 'KeyE', drop: 'KeyQ' },
  2: { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', interact: 'KeyK', drop: 'KeyL' },
} as const

export class Keyboard {
  private readonly down = new Set<string>()
  private readonly pressed = new Set<string>()
  private readonly blocked = new Set<string>()
  private readonly dropStarts = new Map<PlayerId, number>()
  private readonly throws: Partial<Record<PlayerId, Direction>> = {}

  constructor(
    private readonly onPress: (code: string) => boolean,
    private readonly isSuspended: () => boolean,
    private readonly canThrow: () => boolean = () => false,
  ) {
    window.addEventListener('keydown', this.onDown)
    window.addEventListener('keyup', this.onUp)
  }

  private readonly onDown = (event: KeyboardEvent) => {
    if (this.isSuspended() || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return
    const { code } = event
    if (event.repeat || this.down.has(code) || this.blocked.has(code)) {
      if (code.startsWith('Arrow')) event.preventDefault()
      return
    }
    this.down.add(code)
    const player = code === 'KeyQ' ? 1 : code === 'KeyL' ? 2 : null
    if (player && this.canThrow()) this.dropStarts.set(player, performance.now())
    else this.pressed.add(code)
    if (this.onPress(code) || code.startsWith('Arrow')) event.preventDefault()
  }

  private readonly onUp = (event: KeyboardEvent) => {
    this.down.delete(event.code)
    this.blocked.delete(event.code)
    const player = event.code === 'KeyQ' ? 1 : event.code === 'KeyL' ? 2 : null
    if (!player) return
    const start = this.dropStarts.get(player)
    this.dropStarts.delete(player)
    if (start === undefined || this.isSuspended() || !this.canThrow()) return
    if (performance.now() - start < 250) this.pressed.add(event.code)
    else {
      const { horizontal, vertical } = this.controls(player, true)
      if (horizontal || vertical) this.throws[player] = { horizontal, vertical }
    }
  }

  isDown(code: string) {
    return this.down.has(code)
  }

  aimDirection(player: PlayerId): Direction | undefined {
    if (!this.dropStarts.has(player)) return
    const { horizontal, vertical } = this.controls(player, true)
    return { horizontal, vertical }
  }

  consume(): FrameInput {
    const frame = { 1: this.controls(1), 2: this.controls(2) }
    this.pressed.clear()
    delete this.throws[1]
    delete this.throws[2]
    return frame
  }

  consumeOnline(): Controls {
    const { 1: first, 2: second } = this.consume()
    return {
      horizontal: first.horizontal || second.horizontal, vertical: first.vertical || second.vertical,
      interactPressed: first.interactPressed || second.interactPressed,
      dropPressed: first.dropPressed || second.dropPressed, dashPressed: first.dashPressed || second.dashPressed,
      ultimatePressed: first.ultimatePressed || second.ultimatePressed,
      throwDirection: first.throwDirection ?? second.throwDirection,
    }
  }

  private controls(player: PlayerId, raw = false): Controls {
    const keys = KEYS[player]
    const axis = (positive: string, negative: string): -1 | 0 | 1 =>
      this.down.has(positive) === this.down.has(negative) ? 0 : this.down.has(positive) ? 1 : -1
    return {
      horizontal: !raw && this.dropStarts.has(player) ? 0 : axis(keys.right, keys.left),
      vertical: !raw && this.dropStarts.has(player) ? 0 : axis(keys.down, keys.up),
      interactPressed: this.pressed.has(keys.interact), dropPressed: this.pressed.has(keys.drop),
      dashPressed: this.pressed.has(player === 1 ? 'ShiftLeft' : 'ShiftRight'),
      ultimatePressed: this.pressed.has(player === 1 ? 'KeyF' : 'KeyJ'),
      throwDirection: this.throws[player],
    }
  }

  clear(waitForRelease = true) {
    this.pressed.clear()
    this.dropStarts.clear()
    delete this.throws[1]
    delete this.throws[2]
    if (waitForRelease) {
      for (const code of this.down) this.blocked.add(code)
    } else {
      this.blocked.clear()
    }
    this.down.clear()
  }

  dispose() {
    window.removeEventListener('keydown', this.onDown)
    window.removeEventListener('keyup', this.onUp)
    this.clear(false)
  }
}
