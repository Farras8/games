import { canPlaceItem, COLUMNS, HATCH, STATIONS } from './arena'
import type { Direction, MatchEvent, MatchState } from './model'
import { FLOOR_TICKS, HALF_ITEM, HZ, SLIDE_SPEED, TILT_TICKS, WARNING_TICKS, WAVES } from './rules'

export function waveAt(round: number, tick: number, duration = TILT_TICKS) {
  const cycle = Math.floor(tick / (120 * HZ))
  const offset = tick - cycle * 120 * HZ
  const index = WAVES.findIndex(entry => offset >= entry.tick - WARNING_TICKS && offset < entry.tick + duration)
  const wave = WAVES[index]
  if (!wave) return null
  const direction: Direction = round % 2 === 1 ? wave.direction : wave.direction === 1 ? -1 : 1
  const start = cycle * 120 * HZ + wave.tick
  const phase = tick < start ? 'warning' : 'tilt'
  return { ...wave, tick: start, direction, phase, index }
}

export function updateWave(state: MatchState, events: MatchEvent[], move = true) {
  state.floor = state.floor.filter(item => item.expiresAt > state.tick)
  const wave = waveAt(state.round, state.tick)
  if (!wave) return
  const { tick, phase, direction, dish } = wave
  if (state.tick === tick - WARNING_TICKS) events.push({ kind: 'warning', direction, dish })
  if (phase !== 'tilt') return

  if (state.tick === tick) {
    const columns = Array.from({ length: COLUMNS }, (_, index) => index + 0.5)
      .sort((a, b) => Math.abs(a - HATCH.x) - Math.abs(b - HATCH.x) || (b - a) * direction)
    const x = columns.find(column => canPlaceItem({ x: column, y: HATCH.y }, state.floor))
    if (x !== undefined) {
      state.floor.push({
        id: state.nextItemId++, item: dish, position: { x, y: HATCH.y },
        expiresAt: state.tick + FLOOR_TICKS,
        ...(state.voyage ? { quality: { stars: 1, cooks: 0, wave: true } as const } : {}),
      })
      events.push({ kind: 'bonusSpawned', direction, dish })
    }
  }
  if (move) slideItems(state, direction)
}

function slideItems(state: MatchState, direction: Direction) {
  const frontByRow = new Map<number, number>()
  const ordered = [...state.floor].sort((a, b) => (b.position.x - a.position.x) * direction || a.id - b.id)
  for (const { position } of ordered) {
    const wall = direction === 1 ? COLUMNS - HALF_ITEM : HALF_ITEM
    let limit = wall * direction
    for (const station of STATIONS) {
      if (station.position.y !== position.y) continue
      const edge = station.position.x * direction - 0.5 - HALF_ITEM
      if (station.position.x * direction > position.x * direction) limit = Math.min(limit, edge)
    }
    const front = frontByRow.get(position.y)
    if (front !== undefined) limit = Math.min(limit, front - HALF_ITEM * 2)
    position.x = Math.max(position.x * direction, Math.min(position.x * direction + SLIDE_SPEED / HZ, limit)) * direction
    frontByRow.set(position.y, position.x * direction)
  }
}
