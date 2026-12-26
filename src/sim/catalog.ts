import type { PlayerId } from './model'

export const MODES = {
  classic: { name: 'Classic Versus', goal: 'Skor tertinggi setelah 120 detik.' },
  coop: { name: 'Co-op Survival', goal: 'Bertahan 120 detik dengan setidaknya satu hati.' },
  chaos: { name: 'Chaos Mode', goal: 'Kejar skor tertinggi saat gangguan muncul setiap 15 detik.' },
  speed: { name: 'Speed Run', goal: 'Sajikan 10 pesanan sebelum lawan. Batas 180 detik.' },
  practice: { name: 'Practice Mode', goal: 'Berlatih sendiri dan coba resep serta efek.' },
} as const

export const MAPS = {
  pirate: { name: 'Pirate Ship', hint: 'Ombak menggeser sajian dan bahan di dek.', color: 0xc98d54 },
  frozen: { name: 'Frozen Kitchen', hint: 'Es membuat koki selip saat berbelok atau berhenti.', color: 0x91c1cb },
  volcano: { name: 'Volcano Island', hint: 'Petak panas memperlambat koki.', color: 0x947362 },
  ghost: { name: 'Ghost Restaurant', hint: 'Saat lampu redup, barang lepas berpindah ke sisi seberang.', color: 0xa695bd },
  space: { name: 'Space Kitchen', hint: 'Barang melayang dan memantul dari dinding.', color: 0x809cb4 },
  beach: { name: 'Tropical Beach', hint: 'Sapuan ombak mendorong koki dan barang di jalur aktif.', color: 0xe1ba7c },
} as const

export const POWERS = {
  pan: { name: 'Golden Pan', icon: '🍳' }, boots: { name: 'Speed Boots', icon: '👟' },
  ice: { name: 'Ice Cube', icon: '🧊' }, double: { name: 'Double Score', icon: '✦' },
  magnet: { name: 'Magnet', icon: '🧲' }, shield: { name: 'Shield', icon: '🛡️' },
} as const
export const CHAOS = { storm: 'Badai', spin: 'Kapal berputar', stove: 'Kompor rusak' } as const
export const EMOTES = ['❤️', '😂', '😭', '😡', '😜'] as const
export const CHEF_STYLES = ['Kapten', 'Pelaut', 'Penyelam', 'Penjelajah'] as const
export const APRONS = ['#8be0d2', '#ffab86', '#b4baff', '#f0cd73', '#d5ec91', '#fcf1d9'] as const
export const HATS = ['Topi koki', 'Bandana', 'Topi pelaut', 'Topi kapten'] as const
export const ACCESSORIES = ['Polos', 'Syal', 'Kacamata'] as const

export type Mode = keyof typeof MODES
export type MapId = keyof typeof MAPS
export type Power = keyof typeof POWERS
export type Chaos = keyof typeof CHAOS
export type Profile = { name: string, character: number, apron: number, hat: number, accessory: number, emote: number }
export type Settings = { mode: Mode, map: MapId, bestOf: 1 | 3, arcade: boolean, sudden: boolean }
export type Challenge = { id: number, revision: number, votes: Record<PlayerId, boolean> }
export const DEFAULT_SETTINGS: Settings = { mode: 'classic', map: 'pirate', bestOf: 1, arcade: false, sudden: false }
export const SOCIAL_CHALLENGES = ['Yang kalah traktir es krim', 'Pemenang pilih film', 'Yang kalah tirukan suara kapten']
export const TEAM_CHALLENGES = ['Layani 12 pesanan bersama', 'Selesaikan ronde tanpa masakan hangus']

export function defaultProfile(player: PlayerId): Profile {
  return { name: '', character: player - 1, apron: player - 1, hat: 0, accessory: 0, emote: player - 1 }
}
export function playerName(profile: Profile | undefined, player: PlayerId) {
  return profile?.name || 'Koki ' + player
}
export function cleanProfile(value: Partial<Profile> | null, player: PlayerId): Profile {
  const defaults = defaultProfile(player)
  const pick = (key: Exclude<keyof Profile, 'name'>, limit: number) => {
    const index = value?.[key]
    return typeof index === 'number' && Number.isInteger(index) && index >= 0 && index < limit ? index : defaults[key]
  }
  const name = typeof value?.name === 'string'
    ? [...value.name.slice(0, 128).replace(/[\u0000-\u001f\u007f]/g, '').trim()].slice(0, 16).join('') : ''
  return { name, character: pick('character', 4), apron: pick('apron', 6), hat: pick('hat', 4), accessory: pick('accessory', 3), emote: pick('emote', 5) }
}
export function parseSettings(value: Partial<Settings> | null, practice = false): Settings | null {
  const { mode, map, bestOf, arcade, sudden } = value ?? {}
  if (!mode || !Object.hasOwn(MODES, mode) || (!practice && mode === 'practice')
    || !map || !Object.hasOwn(MAPS, map) || (bestOf !== 1 && bestOf !== 3)
    || typeof arcade !== 'boolean' || typeof sudden !== 'boolean') return null
  const series = mode === 'coop' || mode === 'practice' ? 1 : bestOf
  return { mode, map, bestOf: series, arcade: mode === 'chaos' || mode === 'coop' || ((mode === 'classic' || mode === 'practice') && arcade),
    sudden: mode === 'speed' || series === 3 || ((mode === 'classic' || mode === 'chaos') && sudden) }
}
