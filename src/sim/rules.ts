import type { CookingDish, Direction, Dish, Item, PlayerId } from './model'

export const PLAYERS: readonly PlayerId[] = [1, 2]
export const DISHES = ['pickle', 'grilledFish', 'shrimpSatay'] as const
export const HZ = 60
export const EMOTE_VISIBLE_TICKS = 1.5 * HZ
export const EMOTE_COOLDOWN_TICKS = 2 * HZ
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
  burger: { name: 'Burger', points: 200, route: 'Roti + daging panggang + selada potong → Susun' },
  sushi: { name: 'Sushi', points: 190, route: 'Nasi + ikan potong + rumput laut → Gulung' },
  pizza: { name: 'Pizza', points: 230, route: 'Adonan + keju + tomat potong → Susun → Panggang' },
  friedRice: { name: 'Nasi goreng', points: 240, route: 'Nasi + telur + ayam potong → Campur → Goreng' },
  fruitIce: { name: 'Es buah', points: 170, route: 'Buah potong + susu + es → Campur' },
  seafood: { name: 'Seafood platter', points: 360, route: 'Sate udang + ikan bakar + cumi matang → Susun' },
}

export const ITEMS: Record<Item, { name: string, icon: string }> = {
  cucumber: { name: 'Timun', icon: '🥒' },
  fish: { name: 'Ikan mentah', icon: '🐟' },
  shrimp: { name: 'Udang mentah', icon: '🦐' },
  skeweredShrimp: { name: 'Tusuk udang', icon: '🍢' },
  pickle: { name: MENU.pickle.name, icon: '🥗' },
  grilledFish: { name: MENU.grilledFish.name, icon: '🐟' },
  shrimpSatay: { name: MENU.shrimpSatay.name, icon: '🍤' },
  burger: { name: MENU.burger.name, icon: '🍔' },
  sushi: { name: MENU.sushi.name, icon: '🍣' },
  pizza: { name: MENU.pizza.name, icon: '🍕' },
  friedRice: { name: MENU.friedRice.name, icon: '🍳' },
  fruitIce: { name: MENU.fruitIce.name, icon: '🍨' },
  seafood: { name: MENU.seafood.name, icon: '🍱' },
  bun: { name: 'Roti', icon: '🥯' }, beef: { name: 'Daging', icon: '🥩' },
  lettuce: { name: 'Selada', icon: '🥬' }, rice: { name: 'Nasi', icon: '🍚' },
  seaweed: { name: 'Rumput laut', icon: '🌿' }, dough: { name: 'Adonan', icon: '🫓' },
  cheese: { name: 'Keju', icon: '🧀' }, tomato: { name: 'Tomat', icon: '🍅' },
  egg: { name: 'Telur', icon: '🥚' }, chicken: { name: 'Ayam', icon: '🍗' },
  fruit: { name: 'Buah', icon: '🍓' }, milk: { name: 'Susu', icon: '🥛' },
  ice: { name: 'Es', icon: '🧊' }, squid: { name: 'Cumi', icon: '🦑' },
  beefCooked: { name: 'Daging panggang', icon: '🥩' }, lettuceCut: { name: 'Selada potong', icon: '🥬' },
  fishCut: { name: 'Ikan potong', icon: '🐟' }, tomatoCut: { name: 'Tomat potong', icon: '🍅' },
  chickenCut: { name: 'Ayam potong', icon: '🍗' }, fruitCut: { name: 'Buah potong', icon: '🍓' },
  squidCooked: { name: 'Cumi matang', icon: '🦑' }, pizzaReady: { name: 'Pizza siap panggang', icon: '🍕' },
  riceReady: { name: 'Nasi siap goreng', icon: '🍳' },
  potato: { name: 'Kentang panas', icon: '🥔' },
}

export const WAVES: readonly { tick: number, direction: Direction, dish: Extract<CookingDish, Dish> }[] = [
  { tick: 12 * HZ, direction: 1, dish: 'shrimpSatay' },
  { tick: 30 * HZ, direction: -1, dish: 'grilledFish' },
  { tick: 48 * HZ, direction: 1, dish: 'grilledFish' },
  { tick: 66 * HZ, direction: -1, dish: 'shrimpSatay' },
  { tick: 84 * HZ, direction: 1, dish: 'shrimpSatay' },
  { tick: 102 * HZ, direction: -1, dish: 'shrimpSatay' },
]

export function isDish(item: Item): item is Dish {
  return Object.hasOwn(MENU, item)
}
