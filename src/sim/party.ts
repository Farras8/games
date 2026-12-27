import { distanceSquared } from './arena'
import type { FrameInput, MatchEvent, MatchState, PlayerId, Position } from './model'
import { HZ, PLAYERS } from './rules'
import { chopQuality, flightPosition, throwCargo } from './voyage'

export const PARTY_GAMES = {
  tomato: { name: 'Tomato Fight', seconds: 45, goal: 'Tahan Taruh, bidik dan lepas untuk melempar tomat. Kena lawan mendapat satu poin.' },
  potato: { name: 'Potato Panic', seconds: 45, goal: 'Oper kentang mendekati pasangan. Setiap sembilan detik, pemain terakhir yang memegangnya terkena ledakan.' },
  chop: { name: 'Chop Master', seconds: 30, goal: 'Tekan Aksi di zona hijau untuk tiga poin atau zona kuning untuk satu poin.' },
  fish: { name: 'Catch the Fish', seconds: 40, goal: 'Dekati bayangan ikan dan tekan Aksi. Ikan emas bernilai tiga poin.' },
  standing: { name: 'Last Chef Standing', seconds: 45, goal: 'Masuk ke zona aman sebelum dek runtuh. Tekan Aksi di tengah zona untuk mengklaimnya.' },
  thief: { name: 'Food Thief', seconds: 50, goal: 'Pungut bahan dari tengah atau rak lawan. Setorkan ke markas sendiri.' },
  memory: { name: 'Memory Kitchen', seconds: 45, goal: 'Ingat urutan ikon, lalu kunjungi rak dan tekan Aksi sesuai urutan.' },
  lava: { name: 'Floor is Lava', seconds: 45, goal: 'Masuk ke zona aman sebelum tiap guncangan. Bertahan di dalam zona memberi satu poin.' },
  treasure: { name: 'Treasure Rush', seconds: 40, goal: 'Ambil maksimal tiga koin per perjalanan, lalu setor ke peti sendiri.' },
  blind: { name: 'Blind Cooking', seconds: 60, goal: 'Pembaca mengingat resep dan memberi petunjuk. Peracik mengambil bahan dengan urutan yang benar. Peran bertukar di tengah ronde.' },
} as const
export type PartyGame = keyof typeof PARTY_GAMES

export function createParty(game: PartyGame, first: PlayerId, seed: number) {
  return {
    game, score: { 1: 0, 2: 0 }, safeUntil: { 1: 0, 2: 0 }, timing: { 1: 18, 2: 18 },
    holder: first, release: 0, air: false, endsAt: PARTY_GAMES[game].seconds * HZ, tieBreak: false,
    seed, localRound: 0, best: { 1: 0, 2: 0 }, bestAt: { 1: 0, 2: 0 }, index: { 1: 0, 2: 0 },
    stock: { 1: 0, 2: 0 }, taken: [] as number[], claimed: false, completed: false,
  }
}
export type PartyState = ReturnType<typeof createParty>

export function partyInstruction(state: MatchState, player: PlayerId) {
  const party = state.party!
  if (party.game === 'chop' || party.tieBreak) return 'Tepatkan!'
  if (party.game === 'potato') return party.holder === player && !party.air ? 'Pegang kentang' : 'Siap menerima'
  if (party.game === 'fish') return 'Tangkap'
  if (party.game === 'lava' || party.game === 'standing') return 'Zona aman'
  if (party.game === 'thief' || party.game === 'treasure') return party.stock[player] ? 'Setor / Ambil' : 'Ambil'
  if (party.game === 'memory' || party.game === 'blind') return 'Pilih bahan'
  return 'Bidik tomat'
}

export function updateParty(state: MatchState, input: FrameInput, events: MatchEvent[]) {
  const party = state.party!
  const flights = state.voyage!.flights
  if (party.game === 'chop' || party.tieBreak) {
    for (const player of PLAYERS) {
      const elapsed = state.tick - party.timing[player] - (input[player].timingLead ?? 0)
      if (state.tick - party.timing[player] >= 78) party.timing[player] = state.tick + 18
      if (elapsed < 0 || elapsed >= 72 || !input[player].interactPressed) continue
      const stars = chopQuality(elapsed, false)
      const value = stars === 3 ? 3 : stars === 2 ? 1 : 0
      party.score[player] += value
      party.timing[player] = state.tick + 18
      events.push({ kind: 'special', player, message: value ? '+' + value : 'Meleset' })
    }
  } else if (party.game === 'potato' || party.game === 'tomato') {
    const potato = party.game === 'potato'
    for (const player of PLAYERS) {
      const aim = input[player].throwDirection
      const canThrow = !potato || (party.holder === player && !party.air && state.tick >= party.release)
      if (!aim || !canThrow) continue
      if (!potato && flights.some(flight => flight.owner === player)) continue
      state.chefs[player].held = potato ? 'potato' : 'tomato'
      throwCargo(state, player, aim.horizontal + aim.vertical * 2, -aim.horizontal + aim.vertical * 2, events)
      if (potato) party.air = true
    }
    state.voyage!.flights = flights.filter(flight => {
      const peer = flight.owner === 1 ? 2 : 1
      const point = flightPosition(flight, state.tick)
      if (state.tick > flight.start + 3 && near(point, state.chefs[peer].position, .85)) {
        if (potato) {
          party.air = false
          party.holder = peer
          party.release = state.tick + HZ / 2
          return false
        }
        if (party.safeUntil[peer] <= state.tick) {
          party.score[flight.owner]++
          party.safeUntil[peer] = state.tick + HZ
          events.push({ kind: 'special', player: flight.owner, message: 'Kena! +1' })
          return false
        }
      }
      if (state.tick >= flight.end && potato) party.air = false
      return state.tick < flight.end
    })
    if (potato) {
      for (const player of PLAYERS) state.chefs[player].held = player === party.holder && !party.air ? 'potato' : null
      if (state.tick > 0 && state.tick % (9 * HZ) === 0) {
        const player = party.holder
        party.score[player]--
        party.air = false
        party.release = state.tick + HZ / 2
        state.voyage!.flights = []
        events.push({ kind: 'special', player, message: 'Meledak!' })
      }
    } else for (const player of PLAYERS) state.chefs[player].held = 'tomato'
  } else updateActivity(state, input, events)
  state.tick++
  if (party.completed) return true
  if (state.tick < party.endsAt) return false
  if (party.game === 'blind') return true
  if (party.game === 'memory' && party.score[1] === party.score[2] && party.bestAt[1] !== party.bestAt[2]) return true
  if (party.score[1] !== party.score[2] || party.tieBreak) return true
  party.tieBreak = true
  party.endsAt = state.tick + 10 * HZ
  party.timing = { 1: state.tick + 18, 2: state.tick + 18 }
  state.voyage!.flights = []
  for (const player of PLAYERS) state.chefs[player].held = null
  events.push({ kind: 'special', message: 'Seri · Chop Master 10 detik' })
  return false
}

const near = (a: Position, b: Position, distance: number) => distanceSquared(a, b) <= distance ** 2

export const memoryIcons = ['🥒', '🐟', '🍤', '🍞', '🧀', '🍓']
const memoryRacks: readonly Position[] = [
  { x: 2.5, y: 2.5 }, { x: 2.5, y: 4.5 }, { x: 2.5, y: 6.5 },
  { x: 12.5, y: 2.5 }, { x: 12.5, y: 4.5 }, { x: 12.5, y: 6.5 },
]
const fishSpots = [
  { x: 6.5, y: 2.7 }, { x: 8.5, y: 6.3 }, { x: 7.5, y: 4.5 }, { x: 6.2, y: 6.3 }, { x: 8.7, y: 2.7 },
]
const coins = [
  { x: 7.5, y: 1.5 }, { x: 7.5, y: 4.5 }, { x: 7.5, y: 7.5 }, { x: 3.5, y: 4.5 }, { x: 11.5, y: 4.5 },
]
const bases = { 1: { x: 1.5, y: 4.5 }, 2: { x: 13.5, y: 4.5 } }
const baseFor = (state: MatchState, player: PlayerId) => bases[state.round % 2 ? player : player === 1 ? 2 : 1]

export function partyPattern(state: MatchState) {
  const party = state.party!
  const blind = party.game === 'blind'
  const length = blind ? 3 : Math.min(6, 3 + Math.floor(state.tick / (10 * HZ)))
  const seed = party.seed + (blind ? party.localRound * 7 : length * 11)
  return Array.from({ length }, (_, index) => ((Math.imul(seed, 1664525) + index * 8 + index * index * 3) >>> 0) % memoryIcons.length)
}

export const readerFor = (state: MatchState): PlayerId => state.tick < 30 * HZ ? 1 : 2
export const partyZone = (state: MatchState) => fishSpots[(state.party!.seed + Math.floor(state.tick / (5 * HZ))) % fishSpots.length]

export function partyTargets(state: MatchState): { position: Position, icon: string }[] {
  const party = state.party
  if (!party || party.tieBreak) return []
  switch (party.game) {
    case 'fish': return party.claimed ? [] : [{ position: fishSpots[(party.seed + party.localRound) % fishSpots.length], icon: party.localRound % 4 === 3 ? '⭐' : '🐟' }]
    case 'lava':
    case 'standing': return [{ position: partyZone(state), icon: '◎' }]
    case 'memory':
    case 'blind': return memoryRacks.map((position, index) => ({ position, icon: memoryIcons[index] }))
    case 'thief':
    case 'treasure': return [
      ...coins.flatMap((position, index) => party.taken.includes(index) ? [] : [{ position, icon: party.game === 'thief' ? '🍅' : '●' }]),
      ...PLAYERS.map(player => ({ position: baseFor(state, player), icon: 'P' + player })),
    ]
    default: return []
  }
}

function updateActivity(state: MatchState, input: FrameInput, events: MatchEvent[]) {
  const party = state.party!
  const order: PlayerId[] = [state.priority, state.priority === 1 ? 2 : 1]
  if (party.game === 'fish') {
    const round = Math.floor(state.tick / (3 * HZ))
    if (round !== party.localRound) {
      party.localRound = round
      party.claimed = false
    }
    const point = partyTargets(state)[0]?.position
    if (!point) return
    const hunters = order.filter(player => input[player].interactPressed && near(point, state.chefs[player].position, 1.15))
    if (!hunters.length) return
    if (hunters.length === 2) state.priority = hunters[1]
    party.claimed = true
    const value = round % 4 === 3 ? 3 : 1
    party.score[hunters[0]] += value
    events.push({ kind: 'special', player: hunters[0], message: 'Ikan +' + value })
    return
  }
  if (party.game === 'lava' || party.game === 'standing') {
    if ((state.tick + 1) % (5 * HZ)) return
    const zone = partyZone(state)
    const radius = party.game === 'standing' ? Math.max(1.8, 4.9 - state.tick / (20 * HZ)) : 2.7
    const safe = PLAYERS.filter(player => near(zone, state.chefs[player].position, radius))
    if (party.game === 'standing' && safe.length < 2) {
      if (safe.length === 0) party.score[1] = party.score[2] = 0
      else party.score[safe[0]] += 100
      party.completed = true
    } else for (const player of safe) {
      party.score[player] += near(zone, state.chefs[player].position, 1.15) && party.game === 'standing' ? 2 : 1
      events.push({ kind: 'special', player, message: 'Aman!' })
    }
    return
  }
  if (party.game === 'thief' || party.game === 'treasure') {
    if (state.tick % (5 * HZ) === 0) party.taken = []
    for (const player of order) {
      if (!input[player].interactPressed) continue
      const at = state.chefs[player].position
      if (party.stock[player] && near(at, baseFor(state, player), 1.15)) {
        party.score[player] += party.stock[player]
        events.push({ kind: 'special', player, message: 'Setor +' + party.stock[player] })
        party.stock[player] = 0
        continue
      }
      if (party.stock[player] >= (party.game === 'treasure' ? 3 : 1)) continue
      const index = coins.findIndex((position, id) => !party.taken.includes(id) && near(at, position, 1.15))
      if (index < 0) continue
      party.taken.push(index)
      party.stock[player]++
      events.push({ kind: 'special', player, message: 'Dibawa · ' + party.stock[player] })
    }
    return
  }
  const blind = party.game === 'blind'
  const playerRole = readerFor(state)
  if (blind && state.tick === 30 * HZ) party.index = { 1: 0, 2: 0 }
  if (!blind && state.tick > 0 && state.tick % (10 * HZ) === 0) party.index = { 1: 0, 2: 0 }
  for (const player of PLAYERS) {
    if (!input[player].interactPressed || (blind && player === playerRole) || (!blind && state.tick % (10 * HZ) < 2 * HZ)) continue
    const id = memoryRacks.findIndex(position => near(position, state.chefs[player].position, 1.15))
    if (id < 0) continue
    const pattern = partyPattern(state)
    if (id !== pattern[party.index[player]]) {
      party.index[player] = 0
      events.push({ kind: 'special', player, message: 'Ulangi urutan' })
      continue
    }
    party.index[player]++
    if (party.index[player] < pattern.length) {
      events.push({ kind: 'special', player, message: 'Benar · ' + party.index[player] + '/' + pattern.length })
      continue
    }
    party.index[player] = 0
    if (blind) {
      party.score[player]++
      party.localRound++
      party.completed = party.score[1] + party.score[2] >= 3
      events.push({ kind: 'special', player, message: 'Hidangan lengkap!' })
    } else if (pattern.length > party.best[player]) {
      party.score[player] = party.best[player] = pattern.length
      party.bestAt[player] = state.tick
      events.push({ kind: 'special', player, message: 'Urutan ' + pattern.length + ' tepat!' })
    }
  }
}
