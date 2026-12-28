import type { SmashState } from './sim'
import type { Arena, Difficulty } from './rules'

export const RIVALS = [
  { name: 'Lani', arena: 'indoor', difficulty: 'relaxed', pattern: 'Sering Pukul ke tengah.', mission: 'Menangkan satu reli dengan minimal empat kontak.', training: 'rally' },
  { name: 'Bayu', arena: 'sunset', difficulty: 'normal', pattern: 'Bertahan di belakang.', mission: 'Cetak poin langsung dari Drop.', training: 'aim' },
  { name: 'Sora', arena: 'sakura', difficulty: 'normal', pattern: 'Sering maju ke net.', mission: 'Cetak poin langsung dari Lob.', training: 'aim' },
  { name: 'Arka', arena: 'frozen', difficulty: 'hard', pattern: 'Mencari Smash dari umpan tinggi.', mission: 'Kembalikan satu Smash dengan Blok.', training: 'block' },
  { name: 'Kirana', arena: 'neon', difficulty: 'hard', pattern: 'Mengubah pola setelah kehilangan dua poin berturut-turut.', mission: 'Cetak poin langsung dengan tiga jenis pukulan.', training: 'free' },
] as const satisfies readonly { name: string, arena: Arena, difficulty: Difficulty, pattern: string, mission: string, training: string }[]

const KEY = 'smash-tour-v1'
const empty = () => RIVALS.map(() => 0)
export const MEDALS = ['Belum menang', 'Perunggu', 'Perak', 'Emas']

export function loadTour(): { medals: number[], message: string } {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { medals: empty(), message: '' }
    const data = JSON.parse(raw)
    if (data?.version === 1 && Array.isArray(data.medals) && data.medals.length === RIVALS.length
      && data.medals.every((value: number) => Number.isInteger(value) && value >= 0 && value <= 3)) {
      return { medals: data.medals, message: '' }
    }
  } catch {
    return { medals: empty(), message: 'Progres tur tidak bisa dibaca di perangkat ini.' }
  }
  return { medals: empty(), message: 'Data tur tidak valid. Kejuaraan dimulai dari awal.' }
}

export function saveTour(medals: number[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ version: 1, medals }))
    return ''
  } catch {
    return 'Progres tersimpan selama halaman ini terbuka.'
  }
}

export function medalFor(state: SmashState, rival: number) {
  if (state.winner !== 1) return 0
  const stats = state.stats[1]
  const missions = [stats.longWin, stats.direct.drop > 0, stats.direct.lob > 0, stats.blocks > 0,
    Object.values(stats.direct).filter(value => value > 0).length >= 3]
  return missions[rival] ? (state.score[2] <= 4 ? 3 : 2) : 1
}
