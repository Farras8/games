import { COLUMNS, ROWS, STATIONS } from './arena'
import type { Chef, Controls, FrameInput, MatchState, Position } from './model'
import { CHEF_SPEED, EPSILON, HALF_BODY, HZ, PLAYERS } from './rules'

export function moveAxis(position: Position, axis: 'x' | 'y', delta: number, half = HALF_BODY, stations = STATIONS) {
  if (delta === 0) return
  const other = axis === 'x' ? 'y' : 'x'
  const limit = axis === 'x' ? COLUMNS : ROWS
  const radius = 0.5 + half
  let destination = Math.max(half, Math.min(limit - half, position[axis] + delta))

  for (const { position: obstacle } of stations) {
    if (Math.abs(position[other] - obstacle[other]) >= radius - EPSILON) continue
    const near = obstacle[axis] - radius
    const far = obstacle[axis] + radius
    if (delta > 0 && position[axis] <= near + EPSILON && destination > near) destination = near
    if (delta < 0 && position[axis] >= far - EPSILON && destination < far) destination = far
  }
  position[axis] = destination
}

export function moveChefs(state: MatchState, input: FrameInput) {
  for (const player of PLAYERS) moveChef(state.chefs[player], input[player])
}

export function moveChef(chef: Chef, { horizontal, vertical }: Pick<Controls, 'horizontal' | 'vertical'>) {
  if (chef.chopping) return
  const magnitude = Math.hypot(horizontal, vertical)
  if (!magnitude) return
  const step = CHEF_SPEED / HZ / magnitude
  moveAxis(chef.position, 'x', horizontal * step)
  moveAxis(chef.position, 'y', vertical * step)
}
