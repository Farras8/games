const profileKey = (player: 1 | 2) => 'duo-name-' + player
const soundKey = 'duo-sound'
const names: Partial<Record<1 | 2, string>> = {}
let sound: boolean | undefined

export function cleanName(value: unknown) {
  return typeof value === 'string'
    ? [...value.slice(0, 128).replace(/[\u0000-\u001f\u007f]/g, '').trim()].slice(0, 16).join('')
    : ''
}

export function displayName(player: 1 | 2): string | undefined {
  if (names[player] !== undefined) return names[player]
  try { return localStorage.getItem(profileKey(player)) ?? undefined } catch { return undefined }
}

export function initialName(player: 1 | 2) {
  const name = displayName(player)
  if (name !== undefined) return cleanName(name)
  try {
    return cleanName(JSON.parse(localStorage.getItem('dapur-profile-' + player) ?? 'null')?.name)
  } catch { return '' }
}

export function saveDisplayName(player: 1 | 2, value: string) {
  const name = names[player] = cleanName(value)
  try { localStorage.setItem(profileKey(player), name); return true } catch { return false }
}

export function soundEnabled() {
  if (sound !== undefined) return sound
  try { return localStorage.getItem(soundKey) !== 'off' } catch { return true }
}

export function saveSound(value: boolean) {
  sound = value
  try { localStorage.setItem(soundKey, value ? 'on' : 'off') } catch { /* keep session preference */ }
}
