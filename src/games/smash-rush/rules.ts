export const MODES = ['classic', 'duel', 'chaos', 'team'] as const
export const ARENAS = ['indoor', 'sunset', 'frozen', 'sakura', 'neon', 'volcano'] as const
export const ULTIMATES = ['fire', 'ice', 'dash', 'ghost', 'tornado', 'guard'] as const
export const DIFFICULTIES = ['relaxed', 'normal', 'hard'] as const
export type SmashMode = typeof MODES[number]
export type Arena = typeof ARENAS[number]
export type Ultimate = typeof ULTIMATES[number]
export type Difficulty = typeof DIFFICULTIES[number]
export type Aim = -1 | 0 | 1
export type SmashRules = { mode: SmashMode, arena: Arena, hazards: boolean, ultimates: Record<1 | 2, Ultimate> }
export const DEFAULT_RULES: SmashRules = { mode: 'classic', arena: 'indoor', hazards: true, ultimates: { 1: 'fire', 2: 'fire' } }
export const MODE_NAMES = { classic: 'Classic', duel: 'Duel', chaos: 'Chaos', team: 'Reli Kompak' }
export const ARENA_NAMES = {
  indoor: 'Indoor Stadium', sunset: 'Sunset Beach', frozen: 'Frozen Arena',
  sakura: 'Sakura Garden', neon: 'Neon Rooftop', volcano: 'Volcano Court',
}
export const ULTIMATE_INFO = {
  fire: ['Fire Smash', 'Smash sah melaju 15% lebih cepat. Bertahanlah di tengah untuk mencoba Blok.'],
  ice: ['Frozen Shot', 'Lawan melambat setelah mengembalikan kok bertanda es. Lob memberi waktu pulih.'],
  dash: ['Thunder Dash', 'Bergerak cepat sesuai arah. Serang ruang yang ditinggalkan.'],
  ghost: ['Ghost Shuttle', 'Munculkan bayangan. Kok asli bergaris terang dan punya bayangan lantai.'],
  tornado: ['Tornado Shot', 'Lob memiliki lengkungan tambahan. Tunggu kok turun sebelum mengayun.'],
  guard: ['Perfect Guard', 'Perluas jangkauan raket. Pancing lawan berpindah dengan Lob dan Drop.'],
} satisfies Record<Ultimate, [string, string]>
export const EMOTES = ['❤️', '😂', '😭', '😤', '👏']
export const CHALLENGES = ['Pemenang pilih camilan', 'Yang kalah pilih arena berikutnya', 'Pemenang pilih lagu']

export function validAim(value: unknown): value is Aim {
  return value === -1 || value === 0 || value === 1
}

export function validRules(mode: SmashMode, arena: Arena, hazards: boolean, format: string) {
  return MODES.includes(mode) && ARENAS.includes(arena) && typeof hazards === 'boolean'
    && ['classic', 'series', 'point'].includes(format)
    && (mode !== 'chaos' || format !== 'point') && (mode !== 'team' || format === 'classic')
}
