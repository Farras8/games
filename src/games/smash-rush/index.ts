import './style.css'
import { roomClient as client } from '../../platform/connection'
import { RoomSwitch } from '../../platform/room-switch'
import { initialName, soundEnabled } from '../../platform/preferences'
import type { GameEntry, GameView } from '../../platform/games'
import { ROOM_CODE, SMASH } from '../../shared/game-catalog'
import type { Availability } from '../../shared/protocol'
import type { PlayerId } from '../../sim/model'
import { Court } from './court'
import { SmashControls } from './controls'
import { showGuide } from './guide'
import {
  ARENAS, ARENA_NAMES, CHALLENGES, DEFAULT_RULES, DIFFICULTIES, EMOTES, MODES, MODE_NAMES, ULTIMATES, ULTIMATE_INFO,
  type Arena, type Difficulty, type SmashMode, type SmashRules, type Ultimate,
} from './rules'
import { resultCard } from './result-card'
import { loadTour, MEDALS, medalFor, RIVALS, saveTour } from './tour'
import {
  ATHLETES, PRACTICE_SMASH_POSITION, beachWind, canSmashNow, clearSmashInput, continueSmash, createSmash,
  hotZone, opponents, smashBot, smashDemo, smashPracticePrompt, stepSmash, winningPoint,
  type SmashFormat, type SmashInput, type SmashState, type Training,
} from './sim'

type Mode = 'home' | 'entry' | 'lobby' | 'local' | 'practice' | 'online' | 'tour-menu' | 'tour'
const formats: Record<SmashFormat, string> = { classic: 'Satu gim', series: 'Best of 3', point: 'Satu Poin' }
const trainingNames: Record<Training, string> = {
  serve: 'Belajar servis', rally: 'Jaga reli', smash: 'Lompat dan smash', free: 'Main bebas',
  aim: 'Buka ruang', block: 'Tahan smash', ultimate: 'Coba jurus',
}
const practiceCopy: Record<Training, string> = {
  serve: 'Selang-seling servis pendek dan panjang. Target 4 dari 5 percobaan.',
  rally: 'Jaga kok tetap di udara. Target 8 kontak dalam satu reli.',
  smash: 'Lompat saat diminta, lalu tekan Smash ketika tombol menyala. Target tiga smash dari lima umpan.',
  free: 'Latihan melawan bot. Ulangi kapan saja dari menu jeda.',
  aim: 'Pukul empat dari enam kok ke zona yang diminta.',
  block: 'Kembalikan tiga dari lima smash, termasuk satu Blok.',
  ultimate: 'Ketuk Jurus sebelum ayunan. Meter terisi penuh setiap umpan baru.',
}
const difficultyNames = { relaxed: 'Santai', normal: 'Normal', hard: 'Sulit' }
const modeDescription = {
  classic: 'Empat pukulan dengan bidikan otomatis.',
  duel: 'Gerak menuju net untuk bidikan dekat. Balas smash dengan Pukul Perfect.',
  chaos: 'Pakai aturan Duel dan isi meter untuk mengaktifkan jurus pilihanmu.',
  team: 'Kejar 20 pengembalian bersama dalam 60 detik dengan tiga kesempatan.',
}
const resolveFormat = (mode: SmashMode, format: SmashFormat) =>
  mode === 'team' || (mode === 'chaos' && format === 'point') ? 'classic' : format
const show = (element: HTMLElement, visible: boolean) => { element.hidden = !visible }
const print = (element: HTMLElement, value: string) => {
  if (element.textContent !== value) element.textContent = value
}

function panel(id: PlayerId) {
  return `<div data-controls="${id}" class="smash-touch">
    <div data-stick aria-label="Joystick pemain ${id}" role="img"><i></i></div>
    <div class="smash-shots">
      <button type="button" data-shot="lob">Lob</button><button type="button" data-shot="smash">Smash</button>
      <button type="button" data-shot="drop">Drop</button><button type="button" data-shot="hit">Pukul</button>
      <button type="button" class="smash-ultimate" data-shot="ultimate" hidden>Jurus</button>
    </div>
  </div>`
}

const markup = `
  <header class="smash-header">
    <div class="smash-wordmark"><span class="smash-mark" aria-hidden="true">◈</span><h1>Smash Rush</h1></div>
    <nav aria-label="Menu Smash Rush"><button data-id="catalog">Katalog</button><button data-id="guide">Panduan</button><button data-id="pause" hidden>Jeda</button></nav>
  </header>
  <section class="smash-menu" data-id="menu">
    <div class="smash-menu-art" aria-hidden="true"></div>
    <div class="smash-menu-body">
      <h2 data-id="menu-title" tabindex="-1">Pilih cara bermain</h2>
      <p data-id="menu-copy"></p>
      <div class="smash-actions" data-id="menu-actions"></div>
      <form data-id="join-form" hidden>
        <label>Kode undangan <input data-id="code" maxlength="12" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="K7M4TX"></label>
        <button>Gabung</button>
      </form>
      <div data-id="invite" hidden>
        <label>Tautan undangan <input data-id="link" readonly></label>
        <div class="smash-actions"><button data-id="copy">Salin tautan</button><button data-id="share">Bagikan</button><button data-id="qr">Kode QR</button></div>
        <canvas data-id="qr-image" aria-label="Kode QR undangan" hidden></canvas>
      </div>
      <div data-id="options" class="smash-options">
        <label data-id="mode-field">Mode <select data-id="rules-mode"></select></label>
        <label data-id="format-field">Format <select data-id="format"><option value="classic">Satu gim</option><option value="series">Best of 3</option><option value="point">Satu Poin</option></select></label>
        <label data-id="arena-field">Arena <select data-id="arena"></select></label>
        <label data-id="hazards-field"><input type="checkbox" data-id="hazards"> Efek arena</label>
        <label data-id="difficulty-field">Bot <select data-id="difficulty"></select></label>
        <label data-id="practice-ultimate-field">Jurus latihan <select data-id="practice-ultimate"></select></label>
        <label>Kontrol <select data-id="input"><option value="auto">Otomatis</option><option value="touch">Sentuh</option><option value="keyboard">Keyboard</option></select></label>
        <label data-id="hand-field"><input type="checkbox" data-id="hand"> Joystick di kanan</label>
      </div>
      <div data-id="players" class="smash-players" hidden></div>
      <div data-id="challenge" class="smash-actions" hidden></div>
      <p data-id="notice" role="status"></p>
    </div>
  </section>
  <section class="smash-play" data-id="play" hidden aria-label="Pertandingan badminton">
    <div class="smash-scoreboard">
      <div class="smash-athlete"><span data-id="name-1"></span><strong data-id="score-1">0</strong><progress aria-label="Stamina pemain 1" data-id="energy-1" max="100" value="100"></progress></div>
      <div class="smash-center"><span data-id="game-label">Gim 1</span><span data-id="phase-label" aria-live="polite"></span></div>
      <div class="smash-athlete"><span data-id="name-2"></span><strong data-id="score-2">0</strong><progress aria-label="Stamina pemain 2" data-id="energy-2" max="100" value="100"></progress></div>
      <button type="button" data-id="arena-pause" aria-label="Jeda">Ⅱ</button>
    </div>
    <div class="smash-stage">
      <canvas data-id="court" role="img" aria-label="Lapangan badminton tampak samping"></canvas>
      <p class="smash-feedback" data-id="feedback"></p>
      <span class="smash-cue" data-id="cue-1"></span><span class="smash-cue" data-id="cue-2"></span>
      <div data-id="emote-bar" class="smash-emotes" hidden>
        <button data-id="emote-1" aria-label="Emote pemain 1" aria-expanded="false">☺ P1</button>
        <div data-id="emote-picker" hidden></div>
        <button data-id="emote-2" aria-label="Emote pemain 2" aria-expanded="false">☺ P2</button>
      </div>
      <div class="smash-overlay" data-id="overlay" hidden>
        <div><h2 data-id="overlay-title"></h2><p data-id="overlay-copy"></p><div class="smash-actions" data-id="overlay-actions"></div></div>
      </div>
    </div>
    <div class="smash-touch-bar" data-id="touch" hidden>${panel(1)}${panel(2)}</div>
    <p class="smash-tip" data-id="tip"></p>
  </section>`

export function mount(host: HTMLElement, entry: GameEntry, home: () => void): GameView {
  const root = document.createElement('div')
  root.className = 'smash-root'
  root.innerHTML = markup
  host.append(root)
  const signalSource = new AbortController()
  const { signal } = signalSource
  const get = <T extends HTMLElement = HTMLElement>(id: string) => root.querySelector<T>('[data-id="' + id + '"]')!
  const $format = get<HTMLSelectElement>('format')
  const rulesMode = get<HTMLSelectElement>('rules-mode')
  const arena = get<HTMLSelectElement>('arena')
  const hazards = get<HTMLInputElement>('hazards')
  const difficultySelect = get<HTMLSelectElement>('difficulty')
  const practiceUltimate = get<HTMLSelectElement>('practice-ultimate')
  const putOptions = (select: HTMLSelectElement, values: readonly string[], label: (value: string) => string) =>
    select.replaceChildren(...values.map(value => new Option(label(value), value)))
  putOptions(rulesMode, MODES, value => MODE_NAMES[value as SmashMode])
  putOptions(arena, ARENAS, value => ARENA_NAMES[value as Arena])
  putOptions(difficultySelect, DIFFICULTIES, value => difficultyNames[value as Difficulty])
  putOptions(practiceUltimate, ULTIMATES, value => ULTIMATE_INFO[value as Ultimate][0])
  difficultySelect.value = 'normal'
  hazards.checked = DEFAULT_RULES.hazards
  const inputSelect = get<HTMLSelectElement>('input')
  const hand = get<HTMLInputElement>('hand')
  const code = get<HTMLInputElement>('code')
  const link = get<HTMLInputElement>('link')
  const media = matchMedia('(any-pointer: coarse)')
  const court = new Court(get<HTMLCanvasElement>('court'))
  let mode: Mode = entry.join || entry.resume || entry.carryRoom ? 'entry' : 'home'
  let training: Training = 'free'
  let trainingRoom = false
  let state = createSmash()
  let countdown = 0
  let localStarted = false
  let paused = false
  let exitBlocked = false
  let ready: Record<PlayerId, boolean> = { 1: false, 2: false }
  let editVotes = { 1: false, 2: false }
  let localRules: SmashRules = { ...DEFAULT_RULES, ultimates: { ...DEFAULT_RULES.ultimates } }
  let localFormat: SmashFormat = 'classic'
  let localChallenge: { id: number, votes: Record<PlayerId, boolean> } | null = null
  const automatic = { 1: false, 2: false }
  let timingCue = true
  let muteEmotes = false
  let reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
  let emoteOwner: PlayerId | undefined
  const pendingEmotes: Partial<Record<PlayerId, number>> = {}
  const tour = loadTour()
  let rival = 0
  let tourResult = -1
  let tourTraining = false
  const sessionWins = new Map<string, Record<PlayerId, number>>()
  let lastRecorded = ''
  let localMatch = 0
  let localNextServer: PlayerId | undefined
  let tutorDemo = false
  let tutorContact = false
  let tutorBlock = false
  let lastPracticeHits = 0
  const outfits: Record<PlayerId, number> = { 1: 0, 2: 0 }
  const names: Record<PlayerId, string> = { 1: initialName(1), 2: initialName(2) }
  let practiceMenu = false
  let joinCode = Boolean(entry.join)
  let closing = false
  let switching = false
  let replacing = Boolean(entry.replace)
  let copied = ''
  let renderMenuKey = ''
  let renderOverlayKey = ''
  let phaseKey = ''
  let animation = 0
  let lastFrame = performance.now()
  let bank = 0
  let lastDirection = 0
  let lastMove = 0
  let guide: HTMLDialogElement | undefined
  let controlDialog: HTMLDialogElement | undefined
  let partnerPresent = false
  let practiceRally = 0
  let attempts = 0
  let successes = 0
  let smashesAtServe = 0
  let trainingBack: 'home' | 'local' = 'home'
  let lastSound = ''
  let audio: AudioContext | undefined
  const switcher = new RoomSwitch(client, signal)

  try {
    const saved = localStorage.getItem('smash-input') ?? localStorage.getItem('dapur-input')
    if (saved === 'touch' || saved === 'keyboard') inputSelect.value = saved
    hand.checked = localStorage.getItem('smash-right-stick') === 'true'
    timingCue = localStorage.getItem('smash-timing') !== 'false'
    muteEmotes = localStorage.getItem('smash-mute-emotes') === 'true'
    reducedMotion = localStorage.getItem('smash-reduced-motion') === 'true' || reducedMotion
    for (const id of ATHLETES) automatic[id] = localStorage.getItem('smash-auto-aim-' + id) === 'true'
    for (const id of ATHLETES) {
      const savedOutfit = Number(localStorage.getItem('smash-outfit-' + id))
      if (savedOutfit === 3 && tour.medals.every(medal => medal === 3)) outfits[id] = 3
      else if (savedOutfit >= 2 && tour.medals.every(Boolean)) outfits[id] = 2
      else outfits[id] = savedOutfit === 1 ? 1 : 0
    }
  } catch { /* device preferences are optional */ }
  if (entry.code) code.value = entry.code

  const touch = () => inputSelect.value === 'touch' || (inputSelect.value === 'auto' && media.matches)
  const issue = () => !touch() ? '' : innerWidth < innerHeight ? 'Putar HP mendatar.'
    : innerWidth < 568 || innerHeight < 280 ? 'Perbesar area permainan atau gunakan layar penuh.' : ''
  const playing = () => mode === 'online' || mode === 'practice' || mode === 'tour' || (mode === 'local' && localStarted)
  const allowInput = () => !paused && !exitBlocked && !issue() && !guide?.open && !document.querySelector('dialog[open]')
    && ((mode === 'practice' || mode === 'tour' || (mode === 'local' && playing())) && !countdown
      || (mode === 'online' && client.connected && !client.closed && client.snapshot?.phase === 'playing'))
  const controls = new SmashControls(root, signal, allowInput, () => mode !== 'local', togglePause,
    id => selectEmote(mode === 'online' ? client.session?.player ?? 1 : id))

  function button(label: string, click: () => void, main = false, disabled = false) {
    const node = document.createElement('button')
    node.textContent = label
    node.type = 'button'
    node.disabled = disabled
    if (main) node.classList.add('smash-primary')
    node.addEventListener('click', click)
    return node
  }

  const bind = (id: string, fn: () => void) => get(id).addEventListener('click', fn, { signal })
  bind('catalog', home)
  bind('guide', openGuide)
  bind('pause', togglePause)
  bind('arena-pause', togglePause)
  bind('copy', () => void copyInvite(false))
  bind('share', () => void copyInvite(true))
  bind('qr', () => void showQr())
  for (const id of ATHLETES) bind('emote-' + id, () => selectEmote(id))
  get('join-form').addEventListener('submit', event => {
    event.preventDefault()
    const value = code.value.trim().toUpperCase()
    code.value = value
    if (!ROOM_CODE.test(value)) {
      print(get('notice'), 'Masukkan kode room enam karakter yang sah.')
      code.focus()
      return
    }
    joinCode = true
    void client.enter('join', value)
  }, { signal })
  function changeRules() {
    ready = { 1: false, 2: false }
    const rules = { mode: rulesMode.value as SmashMode, arena: arena.value as Arena, hazards: hazards.checked }
    const format = resolveFormat(rules.mode, $format.value as SmashFormat)
    if (mode === 'lobby') void client.configure({ kind: 'smash-rules', ...rules, format })
    else {
      localRules = { ...localRules, ...rules }
      localFormat = format
      localChallenge = null
    }
    renderMenuKey = ''
    update()
  }
  for (const element of [$format, rulesMode, arena, hazards]) element.addEventListener('change', changeRules, { signal })
  inputSelect.addEventListener('change', () => {
    try { localStorage.setItem('smash-input', inputSelect.value) } catch { /* keep for this session */ }
    controls.clear()
    adjustViewport()
  }, { signal })
  hand.addEventListener('change', () => {
    try { localStorage.setItem('smash-right-stick', String(hand.checked)) } catch { /* keep for this session */ }
    update()
  }, { signal })
  window.addEventListener('resize', adjustViewport, { signal })
  media.addEventListener('change', adjustViewport, { signal })
  window.addEventListener('blur', suspend, { signal })
  window.addEventListener('pagehide', suspend, { signal })
  window.addEventListener('focus', adjustViewport, { signal })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspend()
    else adjustViewport()
  }, { signal })
  client.subscribe({ changed: update, events: () => {}, action: () => {} }, signal)

  function playerName(id: PlayerId) {
    if (mode === 'tour' && id === 2) return RIVALS[rival].name
    if (mode === 'practice' && id === 2) return 'Bot'
    return ((mode === 'online' || mode === 'lobby') ? client.snapshot?.profiles[id].name : names[id]) || 'Pemain ' + id
  }

  function availability(): Availability {
    if (exitBlocked || document.hidden || !document.hasFocus()) return 'hidden'
    if (guide?.open || controlDialog?.open) return 'guide'
    if (trainingRoom) return 'practice'
    if (issue()) return innerWidth < innerHeight ? 'rotate' : 'window'
    return 'ready'
  }

  function adjustViewport() {
    if (playing() && mode !== 'online' && issue()) pauseLocal()
    update()
  }

  function suspend() {
    if (closing || signal.aborted) return
    controls.clear()
    closeEmote()
    client.stop()
    if (client.session) client.setAvailability('hidden')
    if (playing() && mode !== 'online') pauseLocal()
  }

  function pauseLocal() {
    if (paused || state.phase === 'finished' || state.phase === 'between') return
    paused = true
    ready = { 1: false, 2: false }
    controls.clear()
    closeEmote()
    clearSmashInput(state)
    update()
  }

  function togglePause() {
    if (!playing()) return
    if (mode === 'online') {
      controls.clear()
      closeEmote()
      if (client.snapshot?.phase === 'paused') voteOnline()
      else client.pause()
    } else if (paused) {
      if ((mode === 'practice' || mode === 'tour') && !issue()) resumeLocal()
    } else pauseLocal()
  }

  function openGuide() {
    if (guide?.open) return
    if (playing() && mode !== 'online') pauseLocal()
    controls.clear()
    closeEmote()
    guide = showGuide(root, mode === 'lobby' || playing() ? state.rules.mode : localRules.mode)
    update()
    guide.addEventListener('close', update, { once: true, signal })
  }

  function openControls() {
    const dialog = document.createElement('dialog')
    dialog.className = 'arcade-dialog'
    dialog.setAttribute('aria-label', 'Pengaturan kontrol Smash Rush')
    const title = document.createElement('h2')
    title.textContent = 'Pengaturan Kontrol'
    const controlLabel = document.createElement('label')
    controlLabel.textContent = 'Kontrol'
    const control = inputSelect.cloneNode(true) as HTMLSelectElement
    control.removeAttribute('data-id')
    control.value = inputSelect.value
    control.addEventListener('change', () => {
      inputSelect.value = control.value
      inputSelect.dispatchEvent(new Event('change'))
    })
    controlLabel.append(control)
    const form = document.createElement('form')
    form.method = 'dialog'
    const done = document.createElement('button')
    done.textContent = 'Selesai'
    form.append(done)
    dialog.append(title, controlLabel)
    const addToggle = (caption: string, checked: boolean, change: (value: boolean) => void) => {
      const label = document.createElement('label')
      const input = document.createElement('input')
      input.type = 'checkbox'
      input.checked = checked
      input.addEventListener('change', () => change(input.checked))
      label.append(input, caption)
      dialog.append(label)
    }
    const preference = (key: string, value: boolean) => {
      try { localStorage.setItem(key, String(value)) } catch { /* keep the session preference */ }
    }
    for (const id of mode === 'local' ? ATHLETES : [1 as const]) {
      addToggle('Bidikan otomatis' + (mode === 'local' ? ' P' + id : ''), automatic[id], value => {
        automatic[id] = value
        preference('smash-auto-aim-' + id, value)
      })
    }
    addToggle('Isyarat ketepatan waktu', timingCue, value => { timingCue = value; preference('smash-timing', value) })
    addToggle('Bisukan emote lawan', muteEmotes, value => { muteEmotes = value; preference('smash-mute-emotes', value) })
    addToggle('Kurangi efek gerak', reducedMotion, value => { reducedMotion = value; preference('smash-reduced-motion', value) })
    if (mode !== 'local') {
      const handLabel = document.createElement('label')
      handLabel.textContent = 'Joystick di kanan'
      const toggle = document.createElement('input')
      toggle.type = 'checkbox'
      toggle.checked = hand.checked
      toggle.addEventListener('change', () => {
        hand.checked = toggle.checked
        hand.dispatchEvent(new Event('change'))
      })
      handLabel.append(toggle)
      dialog.append(handLabel)
    }
    dialog.append(form)
    root.append(dialog)
    controlDialog = dialog
    dialog.addEventListener('close', () => { dialog.remove(); update() }, { once: true })
    dialog.showModal()
    controls.clear()
    update()
  }

  function resumeLocal() {
    if (issue()) return
    controls.clear()
    ready = { 1: false, 2: false }
    paused = false
    if (mode === 'local' || mode === 'tour') countdown = 180
    update()
  }

  function startLocal(nextFormat = localFormat) {
    bank = 0
    const rematch = state.phase === 'finished'
    const server = localNextServer ?? (rematch ? opponents(state.firstServer) : Math.random() < .5 ? 1 : 2)
    localNextServer = undefined
    state = createSmash(nextFormat, server, localRules)
    if (rematch || !localChallenge?.votes[1] || !localChallenge?.votes[2]) localChallenge = null
    localMatch += 1
    editVotes = { 1: false, 2: false }
    ready = { 1: false, 2: false }
    paused = false
    countdown = 180
    localStarted = true
    controls.clear()
    update()
  }

  function startTraining(kind: Training, inRoom = false, demo = false) {
    if (mode !== 'practice') trainingBack = mode === 'local' ? 'local' : 'home'
    training = kind
    trainingRoom = inRoom
    practiceMenu = false
    mode = 'practice'
    const rules: SmashRules = { ...DEFAULT_RULES, mode: kind === 'ultimate' ? 'chaos' : 'duel',
      ultimates: { ...DEFAULT_RULES.ultimates, 1: practiceUltimate.value as Ultimate } }
    state = createSmash('classic', ['smash', 'aim', 'block', 'ultimate'].includes(kind) ? 2 : 1, rules)
    if (kind === 'smash') state.players[1].x = PRACTICE_SMASH_POSITION
    if (demo) state.players[1].x = -2.1
    tutorDemo = demo
    tutorContact = tutorBlock = false
    lastPracticeHits = 0
    countdown = 0
    bank = 0
    paused = false
    practiceRally = attempts = successes = smashesAtServe = 0
    controls.clear()
    adjustViewport()
  }

  function exitTraining() {
    mode = trainingRoom && client.session ? 'lobby' : tourTraining ? 'tour-menu' : trainingBack
    tourTraining = tutorDemo = false
    localStarted = false
    trainingRoom = false
    paused = false
    controls.clear()
    update()
  }

  function startTour(index: number) {
    if (index > 0 && !tour.medals[index - 1]) return
    rival = index
    mode = 'tour'
    tourResult = -1
    state = createSmash('classic', 1, { ...DEFAULT_RULES, mode: 'duel', arena: RIVALS[rival].arena })
    countdown = 180
    bank = 0
    paused = false
    controls.clear()
    unlock()
    adjustViewport()
  }

  function closeEmote(restoreFocus = false) {
    for (const id of ATHLETES) {
      const trigger = get('emote-' + id)
      trigger.setAttribute('aria-expanded', 'false')
      if (restoreFocus && id === emoteOwner) trigger.focus()
      delete pendingEmotes[id]
    }
    emoteOwner = undefined
    show(get('emote-picker'), false)
  }

  function selectEmote(id: PlayerId) {
    if (!allowInput() || !['local', 'online'].includes(mode) || !['rally', 'serve'].includes(state.phase)) return
    if (emoteOwner === id) { closeEmote(true); return }
    closeEmote()
    emoteOwner = id
    get('emote-' + id).setAttribute('aria-expanded', 'true')
    const picker = get('emote-picker')
    picker.replaceChildren(...EMOTES.map((icon, index) => button(icon, () => {
      if (allowInput()) {
        if (mode === 'online') client.smashAction({ kind: 'emote', emote: index })
        else {
          closeEmote(true)
          pendingEmotes[id] = index
          return
        }
      }
      closeEmote(true)
    })))
    show(picker, true)
    picker.querySelector('button')?.focus()
  }

  function voteLocal(id: PlayerId, go: () => void) {
    if (issue()) return
    unlock()
    ready[id] = !ready[id]
    if (ready[1] && ready[2]) go()
    else update()
  }

  function voteOnline() {
    if (!client.snapshot?.seats[1]?.connected || !client.snapshot.seats[2]?.connected || availability() !== 'ready') return
    unlock()
    client.vote(!client.snapshot.seats[client.session!.player]?.vote)
  }

  function unlock() {
    if (!soundEnabled() || !globalThis.AudioContext) return
    audio ??= new AudioContext()
    if (audio.state === 'suspended') void audio.resume().catch(() => {})
  }

  function effects(current: SmashState) {
    const event = [current.rally, current.hits, current.phase === 'point'].join(':')
    if (lastSound === event) return
    lastSound = event
    if (!audio || audio.state !== 'running' || !current.last) return
    const tone = audio.createOscillator()
    const volume = audio.createGain()
    const time = audio.currentTime
    tone.type = 'triangle'
    tone.frequency.setValueAtTime(current.phase === 'point' ? 430 : current.last.shot === 'smash' ? 160 : 260, time)
    tone.frequency.exponentialRampToValueAtTime(current.phase === 'point' ? 640 : 90, time + .095)
    volume.gain.setValueAtTime(.063, time)
    volume.gain.exponentialRampToValueAtTime(.001, time + .105)
    tone.connect(volume).connect(audio.destination)
    tone.start(time)
    tone.stop(time + .11)
  }

  function update() {
    if (closing || switching || signal.aborted) return
    const snap = client.snapshot
    if (!replacing && client.session && snap && snap.gameId !== SMASH) {
      switching = true
      entry.changeGame?.(snap.gameId)
      return
    }
    if (!replacing && trainingRoom && snap?.gameProposal?.stage === 'load') { exitTraining(); return }
    if (snap && !replacing) switcher.update(snap)
    if (!replacing && client.session && snap?.smash && !trainingRoom) {
      const present = Boolean(snap.seats[opponents(client.session.player)])
      if (partnerPresent && !present) sessionWins.clear()
      partnerPresent = present
      mode = snap.phase === 'lobby' ? 'lobby' : 'online'
      state = snap.smash
      const name = names[1]
      const profile = snap.profiles[client.session.player]
      if (snap.phase === 'lobby' && name && !profile.name && profileRoom !== snap.id) {
        profileRoom = snap.id
        void client.configure({ kind: 'profile', profile: { ...profile, name, character: outfits[1] } })
      }
    } else if (client.closed && (mode === 'lobby' || mode === 'online') && snap?.phase !== 'results') mode = 'entry'
    if (mode === 'online' || mode === 'lobby' || trainingRoom || mode === 'entry') client.setAvailability(availability())
    const inArena = playing()
    root.classList.toggle('smash-in-arena', inArena)
    root.classList.toggle('smash-touch-active', inArena && touch())
    root.classList.toggle('smash-solo', mode !== 'local')
    root.classList.toggle('smash-right-stick', hand.checked)
    show(get('menu'), !inArena)
    show(get('play'), inArena)
    show(get('pause'), inArena)
    show(get('touch'), inArena && touch())
    show(root.querySelector<HTMLElement>('[data-controls="2"]')!, mode === 'local')
    show(get('hand-field'), touch() && mode !== 'local')
    if (inArena) renderArena()
    else renderMenu()
  }
  let profileRoom = ''

  function renderMenu() {
    const snap = client.snapshot
    const key = [mode, practiceMenu, client.busy, client.notice, client.connected, issue(), touch(),
      ready[1], ready[2], outfits[1], outfits[2], copied, snap?.revision, replacing, rival, tour.medals.join()].join('|')
    if (key === renderMenuKey) return
    renderMenuKey = key
    const actions = get('menu-actions')
    const card = get('players')
    actions.replaceChildren()
    show(get('join-form'), mode === 'entry')
    show(get('invite'), mode === 'lobby')
    const lobby = mode === 'local' || mode === 'lobby'
    const rules = mode === 'lobby' && snap?.smash ? snap.smash.rules : localRules
    const format = mode === 'lobby' && snap?.smash ? snap.smash.format : localFormat
    const canEdit = mode !== 'lobby' || (client.session?.player === 1 && !snap?.gameProposal)
    show(get('mode-field'), lobby)
    show(get('format-field'), lobby && rules.mode !== 'team')
    show(get('arena-field'), lobby)
    show(get('hazards-field'), lobby && rules.mode === 'chaos')
    show(get('difficulty-field'), mode === 'home' && practiceMenu)
    show(get('practice-ultimate-field'), mode === 'home' && practiceMenu)
    show(card, lobby)
    for (const element of [$format, rulesMode, arena, hazards]) element.disabled = !canEdit
    $format.value = format
    $format.options[2].disabled = rules.mode === 'chaos' || rules.mode === 'team'
    rulesMode.value = rules.mode
    arena.value = rules.arena
    hazards.checked = rules.hazards
    renderChallenge(lobby && rules.mode !== 'team')
    const back = () => { practiceMenu = false; mode = 'home'; update() }
    if (mode === 'tour-menu') {
      const current = RIVALS[rival]
      print(get('menu-title'), 'Grand Championship')
      print(get('menu-copy'), current.name + ' · ' + ARENA_NAMES[current.arena] + ' · ' + current.pattern + ' ' + current.mission)
      for (const [index, player] of RIVALS.entries()) {
        actions.append(button(player.name + ' · ' + MEDALS[tour.medals[index]],
          () => { rival = index; update() }, index === rival, index > 0 && !tour.medals[index - 1]))
      }
      actions.append(button('Tantang ' + current.name, () => startTour(rival), true),
        button('Latih teknik', () => { tourTraining = true; unlock(); startTraining(current.training) }),
        button('Reset tur', confirmTourReset), button('Kembali', back))
    } else if (mode === 'home' && practiceMenu) {
      print(get('menu-title'), 'Pilih latihan')
      print(get('menu-copy'), 'Coba servis, pertahankan reli, atau baca umpan tinggi dari bot.')
      actions.append(...Object.entries(trainingNames).map(([id, title]) =>
        button(title, () => { unlock(); startTraining(id as Training) })),
      button('Contoh bidikan', () => { unlock(); startTraining('aim', false, true) }),
      button('Contoh Blok', () => { unlock(); startTraining('block', false, true) }), button('Kembali', back))
    } else if (mode === 'home') {
      print(get('menu-title'), 'Pilih cara bermain')
      print(get('menu-copy'), 'Pancing lawan maju dengan Drop, lalu kirim Lob ke garis belakang. Satu gim sekitar 2–4 menit.')
      actions.append(
        button('Main Lokal', () => {
          mode = 'local'
          localStarted = false
          countdown = 0
          state = createSmash()
          ready = { 1: false, 2: false }
          update()
        }, true),
        button('Main Online', () => { mode = 'entry'; update() }),
        button('Latihan', () => { practiceMenu = true; update() }),
        button('Kejuaraan', () => { mode = 'tour-menu'; update() }),
      )
    } else if (mode === 'entry') {
      print(get('menu-title'), joinCode ? 'Gabung ke room' : 'Main Online')
      print(get('menu-copy'), 'Buat room untuk dua pemain atau masukkan kode undangan.')
      actions.append(button('Buat Room', () => { joinCode = false; void client.enter('create', '', SMASH) }, true, client.busy || replacing),
        button('Kembali', back, false, client.busy || replacing))
      get<HTMLButtonElement>('join-form').querySelector('button')!.disabled = client.busy || replacing
      if (client.notice && !client.busy) actions.append(button('Coba Lagi', () => {
        if (client.session) void client.restore()
        else if (joinCode && ROOM_CODE.test(code.value)) void client.enter('join', code.value)
        else void client.enter('create', '', SMASH)
      }))
    } else if (mode === 'lobby' && snap) {
      print(get('menu-title'), 'Room ' + snap.code)
      print(get('menu-copy'), [MODE_NAMES[rules.mode], rules.mode === 'team' ? '60 detik' : formats[format],
        ARENA_NAMES[rules.arena], modeDescription[rules.mode]].join(' · '))
      const url = new URL(location.href)
      url.searchParams.delete('game')
      url.searchParams.set('room', snap.code)
      if (link.value !== url.href) {
        link.value = url.href
        show(get('qr-image'), false)
      }
      const seat = client.session?.player ?? 1
      const canVote = Boolean(snap.seats[1]?.connected && snap.seats[2]?.connected) && !client.busy
        && !snap.gameProposal && availability() === 'ready'
      actions.append(button(snap.seats[seat]?.vote ? 'Batal Siap' : 'Siap', voteOnline, true, !canVote),
        button('Ganti game', () => switcher.choose(snap), false, !client.connected),
        button('Keluar dari room', home))
      if (!snap.seats[opponents(seat)]) actions.append(button('Latihan sambil menunggu', () => { unlock(); startTraining('free', true) }))
      else actions.append(button('Coba kontrol', () => { unlock(); startTraining('aim', true) }))
      if (!client.connected) actions.append(button('Sambung kembali', () => void client.restore()))
      card.replaceChildren(...ATHLETES.map(id => playerCard(id, snap.seats[id]
        ? !snap.seats[id]?.connected ? 'Menyambung kembali' : snap.seats[id]?.available === 'practice' ? 'Sedang latihan'
          : snap.seats[id]?.vote ? 'Siap' : 'Belum siap'
        : 'Menunggu pemain', id === seat, snap.profiles[id].character)))
    } else {
      print(get('menu-title'), 'Main Lokal')
      print(get('menu-copy'), touch() ? 'Pakai satu joystick per pemain. Atas untuk lompat, bawah untuk diving.'
        : 'Pemain 1 memakai A/D, W/S dan E/Q/R/F. Pemain 2 memakai panah dan K/L/O/J.')
      card.replaceChildren(...ATHLETES.map(id => playerCard(id, ready[id] ? 'Siap' : 'Belum siap', true, outfits[id], true)))
      actions.append(button('Coba kontrol', () => { unlock(); startTraining('aim') }),
        button('Pengaturan kontrol', openControls), button('Kembali', () => {
          sessionWins.clear()
          localChallenge = null
          back()
        }))
    }
    if (mode === 'lobby') actions.append(button('Pengaturan kontrol', openControls))
    print(get('notice'), copied || (mode === 'tour-menu' ? tour.message : '')
      || (mode === 'entry' || mode === 'lobby' ? client.notice : '') || issue())
  }

  function confirmTourReset() {
    const dialog = document.createElement('dialog')
    dialog.className = 'arcade-dialog'
    dialog.setAttribute('aria-label', 'Reset Kejuaraan')
    const copy = document.createElement('p')
    copy.textContent = 'Hapus medali dan buka kembali Kejuaraan dari rival pertama?'
    const form = document.createElement('form')
    form.method = 'dialog'
    const cancel = document.createElement('button')
    cancel.textContent = 'Batal'
    cancel.autofocus = true
    form.append(cancel, button('Reset tur', () => {
      tour.medals.fill(0)
      for (const id of ATHLETES) if (outfits[id] >= 2) outfits[id] = 0
      tour.message = saveTour(tour.medals)
      rival = 0
      dialog.close()
      update()
    }))
    dialog.append(copy, form)
    root.append(dialog)
    dialog.addEventListener('close', () => dialog.remove(), { once: true })
    dialog.showModal()
  }

  function renderChallenge(visible: boolean) {
    const element = get('challenge')
    show(element, visible)
    element.replaceChildren()
    if (!visible) return
    const online = mode === 'lobby'
    const snap = client.snapshot
    const current = online ? snap?.smashLobby?.challenge : localChallenge
    const accepted = current?.votes[1] && current.votes[2]
    const label = document.createElement('label')
    label.textContent = accepted ? 'Tantangan disepakati' : 'Usulkan tantangan'
    const select = document.createElement('select')
    select.append(new Option('Tanpa tantangan', ''), ...CHALLENGES.map((value, index) => new Option(value, String(index))))
    select.value = current ? String(current.id) : ''
    select.disabled = Boolean(online && snap?.gameProposal)
    select.addEventListener('change', () => {
      const id = select.value === '' ? null : Number(select.value)
      if (online) void client.configure({ kind: 'smash-challenge', challengeId: id })
      else {
        localChallenge = id === null ? null : { id, votes: { 1: false, 2: false } }
        ready = { 1: false, 2: false }
        renderMenuKey = ''
        update()
      }
    })
    label.append(select)
    element.append(label)
    if (!current || accepted) return
    for (const id of online ? [client.session?.player ?? 1] : ATHLETES) {
      const respond = (value: boolean) => {
        if (online && snap?.smashLobby?.challenge) void client.configure({
          kind: 'smash-challenge-vote', revision: snap.smashLobby.challenge.revision, value,
        })
        else if (localChallenge) {
          if (value) localChallenge.votes[id] = true
          else localChallenge = null
          renderMenuKey = ''
          update()
        }
      }
      element.append(button('P' + id + (current.votes[id] ? ' setuju' : ' Setuju'), () => respond(true), false, current.votes[id]),
        button('P' + id + ' Tolak', () => respond(false)))
    }
  }

  function playerCard(id: PlayerId, status: string, editable: boolean, outfit: number, local = false) {
    const card = document.createElement('section')
    const label = document.createElement('strong')
    const line = document.createElement('span')
    label.textContent = playerName(id)
    line.textContent = status
    card.append(label, line)
    if (editable) {
      const select = document.createElement('select')
      select.setAttribute('aria-label', 'Karakter pemain ' + id)
      select.append(new Option('Raket', '0'), new Option('Net', '1'))
      if (tour.medals.every(Boolean)) select.append(new Option('Jersey juara', '2'))
      if (tour.medals.every(medal => medal === 3)) select.append(new Option('Jersey dan jejak emas', '3'))
      select.value = Array.from(select.options).some(option => Number(option.value) === outfit) ? String(outfit) : '0'
      select.disabled = Boolean(client.snapshot?.gameProposal)
      select.addEventListener('change', () => {
        const index = local ? id : 1
        outfits[index] = Number(select.value)
        try { localStorage.setItem('smash-outfit-' + index, select.value) } catch { /* keep for this session */ }
        if (local) { ready = { 1: false, 2: false }; update() }
        else if (client.snapshot) void client.configure({
          kind: 'profile', profile: { ...client.snapshot.profiles[id], character: Number(select.value) },
        })
      })
      card.append(select)
    }
    const rules = local ? localRules : client.snapshot?.smash?.rules
    if (rules?.mode === 'chaos') {
      const ultimate = document.createElement('select')
      ultimate.setAttribute('aria-label', 'Jurus pemain ' + id)
      putOptions(ultimate, ULTIMATES, value => ULTIMATE_INFO[value as Ultimate][0])
      ultimate.value = rules.ultimates[id]
      ultimate.disabled = !editable || Boolean(client.snapshot?.gameProposal)
      const hint = document.createElement('span')
      hint.textContent = ULTIMATE_INFO[rules.ultimates[id]][1]
      ultimate.addEventListener('change', () => {
        const value = ultimate.value as Ultimate
        if (!local) void client.configure({ kind: 'smash-ultimate', ultimate: value })
        else {
          localRules.ultimates[id] = value
          ready = { 1: false, 2: false }
          localChallenge = null
          renderMenuKey = ''
          update()
        }
      })
      card.append(ultimate, hint)
    }
    if (local) card.append(button(ready[id] ? 'Batal Siap P' + id : 'Siap P' + id,
      () => voteLocal(id, () => startLocal()), !ready[id], Boolean(issue())))
    return card
  }

  async function copyInvite(share: boolean) {
    try {
      if (share && navigator.share) await navigator.share({ title: 'Main Smash Rush', url: link.value })
      else { await navigator.clipboard.writeText(link.value); copied = 'Tautan disalin.' }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return
      link.select()
      copied = 'Salin tautan yang sudah dipilih.'
    }
    update()
  }

  async function showQr() {
    const canvas = get<HTMLCanvasElement>('qr-image')
    if (!canvas.hidden) { show(canvas, false); return }
    try {
      const { default: qr } = await import('qrcode')
      if (signal.aborted || mode !== 'lobby') return
      await qr.toCanvas(canvas, link.value, { width: 150, margin: 2 })
      show(canvas, true)
    } catch { copied = 'Kode QR gagal dibuat. Gunakan Salin tautan.'; update() }
  }

  function cardOptions() {
    const dialog = document.createElement('dialog')
    dialog.className = 'arcade-dialog'
    dialog.setAttribute('aria-label', 'Kartu hasil Smash Rush')
    const text = document.createElement('p')
    text.textContent = 'Buat kartu hasil pertandingan.'
    const label = document.createElement('label')
    const named = document.createElement('input')
    named.type = 'checkbox'
    named.checked = true
    label.append(named, 'Tampilkan nama pemain')
    const finish = (file: File) => {
      const url = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = url
      link.download = file.name
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
    }
    let file: File | undefined
    const share = button('Bagikan', () => {
      if (!file) return
      navigator.share({ files: [file] }).catch(error => {
        if (error?.name !== 'AbortError') text.textContent = 'Tidak bisa berbagi. Kartu bisa diunduh.'
      })
    }, false, true)
    const snapshot = state
    const names: [string, string] = [playerName(1), playerName(2)]
    const download = button('Unduh PNG', () => {
      void resultCard(snapshot, named.checked ? names : ['P1', 'P2']).then(result => {
        if (!dialog.open) return
        file = result
        finish(result)
        share.disabled = !navigator.canShare?.({ files: [result] })
      }).catch(() => { text.textContent = 'Kartu hasil tidak bisa dibuat.' })
    }, true)
    named.addEventListener('change', () => { file = undefined; share.disabled = true })
    dialog.append(text, label, download, share, button('Tutup', () => dialog.close()))
    root.append(dialog)
    dialog.addEventListener('close', () => dialog.remove(), { once: true })
    dialog.showModal()
  }

  function recordResult(online: boolean) {
    if (state.phase !== 'finished') return
    if (mode === 'tour' && tourResult < 0) {
      tourResult = medalFor(state, rival)
      if (tourResult > tour.medals[rival]) {
        tour.medals[rival] = tourResult
        tour.message = saveTour(tour.medals)
      }
      return
    }
    if ((mode !== 'local' && !online) || !state.winner) return
    const snap = client.snapshot
    const result = online ? [snap?.id, snap?.gameEpoch, snap?.round].join(':') : String(localMatch)
    if (lastRecorded === result) return
    lastRecorded = result
    const key = state.rules.mode + ':' + state.format
    const wins = sessionWins.get(key) ?? { 1: 0, 2: 0 }
    wins[state.winner] += 1
    sessionWins.set(key, wins)
  }

  function renderArena() {
    const snap = mode === 'online' ? client.snapshot : null
    const gear = snap ? { 1: snap.profiles[1].character, 2: snap.profiles[2].character } : outfits
    const seat = snap ? client.session?.player ?? 1 : 1
    court.draw(state, gear, { timingCue, reducedMotion, mutePlayer: muteEmotes && snap ? opponents(seat) : undefined,
      target: mode !== 'practice' ? undefined : training === 'smash' ? 'smash'
        : training === 'aim' ? attempts % 2 ? 'far' : 'near' : undefined })
    effects(state)
    recordResult(Boolean(snap))
    const team = state.team
    const live = ['serve', 'rally'].includes(state.phase) && allowInput()
    if (!live && emoteOwner !== undefined) closeEmote()
    const social = live && (mode === 'local' || mode === 'online')
    show(get('emote-bar'), social)
    const picker = get('emote-picker')
    picker.classList.toggle('smash-emote-right', emoteOwner === 2)
    let smashReadyPlayer: PlayerId | undefined
    for (const id of ATHLETES) {
      print(get('name-' + id), playerName(id) + (snap && client.session?.player === id ? ' · Kamu' : ''))
      print(get('score-' + id), String(team ? team.contribution[id] : state.score[id]))
      const energy = get<HTMLProgressElement>('energy-' + id)
      energy.value = state.players[id].stamina
      energy.title = 'Stamina · Lompat 10 · Smash 30 · Diving 35'
      energy.dataset.low = String(state.players[id].stamina < 30)
      show(get('emote-' + id), !snap || id === seat)
      const panel = root.querySelector<HTMLElement>('[data-controls="' + id + '"]')!
      const ultimate = panel.querySelector<HTMLButtonElement>('[data-shot="ultimate"]')!
      const athlete = state.players[mode === 'online' ? seat : id]
      show(ultimate, state.rules.mode === 'chaos')
      ultimate.disabled = state.phase !== 'rally' || athlete.meter < 100 || athlete.used
      print(ultimate, athlete.armedAt !== null ? 'Batal' : athlete.meter >= 100 ? 'Jurus' : athlete.meter + '%')
      const smashButton = panel.querySelector<HTMLButtonElement>('[data-shot="smash"]')!
      const controlId = mode === 'local' ? id : 1
      const aim = automatic[controlId] ? 0 : controls.direction(controlId)
      const ready = live && (timingCue || (mode === 'practice' && training === 'smash'))
        && (mode === 'local' || id === seat) && canSmashNow(state, id, aim)
      if (ready) smashReadyPlayer = id
      smashButton.dataset.ready = String(ready)
      print(smashButton, team ? 'Umpan' : ready ? 'Smash!' : 'Smash')
      const cue = state.feedbackByPlayer[id]
      const visible = cue && state.tick - cue.at < 36 && (state.phase === 'rally'
        || (state.phase === 'serve' && (cue.text.startsWith('Servis pakai') || cue.text === 'Tunggu servis lawan')))
      print(get('cue-' + id), ready ? 'Smash sekarang!' : visible && state.rules.mode !== 'classic' ? cue.text : '')
    }
    const challenge = snap?.smashLobby?.challenge ?? (!snap ? localChallenge : null)
    const agreed = challenge?.votes[1] && challenge.votes[2] ? CHALLENGES[challenge.id] : ''
    const chaos = state.rules.mode === 'chaos'
    const arenaHint = chaos && state.rules.hazards && state.phase === 'serve'
      ? state.rules.arena === 'sunset' ? ' · Angin ' + (beachWind(state) > 0 ? '→' : '←')
        : state.rules.arena === 'volcano' ? ' · Zona panas ' + (hotZone(state) < 3 ? 'dekat' : 'jauh') : '' : ''
    const setPoint = ATHLETES.some(id => winningPoint(state.score[id] + 1, state.score[opponents(id)], state.format))
    print(get('game-label'), team ? team.total + '/20 · ' + Math.ceil(team.remaining / 60) + ' dtk · ' + team.chances + ' kesempatan'
      : mode === 'practice' ? trainingNames[training] : 'Gim ' + state.game
      + (state.format === 'series' ? ' · ' + state.wins[1] + '–' + state.wins[2] : ''))
    const practiceHint = mode === 'practice' && training === 'aim' ? 'Pukul ' + (attempts % 2 ? 'jauh' : 'dekat') + ' · ' + successes + '/6'
      : mode === 'practice' && training === 'block' ? 'Blok ' + state.stats[1].blocks + ' · Kembali ' + successes + '/5'
        : mode === 'practice' && training === 'smash' ? smashPracticePrompt(state) + ' · ' + successes + '/' + attempts : ''
    print(get('phase-label'), practiceHint || (state.phase === 'serve' ? 'Servis · ' + playerName(state.server)
      + ' · ' + Math.max(1, Math.ceil((state.until - state.tick) / 60)) + ' dtk' + arenaHint
      : state.phase === 'rally' ? (setPoint && !team && mode !== 'practice' ? 'Poin penentu · ' : '') + 'Reli ' + state.hits : ''))
    const point = state.point
    const feedback = state.feedback
    print(get('feedback'), state.phase === 'point' && point ? (team ? 'Kesempatan berkurang · ' : playerName(point.player) + ' +1 · ')
      + ({ in: 'Kok masuk', net: 'Kena net', out: 'Kok keluar' }[point.reason])
      : state.rules.mode === 'classic' && !smashReadyPlayer && feedback && state.tick - feedback.at < 36
        && (state.phase === 'rally' || (state.phase === 'serve'
          && (feedback.text.startsWith('Servis pakai') || feedback.text === 'Tunggu servis lawan'))) ? feedback.text : '')
    print(get('tip'), mode === 'practice' ? practiceCopy[training] + ' ' + progress()
      : state.phase === 'serve' ? ['Pukul untuk servis pendek · Lob untuk servis panjang.', agreed].filter(Boolean).join(' · ')
        : chaos ? ATHLETES.map(id => playerName(id) + ' · ' + ULTIMATE_INFO[state.rules.ultimates[id]][0] + ' '
          + (state.players[id].armedAt !== null ? 'bersiap' : state.players[id].meter + '%')).join('  /  ')
          : !touch() ? 'A/D dan panah untuk bergerak · E / K untuk memukul.' : '')
    const networkWait = snap && !client.connected && !client.closed
    const phase = snap?.phase
    const remaining = Math.ceil((snap?.countdown ?? countdown) / 60)
    const key = [state.phase, phase, remaining, paused, networkWait, client.closed, client.busy, issue(),
      ready[1], ready[2], snap?.seats[1]?.vote, snap?.seats[2]?.vote, snap?.seats[1]?.connected, snap?.seats[2]?.connected,
      snap?.abandonVotes[1], snap?.abandonVotes[2], state.winner, mode,
      snap?.smashLobby?.editVotes[1], snap?.smashLobby?.editVotes[2], editVotes[1], editVotes[2],
      mode === 'practice' && attempts, mode === 'practice' && tutorDemo].join('|')
    if (key === renderOverlayKey) return
    renderOverlayKey = key
    const overlay = get('overlay')
    const title = get('overlay-title')
    const copy = get('overlay-copy')
    const options = get('overlay-actions')
    function dialog(name: string, description: string, ...buttons: HTMLButtonElement[]) {
      show(overlay, true)
      print(title, name)
      print(copy, description)
      options.replaceChildren(...buttons)
    }
    const abandon = snap ? button(snap.abandonVotes[seat] ? 'Batal akhiri'
      : snap.abandonVotes[opponents(seat)] ? 'Setuju akhiri' : 'Akhiri pertandingan',
      () => void client.configure({ kind: 'abandon-match' }), false, !snap.seats[opponents(seat)]?.connected) : undefined
    if (networkWait) {
      dialog('Menyambung kembali', 'Kursimu ditahan sementara.', button('Coba Lagi', () => void client.restore(), true), button('Katalog', home))
    } else if (phase === 'paused' || paused || issue()) {
      const resume = () => mode === 'online' ? voteOnline() : resumeLocal()
      const buttons = mode === 'local' ? ATHLETES.map(id => button(ready[id] ? 'P' + id + ' siap' : 'P' + id + ' Lanjut',
        () => voteLocal(id, resumeLocal), true, Boolean(issue())))
        : [button(snap?.seats[seat]?.vote ? 'Batal Lanjut' : 'Lanjut', resume, true,
          Boolean(issue() || (snap && (!snap.seats[opponents(seat)]?.connected || snap.abandonVotes[1] || snap.abandonVotes[2]))))]
      if (mode === 'practice') buttons.push(button('Ulangi', () => startTraining(training, trainingRoom)),
        button(trainingRoom ? 'Kembali ke lobi' : 'Pilih latihan lain', () => {
          const joined = trainingRoom
          exitTraining()
          if (!joined && trainingBack === 'home') { practiceMenu = true; update() }
        }))
      if (mode === 'tour') buttons.push(button('Kejuaraan', () => { mode = 'tour-menu'; update() }))
      if (abandon) buttons.push(abandon)
      dialog('Dijeda', issue() || (trainingRoom && snap?.seats[opponents(seat)] ? 'Teman sudah masuk. Kembali ke lobi saat siap.'
        : 'Siap lagi untuk melanjutkan.'), ...buttons, button('Panduan', openGuide), button('Kontrol', openControls), button('Katalog', home))
    } else if (phase === 'countdown' || countdown > 0) {
      dialog(String(Math.max(1, remaining)), 'Bersiap di garis servis.')
    } else if (trainingFinished()) {
      dialog(tutorDemo ? 'Contoh selesai' : 'Latihan selesai', progress(),
        button('Ulangi', () => startTraining(training, trainingRoom), true),
        ...(training === 'smash' ? [] : [button('Lihat contoh', () => startTraining(training, trainingRoom, true))]),
        button(trainingRoom ? 'Kembali ke lobi' : 'Pilih latihan lain', () => { exitTraining(); practiceMenu = true; update() }))
    } else if (mode === 'tour' && state.phase === 'finished') {
      const next = rival + 1
      dialog(state.winner === 1 ? 'Menang · ' + MEDALS[tourResult] : RIVALS[rival].name + ' menang',
        state.score[1] + '–' + state.score[2] + ' · ' + RIVALS[rival].mission + (tour.message ? ' · ' + tour.message : ''),
        ...(state.winner === 1 && next < RIVALS.length ? [button('Lawan berikutnya', () => startTour(next), true)] : []),
        button('Coba lagi', () => startTour(rival), state.winner !== 1),
        button('Latih teknik', () => { tourTraining = true; startTraining(RIVALS[rival].training) }),
        button('Kejuaraan', () => { mode = 'tour-menu'; update() }))
    } else if (state.phase === 'between' || state.phase === 'finished') {
      const finished = state.phase === 'finished'
      const scores = state.games.map(gim => gim[1] + '–' + gim[2]).join(' · ')
      const wins = sessionWins.get(state.rules.mode + ':' + state.format)
      const description = team ? team.total + '/20 pengembalian · Rentetan terbaik ' + team.best
        + ' · Kontribusi ' + team.contribution[1] + '–' + team.contribution[2]
        : 'Skor ' + scores + ' · Reli terpanjang ' + state.longest
        + (finished ? ' · Perfect ' + state.stats[1].perfect + '–' + state.stats[2].perfect
          + ' · Smash poin ' + state.stats[1].smashPoints + ' dari ' + state.stats[1].smashes + ' / '
          + state.stats[2].smashPoints + ' dari ' + state.stats[2].smashes
          + ' · Blok ' + state.stats[1].blocks + '–' + state.stats[2].blocks
          + ' · Diving ' + state.stats[1].saves + '–' + state.stats[2].saves : '')
        + (finished && wins ? ' · Rekor sesi ' + wins[1] + '–' + wins[2] : '')
      const next = () => {
        if (finished) startLocal(state.format)
        else { continueSmash(state); resumeLocal() }
      }
      const message = team ? (team.won ? 'Target tercapai!' : 'Target belum tercapai')
        : finished ? playerName(state.winner!) + ' menang!' : 'Gim ' + state.game + ' selesai'
      const wantsEdit = snap ? ATHLETES.some(id => snap.smashLobby?.editVotes[id]) : editVotes[1] || editVotes[2]
      const buttons = mode === 'online' ? [button(snap?.seats[seat]?.vote ? 'Batal' : finished ? 'Main lagi' : 'Gim berikutnya',
        voteOnline, true, Boolean(wantsEdit || client.closed || !snap?.seats[opponents(seat)]?.connected || snap.abandonVotes[1] || snap.abandonVotes[2]))]
        : ATHLETES.map(id => button(ready[id] ? 'P' + id + ' siap' : 'P' + id + (finished ? ' Main lagi' : ' Lanjut'),
          () => voteLocal(id, next), true, wantsEdit))
      if (finished) {
        if (snap) buttons.push(button(snap.smashLobby?.editVotes[seat] ? 'Batal ubah aturan' : 'Ubah aturan',
          () => void client.configure({ kind: 'smash-edit', value: !snap.smashLobby?.editVotes[seat] }),
          false, !snap.seats[opponents(seat)]?.connected || client.closed))
        else for (const id of ATHLETES) buttons.push(button('P' + id + (editVotes[id] ? ' Batal ubah' : ' Ubah aturan'), () => {
          editVotes[id] = !editVotes[id]
          ready = { 1: false, 2: false }
          if (editVotes[1] && editVotes[2]) {
            localNextServer = opponents(state.firstServer)
            localStarted = false
            localChallenge = null
            update()
          } else renderArena()
        }))
        buttons.push(button('Kartu hasil', cardOptions))
      }
      if (snap && finished && !client.closed) buttons.push(button('Ganti game', () => switcher.choose(snap)))
      else if (abandon && !client.closed) buttons.push(abandon)
      dialog(message, description, ...buttons, button('Katalog', home))
    } else show(overlay, false)
  }

  function progress() {
    if (training === 'aim') return successes + ' berhasil dari ' + attempts + (tutorDemo ? ' percobaan'
      : '/6 · Target ' + (attempts % 2 ? 'jauh' : 'dekat') + (successes >= 4 ? ' · Target tercapai' : ''))
    if (training === 'block') return successes + ' pengembalian · ' + state.stats[1].blocks + ' Blok · ' + attempts + '/5'
      + (successes >= 3 && state.stats[1].blocks > 0 ? ' · Target tercapai' : '')
    if (training === 'serve' || training === 'smash') return attempts >= 5
      ? (successes >= (training === 'serve' ? 4 : 3) ? 'Target tercapai · ' : 'Coba ulangi · ') + successes + '/5'
      : successes + ' berhasil dari ' + attempts + ' percobaan'
    if (training === 'rally') return state.longest >= 8 ? 'Target tercapai!' : 'Terbaik ' + state.longest + '/8'
    if (training === 'ultimate') return ULTIMATE_INFO[state.rules.ultimates[1]][1]
    return 'Skor ' + state.score[1] + '–' + state.score[2]
  }

  function trainingFinished() {
    if (mode !== 'practice' || !['aim', 'block', 'smash'].includes(training)) return false
    return attempts >= (tutorDemo ? 1 : training === 'aim' ? 6 : 5)
  }

  function trainingProgress() {
    if (training === 'aim' || training === 'block') {
      if (state.phase === 'serve') {
        tutorContact = tutorBlock = false
        lastPracticeHits = 0
      }
      if (state.phase === 'rally' && state.hits !== lastPracticeHits && state.last?.player === 1) {
        tutorContact = training === 'aim' ? state.last.shot === 'hit'
          : Math.abs(state.flight?.target ?? 0) <= 6
        tutorBlock = state.last.shot === 'block'
      }
      lastPracticeHits = state.hits
      if (state.phase !== 'point' || practiceRally === state.rally) return
      practiceRally = state.rally
      const x = state.point?.x ?? 0
      const [min, max] = attempts % 2 ? [4, 5.1] : [1.8, 2.9]
      if (tutorContact && state.point?.reason === 'in'
        && (training === 'block' ? x > 0 || tutorBlock : x >= min && x <= max)) successes += 1
      attempts += 1
      controls.clear()
      return
    }
    if (attempts >= 5 || (training !== 'serve' && training !== 'smash')) return
    if (training === 'serve' && state.phase === 'rally' && practiceRally !== state.rally && state.last?.player === 1) {
      practiceRally = state.rally
      const target = attempts % 2 ? 'lob' : 'hit'
      attempts += 1
      if (state.last.shot === target) successes += 1
    }
    if (training === 'smash' && state.phase === 'point' && practiceRally !== state.rally) {
      practiceRally = state.rally
      attempts += 1
      if (state.stats[1].smashes > smashesAtServe) successes += 1
      smashesAtServe = state.stats[1].smashes
    }
  }

  function localInput(id: PlayerId): SmashInput {
    const input = controls.take(id)
    const emote = pendingEmotes[id]
    delete pendingEmotes[id]
    if (mode === 'practice' && tutorDemo && (training === 'aim' || training === 'block')) return smashDemo(state, training)
    return { ...input, aim: automatic[id] ? 0 : input.aim, emote }
  }

  function frame(time: number) {
    const elapsed = Math.min(100, time - lastFrame)
    lastFrame = time
    if (mode === 'online' && allowInput()) {
      const input = controls.take(1)
      if (input.direction !== lastDirection || time - lastMove >= 95) {
        lastDirection = input.direction
        lastMove = time
        client.move({ horizontal: input.direction as -1 | 0 | 1, vertical: 0 })
      }
      if (input.jump) client.racket('jump')
      if (input.technique) client.racket(input.technique, automatic[1] ? 0 : input.aim)
      if (input.ultimate !== undefined && state.rules.mode === 'chaos') {
        client.smashAction({ kind: 'ultimate', aim: input.ultimate })
      }
    } else if (mode !== 'online' && playing() && !paused && !issue() && !exitBlocked && !trainingFinished()) {
      bank += elapsed
      while (bank >= 1000 / 60) {
        bank -= 1000 / 60
        if (countdown > 0) {
          countdown -= 1
          if (!countdown) controls.clear()
        } else {
          const opponent = mode === 'tour' ? smashBot(state, 'free', RIVALS[rival].difficulty, rival)
            : mode === 'practice' ? smashBot(state, training, difficultySelect.value as Difficulty) : localInput(2)
          stepSmash(state, { 1: localInput(1), 2: opponent },
            mode === 'practice' ? training : undefined)
          if (mode === 'practice') trainingProgress()
          if (trainingFinished()) { bank = 0; break }
        }
      }
    }
    if (mode === 'online') {
      const current = client.snapshot
      const key = current && [current.phase, current.generation, current.gameEpoch, current.smash?.rally].join(':')
      if (key && key !== phaseKey) { controls.clear(); closeEmote(); phaseKey = key }
    }
    if (playing()) renderArena()
    animation = requestAnimationFrame(frame)
  }

  if (entry.replace) {
    void client.restore(entry.replace, true).then(async () => {
      if (closing || signal.aborted) return
      await client.leave()
      if (signal.aborted) return
      replacing = false
      update()
    })
  } else if (entry.resume) void client.restore(entry.resume)
  update()
  if (entry.join && !entry.resume) code.focus()
  animation = requestAnimationFrame(frame)

  return {
    closeDialog() {
      const dialog = root.querySelector<HTMLDialogElement>('dialog[open]')
      if (!dialog) return false
      dialog.close()
      return true
    },
    exitNotice() {
      if (client.session || client.busy) return 'Kamu akan meninggalkan room. Jika pertandingan sedang berjalan, ronde berakhir.'
      if (playing() && state.phase !== 'finished') return 'Pertandingan saat ini akan diakhiri.'
      return undefined
    },
    pauseForExit() { exitBlocked = true; suspend() },
    cancelExit() { exitBlocked = false; adjustViewport() },
    async leave() {
      closing = true
      if (client.session || client.busy) await client.leave()
      client.dispose()
    },
    async dispose() {
      signalSource.abort()
      cancelAnimationFrame(animation)
      controls.clear()
      if (audio) void audio.close()
      root.remove()
    },
  }
}
