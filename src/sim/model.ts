import type { Expansion } from './expansion'
import type { VoyageState } from './voyage'
import type { PartyState } from './party'

export type PlayerId = 1 | 2
export type Dish = 'pickle' | 'grilledFish' | 'shrimpSatay' | 'burger' | 'sushi' | 'pizza' | 'friedRice' | 'fruitIce' | 'seafood'
export type Ingredient = 'cucumber' | 'fish' | 'shrimp' | 'bun' | 'beef' | 'lettuce' | 'rice' | 'seaweed'
  | 'dough' | 'cheese' | 'tomato' | 'egg' | 'chicken' | 'fruit' | 'milk' | 'ice' | 'squid'
export type Component = 'skeweredShrimp' | 'beefCooked' | 'lettuceCut' | 'fishCut' | 'tomatoCut'
  | 'chickenCut' | 'fruitCut' | 'squidCooked' | 'pizzaReady' | 'riceReady' | 'potato'
export type Item = Ingredient | Component | Dish
export type Position = { x: number, y: number }
export type BoardId = 'left' | 'right'
export type CookingDish = 'grilledFish' | 'shrimpSatay' | 'pizza' | 'friedRice' | 'beefCooked' | 'squidCooked'
export type Direction = -1 | 1
export type FoodQuality = { stars: 1 | 2 | 3, cooks: number, wave?: boolean, alreadyRescued?: boolean }

export type Stove = { kind: 'empty' } | {
  kind: 'occupied'
  owner: PlayerId
  dish: CookingDish
  readyAt: number
  burnAt: number
  quality?: FoodQuality
  extended?: boolean
}

export type Chef = {
  position: Position
  held: Item | null
  quality?: FoodQuality
  chopping: { board: BoardId, finishAt: number } | null
  served: Partial<Record<Dish, number>>
}

export type FloorItem = {
  id: number
  item: Item
  quality?: FoodQuality
  position: Position
  expiresAt: number
}

export type MatchState = {
  expansion?: Expansion
  voyage?: VoyageState
  party?: PartyState
  round: number
  tick: number
  chefs: Record<PlayerId, Chef>
  stove: Stove
  opensAt: Partial<Record<Dish, number>>
  floor: FloorItem[]
  nextItemId: number
  priority: PlayerId
}

export type Controls = {
  dashPressed?: boolean
  ultimatePressed?: boolean
  timingLead?: number
  throwDirection?: { horizontal: -1 | 0 | 1, vertical: -1 | 0 | 1 }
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
