import { MAPS, MODES, POWERS, type MapId, type Mode, type Power, type Settings } from '../sim/catalog'
import { DISHES, ITEMS, MENU } from '../sim/rules'

const MODE_DETAILS: Record<Mode, string> = {
  classic: 'Adu skor dengan tiga resep. Aktifkan Paket Arcade jika ingin memakai bonus.',
  coop: 'Skor kalian digabung. Jika pelanggan pergi karena tiket kedaluwarsa, tim kehilangan satu dari tiga hati.',
  chaos: 'Paket Arcade aktif. Bersiap menghadapi badai, putaran kapal, atau kerusakan kompor.',
  speed: 'Kalau waktu habis, jumlah pesanan terbanyak menang. Jumlah yang sama dilanjutkan dengan pesanan penentu.',
  practice: 'Bermain sendiri tanpa batas waktu. Coba resep dan efek dari Alat Latihan di menu jeda.',
}
const MAP_TIPS: Record<MapId, string> = {
  pirate: 'Cegat porsi bonus di ujung arah panah.',
  frozen: 'Lepas arah lebih awal saat mendekati alat.',
  volcano: 'Putari petak bercahaya agar tetap bisa bergerak penuh.',
  ghost: 'Selamatkan sajian dengan membawanya sebelum lampu redup.',
  space: 'Perkirakan arah pantul sebelum mengejar barang.',
  beach: 'Pindah ke luar jalur berbuih atau gunakan dorongannya untuk mengejar bonus.',
}
const POWER_DETAILS: Record<Power, string> = {
  pan: 'Masakan berikutnya matang dalam 1,5 detik.',
  boots: 'Gerak biasa lebih cepat selama lima detik.',
  ice: 'Buat area licin untuk lawan. Di Co-op dan Latihan, perpanjang waktu sebelum masakan hangus.',
  double: 'Gandakan nilai dasar sajian biasa berikutnya.',
  magnet: 'Tarik barang yang sedang bergerak mendekat. Kamu tetap perlu menekan Pungut.',
  shield: 'Blokir satu gangguan, misalnya es, panas, atau dorongan ombak.',
}
const RECIPES = {
  pickle: 'Ambil timun → Potong → Saji',
  grilledFish: 'Ambil ikan → Masak → Angkat → Saji',
  shrimpSatay: 'Ambil udang → Potong → Masak → Angkat → Saji',
} as const

function addEntry(list: HTMLElement, title: string, description: string) {
  const entry = document.createElement('div')
  const name = document.createElement('dt')
  const detail = document.createElement('dd')
  name.textContent = title
  detail.textContent = description
  entry.append(name, detail)
  list.append(entry)
}

export class GameGuide {
  private readonly context: HTMLElement
  private readonly current: HTMLElement
  private readonly objective: HTMLElement
  private readonly expansion: HTMLElement
  private settingsKey?: string

  constructor(dialog: HTMLDialogElement, signal: AbortSignal) {
    const reader = dialog.querySelector<HTMLElement>('.guide-reader')!
    this.context = dialog.querySelector<HTMLElement>('#guide-context')!
    this.current = dialog.querySelector<HTMLElement>('#guide-current')!
    this.objective = dialog.querySelector<HTMLElement>('#guide-objective')!
    this.expansion = dialog.querySelector<HTMLElement>('#guide-expansion')!
    const tabs = Array.from(dialog.querySelectorAll<HTMLButtonElement>('[role="tab"]'))
    const panels = tabs.map(tab => dialog.querySelector<HTMLElement>('#' + tab.getAttribute('aria-controls'))!)
    const selectChapter = (index: number) => {
      tabs.forEach((tab, position) => {
        const active = position === index
        tab.setAttribute('aria-selected', String(active))
        tab.tabIndex = active ? 0 : -1
        panels[position].hidden = !active
      })
      reader.scrollTop = 0
      tabs[index].focus({ preventScroll: true })
    }
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => selectChapter(index), { signal })
      tab.addEventListener('keydown', event => {
        let target = index
        if (event.key === 'ArrowRight') target = (index + 1) % tabs.length
        else if (event.key === 'ArrowLeft') target = (index + tabs.length - 1) % tabs.length
        else if (event.key === 'Home') target = 0
        else if (event.key === 'End') target = tabs.length - 1
        else return
        event.preventDefault()
        selectChapter(target)
      }, { signal })
    })

    const recipes = dialog.querySelector<HTMLElement>('#guide-recipes')!
    const modes = dialog.querySelector<HTMLElement>('#guide-mode-list')!
    const maps = dialog.querySelector<HTMLElement>('#guide-map-list')!
    const powers = dialog.querySelector<HTMLElement>('#guide-power-list')!
    for (const list of [recipes, modes, maps, powers]) list.replaceChildren()
    for (const dish of DISHES) {
      const card = document.createElement('li')
      const icon = document.createElement('span')
      const body = document.createElement('div')
      const name = document.createElement('strong')
      const route = document.createElement('small')
      const points = document.createElement('b')
      card.className = 'ticket'
      icon.className = 'food-icon'
      icon.setAttribute('aria-hidden', 'true')
      icon.textContent = ITEMS[dish].icon
      name.textContent = MENU[dish].name
      route.textContent = RECIPES[dish]
      points.className = 'ticket-points'
      points.textContent = '+' + MENU[dish].points
      body.append(name, route)
      card.append(icon, body, points)
      recipes.append(card)
    }
    for (const mode of Object.keys(MODES) as Mode[]) {
      addEntry(modes, MODES[mode].name, MODES[mode].goal + ' ' + MODE_DETAILS[mode])
    }
    for (const map of Object.keys(MAPS) as MapId[]) {
      addEntry(maps, MAPS[map].name, MAPS[map].hint + ' ' + MAP_TIPS[map])
    }
    for (const power of Object.keys(POWERS) as Power[]) {
      addEntry(powers, POWERS[power].icon + ' ' + POWERS[power].name, POWER_DETAILS[power])
    }
  }

  setSettings(settings?: Settings) {
    const key = settings && [settings.mode, settings.map, settings.bestOf, settings.arcade, settings.sudden].join('|')
    if (key === this.settingsKey) return
    this.settingsKey = key
    this.context.hidden = !settings
    if (!settings) return
    this.current.textContent = MODES[settings.mode].name + ' · ' + MAPS[settings.map].name
      + (settings.bestOf === 3 ? ' · Best of 3' : '')
    this.objective.textContent = MODES[settings.mode].goal + ' ' + MAPS[settings.map].hint
    const options = [
      settings.arcade && 'Paket Arcade aktif',
      settings.mode === 'speed' && 'Dash aktif',
      settings.sudden && 'Sudden Death aktif jika seri',
    ].filter(Boolean)
    this.expansion.textContent = options.join(' · ')
    this.expansion.hidden = options.length === 0
  }
}
