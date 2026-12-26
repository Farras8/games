import type { CookingDish, Direction, Dish, Item, PlayerId } from './model'

export const PLAYERS: readonly PlayerId[] = [1, 2]
export const DISHES: readonly Dish[] = ['pickle', 'grilledFish', 'shrimpSatay']
export const HZ = 60
export const STEP_MS = 1000 / HZ
export const COUNTDOWN_TICKS = 3 * HZ
export const ROUND_TICKS = 120 * HZ
export const CHOP_TICKS = 48
export const COOK_TICKS = 3 * HZ
export const READY_TICKS = 3 * HZ
export const TICKET_TICKS = 4 * HZ
export const FLOOR_TICKS = 8 * HZ
export const WARNING_TICKS = 2 * HZ
export const TILT_TICKS = 2 * HZ
export const CHEF_SPEED = 4
export const SLIDE_SPEED = 3
export const HALF_BODY = 0.3
export const HALF_ITEM = 0.3
export const REACH = 1.15
export const EPSILON = 0.000001

export const MENU: Record<Dish, { name: string, points: number, route: string }> = {
  pickle: { name: 'Acar kilat', points: 60, route: 'Timun → Potong → Saji' },
  grilledFish: { name: 'Ikan bakar', points: 110, route: 'Ikan → Masak → Saji' },
  shrimpSatay: { name: 'Sate udang', points: 150, route: 'Udang → Potong → Masak → Saji' },
}

export const ITEMS: Record<Item, { name: string, icon: string }> = {
  cucumber: { name: 'Timun', icon: '🥒' },
  fish: { name: 'Ikan mentah', icon: '🐟' },
  shrimp: { name: 'Udang mentah', icon: '🦐' },
  skeweredShrimp: { name: 'Tusuk udang', icon: '🍢' },
  pickle: { name: MENU.pickle.name, icon: '🥗' },
  grilledFish: { name: MENU.grilledFish.name, icon: '🐟' },
  shrimpSatay: { name: MENU.shrimpSatay.name, icon: '🍤' },
}

export const WAVES: readonly { tick: number, direction: Direction, dish: CookingDish }[] = [
  { tick: 12 * HZ, direction: 1, dish: 'shrimpSatay' },
  { tick: 30 * HZ, direction: -1, dish: 'grilledFish' },
  { tick: 48 * HZ, direction: 1, dish: 'grilledFish' },
  { tick: 66 * HZ, direction: -1, dish: 'shrimpSatay' },
  { tick: 84 * HZ, direction: 1, dish: 'shrimpSatay' },
  { tick: 102 * HZ, direction: -1, dish: 'shrimpSatay' },
]

export function isDish(item: Item): item is Dish {
  return item === 'pickle' || item === 'grilledFish' || item === 'shrimpSatay'
}
