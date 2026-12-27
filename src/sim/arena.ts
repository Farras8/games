import type { BoardId, FloorItem, Ingredient, Position } from './model'
import { EPSILON, HALF_ITEM } from './rules'

export const COLUMNS = 15
export const ROWS = 9
export const HATCH = { x: 7.5, y: 6.5 }

type StationKind =
  | { kind: 'rack', ingredient: Ingredient }
  | { kind: 'board', board: BoardId }
  | { kind: 'stove' | 'serve' | 'trash' | 'assembly' }

export type Station = StationKind & { id: string, position: Position }

function tile(id: string, column: number, row: number, station: StationKind): Station {
  return { id, position: { x: column - 0.5, y: row - 0.5 }, ...station }
}

export const STATIONS: readonly Station[] = [
  tile('rack-cucumber-left', 1, 2, { kind: 'rack', ingredient: 'cucumber' }),
  tile('rack-cucumber-right', 15, 2, { kind: 'rack', ingredient: 'cucumber' }),
  tile('rack-fish-left', 1, 5, { kind: 'rack', ingredient: 'fish' }),
  tile('rack-fish-right', 15, 5, { kind: 'rack', ingredient: 'fish' }),
  tile('rack-shrimp-left', 1, 8, { kind: 'rack', ingredient: 'shrimp' }),
  tile('rack-shrimp-right', 15, 8, { kind: 'rack', ingredient: 'shrimp' }),
  tile('board-left', 4, 5, { kind: 'board', board: 'left' }),
  tile('board-right', 12, 5, { kind: 'board', board: 'right' }),
  tile('stove', 8, 5, { kind: 'stove' }),
  ...[7, 8, 9].map(column => tile('serve-' + column, column, 1, { kind: 'serve' })),
  ...[7, 8, 9].map(column => tile('trash-' + column, column, 9, { kind: 'trash' })),
]

export function distanceSquared(a: Position, b: Position) {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2
}

export function floorPosition(position: Position): Position {
  return { x: Math.floor(position.x) + 0.5, y: Math.floor(position.y) + 0.5 }
}

export function canPlaceItem(position: Position, floor: readonly FloorItem[], stations = STATIONS) {
  return position.x >= HALF_ITEM && position.x <= COLUMNS - HALF_ITEM
    && position.y >= HALF_ITEM && position.y <= ROWS - HALF_ITEM
    && !stations.some(station => Math.abs(station.position.y - position.y) < 0.5 + HALF_ITEM - EPSILON
      && Math.abs(station.position.x - position.x) < 0.5 + HALF_ITEM - EPSILON)
    && !floor.some(entry => Math.abs(entry.position.y - position.y) < HALF_ITEM * 2 - EPSILON
      && Math.abs(entry.position.x - position.x) < HALF_ITEM * 2 - EPSILON)
}
