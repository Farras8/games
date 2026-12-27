import type { MapId } from './catalog'
import type { Dish, MatchState, PlayerId } from './model'
import { HZ, MENU } from './rules'

type CampaignLevel = {
  name: string
  served: number
  score: number
  goal: string
  bonus: string
  menu: readonly Dish[]
  required?: Partial<Record<Dish, number>>
  task?: 'catch' | 'carry' | 'fire'
  count?: number
  hazard?: 'crack' | 'holes' | 'fire' | 'tentacle' | 'cannon' | 'flood'
  phases?: readonly (readonly Dish[])[]
  relayFinal?: boolean
  splitFinal?: boolean
  qualify: (state: MatchState) => boolean
}

const starter = ['pickle', 'grilledFish'] as const
const burgers = [...starter, 'burger'] as const
const transactions = (state: MatchState) => state.expansion!.transactions
const bothChefs = (state: MatchState) => transactions(state).some(entry => entry.player === 1)
  && transactions(state).some(entry => entry.player === 2)
const quality = (dish: Dish, minimum: number, count = 1) => (state: MatchState) =>
  transactions(state).filter(entry => entry.dish === dish && (entry.quality ?? 0) >= minimum).length >= count
const relays = (count: number) => (state: MatchState) => transactions(state).filter(entry => entry.relay).length >= count
const menuCount = (count: number) => (state: MatchState) => new Set(transactions(state).map(entry => entry.dish)).size >= count
const catches = (count: number) => (state: MatchState) => state.voyage!.caught[1] + state.voyage!.caught[2] >= count
const noHits = (state: MatchState) => state.voyage!.campaign!.hits === 0
const savedCargo = (state: MatchState) => state.voyage!.campaign!.rescuedCargo >= 2
const flawlessCarry = (state: MatchState) => state.voyage!.carry?.drops === 0
const noBurn = (state: MatchState) => state.expansion!.burnt === 0
const allFires = (state: MatchState) => state.voyage!.campaign!.fires > 0
  && state.voyage!.campaign!.fires === state.voyage!.campaign!.startedFires
const bothCaught = (state: MatchState) => state.voyage!.caught[1] > 0 && state.voyage!.caught[2] > 0
const qualifiedMenus = (state: MatchState) => (['burger', 'sushi', 'pizza', 'fruitIce'] as const).every(dish => quality(dish, 10)(state))
const waveServed = (state: MatchState) => transactions(state).some(entry => entry.wave)
const noTheft = (state: MatchState) => state.voyage!.campaign!.thefts === 0
const boss = (name: string, score: number, bonus: string, phases: CampaignLevel['phases'],
  qualify: CampaignLevel['qualify'], flags: Partial<CampaignLevel> = {}): CampaignLevel => ({
    name, served: phases!.reduce((total, part) => total + part.length, 0), score, goal: 'Selesaikan ketiga fase ' + name,
    bonus, menu: [], qualify, phases, ...flags,
  })

const regions: { name: string, map: MapId, levels: readonly CampaignLevel[] }[] = [
  { name: 'Pirate Bay', map: 'pirate', levels: [
    { name: 'Dermaga Pagi', served: 3, score: 300, goal: 'Sajikan tiga hidangan', bonus: 'Kedua koki menyajikan', menu: starter, qualify: bothChefs },
    { name: 'Burger Bajak Laut', served: 4, score: 520, goal: 'Empat sajian termasuk satu burger', bonus: 'Burger minimal dua bintang',
      menu: burgers, required: { burger: 1 }, qualify: quality('burger', 10) },
    { name: 'Peti Bergulir', served: 4, score: 540, goal: 'Sajikan empat hidangan', bonus: 'Sajikan bonus ombak', menu: burgers, qualify: waveServed },
    { name: 'Selat Kembar', served: 5, score: 680, goal: 'Lima sajian dan satu tangkapan saat dek retak', bonus: 'Dua estafet',
      menu: burgers, hazard: 'crack', task: 'catch', qualify: relays(2) },
    boss('Kapten Paruh', 760, 'Cegah camar mencuri bahan', [['grilledFish', 'grilledFish'], ['burger', 'burger'], ['burger']],
      noTheft, { relayFinal: true }),
  ] },
  { name: 'Tropical Sea', map: 'beach', levels: [
    { name: 'Pantai Surut', served: 4, score: 460, goal: 'Empat sajian sambil menghindari banjir', bonus: 'Tiga menu berbeda',
      menu: ['pickle', 'grilledFish', 'shrimpSatay'], hazard: 'flood', qualify: menuCount(3) },
    { name: 'Kios Es', served: 4, score: 580, goal: 'Empat sajian termasuk dua es buah', bonus: 'Satu es buah Perfect',
      menu: [...starter, 'fruitIce'], required: { fruitIce: 2 }, qualify: quality('fruitIce', 25) },
    { name: 'Arus Balik', served: 5, score: 650, goal: 'Sajikan lima hidangan saat arus berubah', bonus: 'Pungut dua barang bawaan ombak',
      menu: ['grilledFish', 'shrimpSatay', 'fruitIce'], hazard: 'flood', qualify: savedCargo },
    { name: 'Peti Berdua', served: 4, score: 550, goal: 'Antar satu peti berat dan sajikan empat hidangan', bonus: 'Peti sampai tanpa diturunkan',
      menu: [...starter, 'fruitIce'], task: 'carry', qualify: flawlessCarry },
    boss('Ratu Karang', 840, 'Dua tangkapan berhasil', [['fruitIce', 'fruitIce'], ['grilledFish', 'grilledFish'], ['burger', 'fruitIce']],
      catches(2), { hazard: 'flood' }),
  ] },
  { name: 'Frozen Ocean', map: 'frozen', levels: [
    { name: 'Pelabuhan Es', served: 4, score: 510, goal: 'Sajikan empat hidangan di dek es', bonus: 'Gunakan satu Ultimate',
      menu: burgers, qualify: state => state.voyage!.effects[1].ready > 0 || state.voyage!.effects[2].ready > 0 },
    { name: 'Gulung Cepat', served: 5, score: 710, goal: 'Lima sajian termasuk dua sushi', bonus: 'Satu sushi Perfect',
      menu: [...starter, 'sushi'], required: { sushi: 2 }, qualify: quality('sushi', 25) },
    { name: 'Retak Dingin', served: 5, score: 740, goal: 'Sajikan lima hidangan', bonus: 'Kedua koki bertahan di dek',
      menu: ['grilledFish', 'sushi', 'burger'], hazard: 'holes', qualify: noHits },
    { name: 'Jembatan Beku', served: 5, score: 760, goal: 'Lima sajian dan dua tangkapan', bonus: 'Kedua koki menangkap',
      menu: ['grilledFish', 'sushi', 'burger'], hazard: 'crack', task: 'catch', count: 2, qualify: bothCaught },
    boss('Walrus Utara', 900, 'Tiga estafet', [['sushi', 'sushi'], ['burger', 'burger'], ['sushi', 'grilledFish']], relays(3), { relayFinal: true }),
  ] },
  { name: 'Volcano Island', map: 'volcano', levels: [
    { name: 'Jalur Bara', served: 5, score: 670, goal: 'Sajikan lima hidangan sambil menghindari petak panas', bonus: 'Hindari semua petak aktif',
      menu: ['grilledFish', 'shrimpSatay', 'burger'], hazard: 'cannon', qualify: noHits },
    { name: 'Oven Gunung', served: 5, score: 820, goal: 'Lima sajian termasuk dua pizza', bonus: 'Dua pizza Perfect',
      menu: ['grilledFish', 'shrimpSatay', 'pizza'], required: { pizza: 2 }, qualify: quality('pizza', 25, 2) },
    { name: 'Alarm Merah', served: 5, score: 790, goal: 'Lima sajian dan padamkan satu api', bonus: 'Tidak ada masakan hangus',
      menu: ['grilledFish', 'shrimpSatay', 'pizza'], hazard: 'fire', task: 'fire', qualify: noBurn },
    { name: 'Baki Membara', served: 6, score: 920, goal: 'Enam sajian dan antar baki berat', bonus: 'Tiga estafet',
      menu: ['grilledFish', 'burger', 'pizza'], task: 'carry', qualify: relays(3) },
    boss('Naga Tungku', 1000, 'Padamkan semua api secara manual', [['pizza', 'pizza'], ['shrimpSatay', 'shrimpSatay'], ['pizza', 'burger']],
      allFires, { hazard: 'fire', task: 'fire' }),
  ] },
  { name: 'Ghost Waters', map: 'ghost', levels: [
    { name: 'Lampu Padam', served: 5, score: 700, goal: 'Sajikan lima hidangan', bonus: 'Saji saat lampu redup',
      menu: ['grilledFish', 'shrimpSatay', 'sushi'], qualify: state => transactions(state).some(entry => entry.dark) },
    { name: 'Wajan Hantu', served: 5, score: 840, goal: 'Lima sajian termasuk dua nasi goreng', bonus: 'Satu nasi goreng Perfect',
      menu: ['grilledFish', 'shrimpSatay', 'friedRice'], required: { friedRice: 2 }, qualify: quality('friedRice', 25) },
    { name: 'Rak Berpindah', served: 6, score: 920, goal: 'Sajikan enam hidangan', bonus: 'Selesai tanpa membuang bahan',
      menu: ['grilledFish', 'sushi', 'friedRice'], qualify: state => state.voyage!.campaign!.discarded === 0 },
    { name: 'Bisikan Dapur', served: 5, score: 800, goal: 'Lima sajian dengan peran bergantian', bonus: 'Dua estafet setelah bertukar peran',
      menu: ['grilledFish', 'burger', 'friedRice'], qualify: state => transactions(state).slice(2).filter(entry => entry.relay).length >= 2 },
    boss('Nakhoda Kabut', 1050, 'Tiga menu berbeda', [['friedRice', 'friedRice'], ['sushi', 'sushi'], ['burger', 'friedRice']], menuCount(3)),
  ] },
  { name: 'Kraken’s Territory', map: 'space', levels: [
    { name: 'Jejak Tinta', served: 5, score: 790, goal: 'Lima sajian di antara tentakel', bonus: 'Hindari semua sapuan',
      menu: ['grilledFish', 'shrimpSatay', 'burger'], hazard: 'tentacle', qualify: noHits },
    { name: 'Pesta Laut', served: 4, score: 870, goal: 'Empat sajian termasuk satu seafood platter', bonus: 'Kerjakan platter berdua',
      menu: ['grilledFish', 'shrimpSatay', 'seafood'], required: { seafood: 1 },
      qualify: state => transactions(state).some(entry => entry.dish === 'seafood' && entry.relay) },
    { name: 'Dek Pecah', served: 5, score: 850, goal: 'Lima sajian di dek retak', bonus: 'Kedua koki tetap di dek',
      menu: ['grilledFish', 'shrimpSatay', 'seafood'], hazard: 'holes', qualify: noHits },
    { name: 'Pasang Tinggi', served: 5, score: 900, goal: 'Lima sajian dan antar peti berat', bonus: 'Tiga tangkapan',
      menu: ['grilledFish', 'shrimpSatay', 'seafood'], task: 'carry', hazard: 'flood', qualify: catches(3) },
    boss('King Kraken', 1200, 'Platter akhir minimal dua bintang', [['grilledFish', 'shrimpSatay', 'sushi'], ['shrimpSatay', 'shrimpSatay', 'burger'], ['seafood']],
      quality('seafood', 10), { hazard: 'tentacle', relayFinal: true }),
  ] },
  { name: 'Royal Kitchen', map: 'pirate', levels: [
    { name: 'Jamuan Istana', served: 5, score: 880, goal: 'Lima sajian dengan rotasi menu', bonus: 'Combo tiga sajian',
      menu: ['burger', 'sushi', 'fruitIce', 'pizza'], qualify: state => state.expansion!.bestCombo >= 3 },
    { name: 'Resep Kerajaan', served: 4, score: 860, goal: 'Sajikan burger, sushi, pizza, dan es buah', bonus: 'Semua minimal dua bintang',
      menu: ['burger', 'sushi', 'pizza', 'fruitIce'], required: { burger: 1, sushi: 1, pizza: 1, fruitIce: 1 }, qualify: qualifiedMenus },
    { name: 'Meriam Emas', served: 6, score: 980, goal: 'Enam sajian di bawah tembakan', bonus: 'Kedua koki lolos dari semua tembakan',
      menu: ['burger', 'sushi', 'pizza'], hazard: 'cannon', qualify: noHits },
    { name: 'Pawai Jamuan', served: 6, score: 1050, goal: 'Enam sajian dan antar meja berat', bonus: 'Empat estafet',
      menu: ['pizza', 'fruitIce', 'friedRice'], task: 'carry', qualify: relays(4) },
    boss('Admiral Royal', 1380, 'Kedua koki menyajikan pada fase akhir',
      [['burger', 'sushi', 'pizza'], ['friedRice', 'fruitIce', 'shrimpSatay'], ['seafood', 'seafood']], bothChefs,
      { splitFinal: true, hazard: 'cannon' }),
  ] },
]

export const CAMPAIGN = regions.flatMap((region, regionIndex) => region.levels.map((level, index) => ({
  ...level, region: region.name, map: region.map, id: (regionIndex + 1) + '-' + (index + 1),
  seconds: level.phases ? 180 : index === 0 ? 90 : index === 1 ? 105 : 120,
})))

export type CampaignState = { phase: number, before: number, transition: number, caughtOnCrack: number, thefts: number,
  hits: number, rescuedCargo: number, fires: number, startedFires: number, discarded: number, served: number }
export const campaignLevel = (state: MatchState) => CAMPAIGN[state.expansion?.settings.level ?? 0]
export const campaignActive = (state: MatchState) => state.expansion?.settings.mode === 'campaign' && Boolean(state.voyage?.campaign)
export const campaignBoss = (state: MatchState) => campaignActive(state) && Boolean(campaignLevel(state).phases)

export function campaignMenu(state: MatchState): readonly Dish[] {
  const level = campaignLevel(state)
  if (level.phases) {
    const progress = state.voyage!.campaign!
    const phase = level.phases[Math.min(progress.phase, level.phases.length - 1)]
    const served = transactions(state).slice(progress.before)
    return [...new Set(phase.filter(dish => served.filter(entry => entry.dish === dish).length < phase.filter(entry => entry === dish).length))]
  }
  if (level.menu.length <= 3) return level.menu
  const served = transactions(state).map(entry => entry.dish)
  const waiting = level.menu.filter(dish => !served.includes(dish))
  return [...waiting, ...level.menu.filter(dish => !waiting.includes(dish))].slice(0, 3)
}

export function campaignTicketAllowed(state: MatchState, dish: Dish, cooks: number, player: PlayerId) {
  if (!campaignBoss(state)) return true
  const progress = state.voyage!.campaign!
  const level = campaignLevel(state)
  const phases = level.phases!
  if (progress.transition || progress.phase >= phases.length || !campaignMenu(state).includes(dish)) return false
  if (progress.phase === phases.length - 1) {
    if (level.relayFinal && !transactions(state).slice(progress.before).some(entry => entry.relay) && cooks !== 3) return false
    if (level.splitFinal && transactions(state).slice(progress.before).some(entry => entry.player === player)) return false
  }
  return true
}

export function campaignServed(state: MatchState) {
  if (!campaignActive(state)) return
  const progress = state.voyage!.campaign!
  progress.served++
  const phases = campaignLevel(state).phases
  if (!phases || progress.served - progress.before < phases[progress.phase].length) return
  progress.before = progress.served
  progress.phase++
  if (progress.phase < phases.length) progress.transition = 2 * HZ
}

export function campaignStars(state: MatchState) {
  const progress = state.voyage?.campaign
  if (!progress) return 0
  const level = campaignLevel(state)
  const orders = transactions(state)
  const required = Object.entries(level.required ?? {})
  if (progress.served < level.served || required.some(([dish, count]) => orders.filter(entry => entry.dish === dish).length < count)) return 0
  if (level.task === 'catch' && (level.count ? catches(level.count)(state) === false : progress.caughtOnCrack < 1)) return 0
  if (level.task === 'carry' && !state.voyage!.carry?.delivered) return 0
  if (level.task === 'fire' && progress.fires < 1) return 0
  if (level.phases && progress.phase < level.phases.length) return 0
  if (orders.reduce((sum, entry) => sum + entry.points, 0) < level.score) return 1
  return level.qualify(state) ? 3 : 2
}

export function campaignStatus(state: MatchState) {
  const progress = state.voyage!.campaign!
  const level = campaignLevel(state)
  const phases = level.phases
  if (!phases) return level.name + ' · ' + progress.served + '/' + level.served
  const phase = Math.min(progress.phase, phases.length - 1)
  return progress.transition ? 'Bersiap untuk fase ' + (phase + 1)
    : 'Fase ' + (phase + 1) + ' · ' + (campaignMenu(state).map(dish => MENU[dish].name).join(' / ') || 'Selesai')
}
