import type { Expansion } from './expansion'

export type PlayerId = 1 | 2
export type Dish = 'pickle' | 'grilledFish' | 'shrimpSatay'
export type Ingredient = 'cucumber' | 'fish' | 'shrimp'
export type Item = Ingredient | 'skeweredShrimp' | Dish
export type Position = { x: number, y: number }
export type BoardId = 'left' | 'right'
export type CookingDish = Exclude<Dish, 'pickle'>
export type Direction = -1 | 1

export type Stove = { kind: 'empty' } | {
  kind: 'occupied'
  owner: PlayerId
  dish: CookingDish
  readyAt: number
  burnAt: number
}

export type Chef = {
  position: Position
  held: Item | null
  chopping: { board: BoardId, finishAt: number } | null
  served: Record<Dish, number>
}

export type FloorItem = {
  id: number
  item: Item
  position: Position
  expiresAt: number
}

export type MatchState = {
  expansion?: Expansion
  round: number
  tick: number
  chefs: Record<PlayerId, Chef>
  stove: Stove
  opensAt: Record<Dish, number>
  floor: FloorItem[]
  nextItemId: number
  priority: PlayerId
}

export type Controls = {
  dashPressed?: boolean
  emote?: number
  horizontal: -1 | 0 | 1
  vertical: -1 | 0 | 1
  interactPressed: boolean
  dropPressed: boolean
}

export type FrameInput = Record<PlayerId, Controls>

export type MatchEvent =
  | { kind: 'pickedUp' | 'chopped' | 'cooking' | 'dropped' | 'discarded', player: PlayerId }
  | { kind: 'ready', player: PlayerId, dish: CookingDish }
  | { kind: 'burnt', player: PlayerId, dish: CookingDish }
  | { kind: 'served', player: PlayerId, dish: Dish, points?: number, multiplier?: number, combo?: number }
  | { kind: 'special', message: string, player?: PlayerId }
  | { kind: 'rejected', player: PlayerId, message: string }
  | { kind: 'warning' | 'bonusSpawned', dish: CookingDish, direction: Direction }
  | { kind: 'finished' }
