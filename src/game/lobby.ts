import {
  ACCESSORIES, APRONS, CHEF_STYLES, EMOTES, HATS, MAPS, MODES, SOCIAL_CHALLENGES, TEAM_CHALLENGES,
  cleanProfile, parseSettings, playerName, type Challenge, type Profile, type Settings,
} from '../sim/catalog'
import type { PlayerId } from '../sim/model'
import type { LobbyChange } from '../shared/protocol'
import { servedCount } from '../sim/expansion'
import type { MatchState } from '../sim/model'
import { ABILITIES } from '../sim/voyage'
import { CAMPAIGN } from '../sim/voyage-campaign'
import { unlockedLevel, voyageBook } from './voyage-log'
import { PARTY_GAMES } from '../sim/party'
import { displayName, saveDisplayName } from '../platform/preferences'

export const element = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
export type Setup = { settings: Settings, profiles: Record<PlayerId, Profile>, challenge: Challenge | null, voyageRules?: boolean }
export type Change = (change: LobbyChange, player?: PlayerId) => void

export function storedProfile(player: PlayerId) {
  try {
    const profile = cleanProfile(JSON.parse(localStorage.getItem('dapur-profile-' + player) ?? 'null'), player)
    return { ...profile, name: displayName(player) ?? profile.name }
  } catch {
    return { ...cleanProfile(null, player), name: displayName(player) ?? '' }
  }
}
export function saveProfile(profile: Profile, player: PlayerId) {
  if (profile.name !== displayName(player)) saveDisplayName(player, profile.name)
  try { localStorage.setItem('dapur-profile-' + player, JSON.stringify(profile)) } catch { /* optional */ }
}

export function challengeText(settings: Settings, challenge: Challenge | null) {
  return challenge ? (settings.mode === 'coop' ? TEAM_CHALLENGES : SOCIAL_CHALLENGES)[challenge.id] ?? '' : ''
}

export function challengeProgress(state: MatchState, challenge: Challenge | null) {
  const exp = state.expansion
  if (!exp || exp.settings.mode !== 'coop' || !challenge?.votes[1] || !challenge.votes[2]) return ''
  return challenge.id === 0 ? 'Tantangan · ' + (servedCount(state, 1) + servedCount(state, 2)) + '/12 pesanan'
    : 'Tantangan · ' + (exp.burnt ? exp.burnt + ' masakan hangus' : 'Belum ada masakan hangus')
}

export function button(label: string, run: () => void, css = 'quiet') {
  const node = document.createElement('button')
  node.type = 'button'
  node.className = css
  node.textContent = label
  node.onclick = run
  return node
}
export function field<T extends HTMLElement>(label: string, input: T) {
  const node = document.createElement('label')
  node.className = 'expansion-field'
  input.setAttribute('aria-label', label)
  node.append(label, input)
  return node
}
export function select(entries: [string, string][], value: string, onChange: (value: string) => void) {
  const node = document.createElement('select')
  for (const [id, title] of entries) node.add(new Option(title, id))
  node.value = value
  node.onchange = () => onChange(node.value)
  return node
}

export class LobbyEditor {
  readonly dialog = element<HTMLDialogElement>('lobby-editor')
  readonly content = element('lobby-editor-content')
  private signature = ''

  open(setup: Setup, change: Change, localSeat?: PlayerId) {
    this.signature = ''
    this.render(setup, change, localSeat)
    if (!this.dialog.open) this.dialog.showModal()
  }

  render(setup: Setup, change: Change, localSeat?: PlayerId) {
    const signature = JSON.stringify(setup) + localSeat
    if (signature === this.signature) return
    this.signature = signature
    const { settings, profiles, challenge } = setup
    const rules = document.createElement('fieldset')
    rules.className = 'expansion-rules'
    rules.disabled = localSeat === 2
    const legend = document.createElement('legend')
    legend.textContent = 'Pertandingan'
    rules.append(legend)
    const update = (values: Partial<Settings>) => {
      const next = parseSettings({ ...settings, ...values })
      if (next) change({ kind: 'settings', settings: next })
    }
    const map = select(Object.entries(MAPS).map(([key, value]) => [key, value.name]), settings.map, value => update({ map: value as Settings['map'] }))
    const mode = select(Object.entries(MODES).filter(([key]) => key !== 'practice'
      && (localSeat === undefined || setup.voyageRules || !['duet', 'duel', 'campaign', 'party'].includes(key))).map(([key, value]) => [key, value.name]),
      settings.mode, value => update({ mode: value as Settings['mode'], arcade: false, sudden: false,
        ...(value === 'campaign' || value === 'party' ? { map: 'pirate' } : {}) }))
    rules.append(field('Mode', mode))
    if (settings.mode === 'campaign') {
      const current = settings.level ?? 0
      const book = voyageBook()
      const unlocked = unlockedLevel()
      const levels = select(CAMPAIGN.map((level, index) => [String(index),
        level.id + ' · ' + level.name + (book[index] ? ' · ' + '★'.repeat(book[index].stars) : '')]),
      String(current), value => update({ level: Number(value), map: CAMPAIGN[Number(value)].map }))
      for (const option of Array.from(levels.options)) option.disabled = Number(option.value) > unlocked && Number(option.value) !== current
      const goal = document.createElement('p')
      goal.textContent = CAMPAIGN[current].goal + ' · ★★ ' + CAMPAIGN[current].score + ' poin · ★★★ ' + CAMPAIGN[current].bonus
      rules.append(field('Pelayaran · ' + CAMPAIGN[current].region, levels), goal)
    } else if (settings.mode === 'party') {
      const game = settings.party ?? 'tomato'
      const intro = document.createElement('p')
      intro.textContent = PARTY_GAMES[game].goal
      rules.append(field('Mini game', select(Object.entries(PARTY_GAMES).map(([id, item]) => [id, item.name]), game,
        value => update({ party: value as Settings['party'] }))), intro)
      if (game !== 'blind') rules.append(field('Format Party', select([['single', 'Main Satu Kali'], ['series', 'Best of 5 acak']],
        settings.partySeries ? 'series' : 'single', value => update({ partySeries: value === 'series' }))))
    } else rules.append(field('Map', map))
    if (settings.mode !== 'coop' && settings.mode !== 'duet' && settings.mode !== 'campaign' && settings.mode !== 'party') rules.append(field('Format', select([['1', 'Satu ronde'], ['3', 'Best of 3']],
      String(settings.bestOf), value => update({ bestOf: value === '3' ? 3 : 1, sudden: false }))))
    const toggle = (label: string, key: 'arcade' | 'sudden' | 'relaxed' | 'sabotage' | 'ultimate') => {
      const input = document.createElement('input')
      input.type = 'checkbox'
      input.checked = key === 'ultimate' ? settings[key] !== false : Boolean(settings[key])
      input.onchange = () => update({ [key]: input.checked })
      return field(label, input)
    }
    if (settings.mode === 'classic') rules.append(toggle('Paket Arcade', 'arcade'))
    if (settings.mode === 'duet' || settings.mode === 'duel' || settings.mode === 'campaign') rules.append(toggle('Timing santai', 'relaxed'))
    if (settings.mode === 'duel') rules.append(toggle('Sabotase', 'sabotage'), toggle('Ultimate', 'ultimate'))
    if ((settings.mode === 'classic' || settings.mode === 'chaos' || settings.mode === 'duel') && settings.bestOf === 1) rules.append(toggle('Sudden Death', 'sudden'))
    const preview = document.createElement('p')
    preview.className = 'map-preview'
    preview.style.setProperty('--map-tone', '#' + MAPS[settings.map].color.toString(16))
    const diagram = document.createElement('span')
    diagram.className = 'preview-deck'
    diagram.dataset.map = settings.map
    diagram.setAttribute('aria-hidden', 'true')
    const icon = document.createElement('span')
    icon.textContent = { pirate: '📦', frozen: '👨‍🍳', volcano: '♨', ghost: '🍤', space: '🐟', beach: '🌊' }[settings.map]
    diagram.append(icon)
    preview.append(diagram, MODES[settings.mode].goal + ' ' + MAPS[settings.map].hint)
    const cards = document.createElement('div')
    cards.className = 'profile-grid'
    for (const player of [1, 2] as const) {
      const profile = profiles[player]
      const card = document.createElement('fieldset')
      card.className = 'profile-editor p' + player
      card.disabled = localSeat !== undefined && localSeat !== player
      const title = document.createElement('legend')
      title.textContent = (player === 1 ? '● ' : '◆ ') + playerName(profile, player)
      const name = document.createElement('input')
      name.value = profile.name
      name.maxLength = 32
      name.placeholder = 'Koki ' + player
      const save = (values: Partial<Profile>) => change({ kind: 'profile', profile: cleanProfile({ ...profile, ...values }, player) }, player)
      name.onchange = () => save({ name: name.value })
      card.append(title, field('Nama panggilan', name))
      const catalog = { character: CHEF_STYLES, apron: ['Toska', 'Jingga', 'Ungu', 'Emas', 'Hijau', 'Krem'],
        hat: HATS, accessory: ACCESSORIES, emote: EMOTES }
      const labels = { character: 'Karakter', apron: 'Apron', hat: 'Topi', accessory: 'Aksesori', emote: 'Emote cepat' }
      for (const key of Object.keys(catalog) as Array<keyof typeof catalog>) {
        card.append(field(labels[key], select(catalog[key].map((value, index) => [String(index), value]), String(profile[key]),
          value => save({ [key]: Number(value) }))))
      }
      if ((settings.mode === 'duel' && settings.ultimate !== false) || (settings.mode === 'campaign' && (settings.level ?? 0) >= 10)) {
        card.append(field('Ultimate', select(ABILITIES.map((name, index) => [String(index), name]),
          String(profile.ability ?? player - 1), value => save({ ability: Number(value) }))))
      }
      const swatch = document.createElement('span')
      swatch.className = 'profile-swatch'
      swatch.style.background = APRONS[profile.apron]
      swatch.textContent = CHEF_STYLES[profile.character]
      card.append(swatch)
      cards.append(card)
    }
    const challengeArea = document.createElement('div')
    challengeArea.className = 'challenge-area'
    const description = document.createElement('p')
    description.textContent = challengeText(settings, challenge) || 'Tantangan opsional'
    challengeArea.append(description, button(challenge ? 'Acak Lagi' : 'Acak Tantangan', () => change({ kind: 'challenge' })))
    if (challenge) {
      for (const player of [1, 2] as const) {
        if (localSeat !== undefined && player !== localSeat) continue
        const voted = challenge.votes[player]
        const accept = button(voted ? 'P' + player + ' setuju ✓' : 'P' + player + ' Setuju',
          () => change({ kind: 'challenge-vote', challengeId: challenge.id, revision: challenge.revision, value: true }, player))
        accept.disabled = voted
        challengeArea.append(accept)
      }
      challengeArea.append(button('Lewati', () => change({ kind: 'challenge-vote', challengeId: challenge.id, revision: challenge.revision, value: false })))
      if (localSeat) {
        const peer = localSeat === 1 ? 2 : 1
        description.textContent += challenge.votes[peer] ? ' · Lawan setuju' : ' · Lawan belum setuju'
      }
    }
    this.content.replaceChildren(rules, preview, cards, challengeArea)
  }
}
