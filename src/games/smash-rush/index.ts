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
  ATHLETES, clearSmashInput, continueSmash, createSmash, opponents, smashBot, stepSmash, winningPoint,
  type SmashFormat, type SmashState, type Training,
} from './sim'

type Mode = 'home' | 'entry' | 'lobby' | 'local' | 'practice' | 'online'
const formats: Record<SmashFormat, string> = { classic: 'Classic', series: 'Best of 3', point: 'Satu Poin' }
const trainingNames: Record<Training, string> = {
  serve: 'Belajar servis', rally: 'Jaga reli', smash: 'Lompat dan smash', free: 'Main bebas',
}
const practiceCopy: Record<Training, string> = {
  serve: 'Selang-seling servis pendek dan panjang. Target 4 dari 5 percobaan.',
  rally: 'Jaga kok tetap di udara. Target 8 kontak dalam satu reli.',
  smash: 'Serang umpan tinggi bot. Target 3 smash sah dari 5 umpan.',
  free: 'Latihan melawan bot. Ulangi kapan saja dari menu jeda.',
}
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
        <label data-id="format-field">Format <select data-id="format"><option value="classic">Classic · satu gim</option><option value="series">Best of 3</option><option value="point">Satu Poin</option></select></label>
        <label>Kontrol <select data-id="input"><option value="auto">Otomatis</option><option value="touch">Sentuh</option><option value="keyboard">Keyboard</option></select></label>
        <label data-id="hand-field"><input type="checkbox" data-id="hand"> Joystick di kanan</label>
      </div>
      <div data-id="players" class="smash-players" hidden></div>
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
    for (const id of ATHLETES) outfits[id] = Number(localStorage.getItem('smash-outfit-' + id)) === 1 ? 1 : 0
  } catch { /* device preferences are optional */ }
  if (entry.code) code.value = entry.code

  const touch = () => inputSelect.value === 'touch' || (inputSelect.value === 'auto' && media.matches)
  const issue = () => !touch() ? '' : innerWidth < innerHeight ? 'Putar HP mendatar.'
    : innerWidth < 568 || innerHeight < 280 ? 'Perbesar area permainan atau gunakan layar penuh.' : ''
  const playing = () => mode === 'online' || mode === 'practice' || (mode === 'local' && localStarted)
  const allowInput = () => !paused && !exitBlocked && !issue() && !guide?.open && !document.querySelector('dialog[open]')
    && (mode === 'practice' || (mode === 'local' && playing() && !countdown)
      || (mode === 'online' && client.connected && !client.closed && client.snapshot?.phase === 'playing'))
  const controls = new SmashControls(root, signal, allowInput, () => mode !== 'local', togglePause)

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
  $format.addEventListener('change', () => {
    ready = { 1: false, 2: false }
    if (mode === 'lobby') void client.configure({ kind: 'smash-format', format: $format.value as SmashFormat })
    update()
  }, { signal })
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
    if (mode === 'practice' && id === 2) return 'Bot'
    return ((mode === 'online' || mode === 'lobby') ? client.snapshot?.profiles[id].name : names[id]) || 'Pemain ' + id
  }

  function availability(): Availability {
    if (exitBlocked || document.hidden || !document.hasFocus()) return 'hidden'
    if (guide?.open) return 'guide'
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
    client.stop()
    if (client.session) client.setAvailability('hidden')
    if (playing() && mode !== 'online') pauseLocal()
  }

  function pauseLocal() {
    if (paused || state.phase === 'finished' || state.phase === 'between') return
    paused = true
    ready = { 1: false, 2: false }
    controls.clear()
    clearSmashInput(state)
    update()
  }

  function togglePause() {
    if (!playing()) return
    if (mode === 'online') {
      controls.clear()
      if (client.snapshot?.phase === 'paused') voteOnline()
      else client.pause()
    } else if (paused) {
      if (mode === 'practice' && !issue()) resumeLocal()
    } else pauseLocal()
  }

  function openGuide() {
    if (guide?.open) return
    if (playing() && mode !== 'online') pauseLocal()
    controls.clear()
    guide = showGuide(root)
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
    dialog.addEventListener('close', () => dialog.remove(), { once: true })
    dialog.showModal()
  }

  function resumeLocal() {
    if (issue()) return
    controls.clear()
    ready = { 1: false, 2: false }
    paused = false
    if (mode === 'local') countdown = 180
    update()
  }

  function startLocal(nextFormat = $format.value as SmashFormat) {
    bank = 0
    state = createSmash(nextFormat, state.phase === 'finished' ? opponents(state.firstServer) : Math.random() < .5 ? 1 : 2)
    ready = { 1: false, 2: false }
    paused = false
    countdown = 180
    localStarted = true
    controls.clear()
    update()
  }

  function startTraining(kind: Training, inRoom = false) {
    if (mode !== 'practice') trainingBack = mode === 'local' ? 'local' : 'home'
    training = kind
    trainingRoom = inRoom
    practiceMenu = false
    mode = 'practice'
    state = createSmash('classic', kind === 'smash' ? 2 : 1)
    countdown = 0
    bank = 0
    paused = false
    practiceRally = attempts = successes = smashesAtServe = 0
    controls.clear()
    adjustViewport()
  }

  function exitTraining() {
    mode = trainingRoom && client.session ? 'lobby' : trainingBack
    localStarted = false
    trainingRoom = false
    paused = false
    controls.clear()
    update()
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
      ready[1], ready[2], outfits[1], outfits[2], copied, snap?.revision, replacing].join('|')
    if (key === renderMenuKey) return
    renderMenuKey = key
    const actions = get('menu-actions')
    const card = get('players')
    actions.replaceChildren()
    show(get('join-form'), mode === 'entry')
    show(get('invite'), mode === 'lobby')
    show(get('format-field'), mode === 'local' || mode === 'lobby')
    show(card, mode === 'local' || mode === 'lobby')
    $format.disabled = mode === 'lobby' && (client.session?.player !== 1 || Boolean(snap?.gameProposal))
    if (mode === 'lobby' && snap?.smash) $format.value = snap.smash.format
    const back = () => { practiceMenu = false; mode = 'home'; update() }
    if (mode === 'home' && practiceMenu) {
      print(get('menu-title'), 'Pilih latihan')
      print(get('menu-copy'), 'Coba servis, pertahankan reli, atau baca umpan tinggi dari bot.')
      actions.append(...Object.entries(trainingNames).map(([id, title]) =>
        button(title, () => { unlock(); startTraining(id as Training) })), button('Kembali', back))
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
      print(get('menu-copy'), formats[snap.smash!.format] + ' · Indoor Stadium')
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
      if (!client.connected) actions.append(button('Sambung kembali', () => void client.restore()))
      card.replaceChildren(...ATHLETES.map(id => playerCard(id, snap.seats[id]
        ? !snap.seats[id]?.connected ? 'Menyambung kembali' : snap.seats[id]?.available === 'practice' ? 'Sedang latihan'
          : snap.seats[id]?.vote ? 'Siap' : 'Belum siap'
        : 'Menunggu pemain', id === seat, snap.profiles[id].character % 2)))
    } else {
      print(get('menu-title'), 'Main Lokal')
      print(get('menu-copy'), touch() ? 'Pakai satu joystick per pemain. Atas untuk lompat, bawah untuk diving.'
        : 'Pemain 1 memakai A/D, W/S dan E/Q/R/F. Pemain 2 memakai panah dan K/L/O/J.')
      card.replaceChildren(...ATHLETES.map(id => playerCard(id, ready[id] ? 'Siap' : 'Belum siap', true, outfits[id], true)))
      actions.append(button('Coba kontrol', () => { unlock(); startTraining('serve') }), button('Kembali', back))
    }
    print(get('notice'), copied || (mode === 'entry' || mode === 'lobby' ? client.notice : '') || issue())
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
      select.value = String(outfit)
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

  function renderArena() {
    const snap = mode === 'online' ? client.snapshot : null
    const gear = snap ? { 1: snap.profiles[1].character, 2: snap.profiles[2].character } : outfits
    court.draw(state, gear)
    effects(state)
    for (const id of ATHLETES) {
      print(get('name-' + id), playerName(id) + (snap && client.session?.player === id ? ' · Kamu' : ''))
      print(get('score-' + id), String(state.score[id]))
      get<HTMLProgressElement>('energy-' + id).value = state.players[id].stamina
    }
    const setPoint = ATHLETES.some(id => winningPoint(state.score[id] + 1, state.score[opponents(id)], state.format))
    print(get('game-label'), mode === 'practice' ? trainingNames[training] : 'Gim ' + state.game
      + (state.format === 'series' ? ' · ' + state.wins[1] + '–' + state.wins[2] : ''))
    print(get('phase-label'), state.phase === 'serve' ? 'Servis · ' + playerName(state.server)
      + ' · ' + Math.max(1, Math.ceil((state.until - state.tick) / 60)) + ' dtk'
      : state.phase === 'rally' ? (setPoint && mode !== 'practice' ? 'Poin penentu · ' : '') + 'Reli ' + state.hits : '')
    const point = state.point
    const feedback = state.feedback
    print(get('feedback'), state.phase === 'point' && point ? playerName(point.player) + ' +1 · '
      + ({ in: 'Kok masuk', net: 'Kena net', out: 'Kok keluar' }[point.reason])
      : state.phase === 'rally' && feedback && state.tick - feedback.at < 36 ? feedback.text : '')
    const seat = client.session?.player ?? 1
    print(get('tip'), mode === 'practice' ? practiceCopy[training] + ' ' + progress()
      : state.phase === 'serve' ? 'Pukul untuk servis pendek · Lob untuk servis panjang.'
        : touch() ? '' : 'A/D dan panah untuk bergerak · E / K untuk memukul.')
    const networkWait = snap && !client.connected && !client.closed
    const phase = snap?.phase
    const remaining = Math.ceil((snap?.countdown ?? countdown) / 60)
    const key = [state.phase, phase, remaining, paused, networkWait, client.closed, client.busy, issue(),
      ready[1], ready[2], snap?.seats[1]?.vote, snap?.seats[2]?.vote, snap?.seats[1]?.connected, snap?.seats[2]?.connected,
      snap?.abandonVotes[1], snap?.abandonVotes[2], state.winner].join('|')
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
      if (abandon) buttons.push(abandon)
      dialog('Dijeda', issue() || (trainingRoom && snap?.seats[opponents(seat)] ? 'Teman sudah masuk. Kembali ke lobi saat siap.'
        : 'Siap lagi untuk melanjutkan.'), ...buttons, button('Panduan', openGuide), button('Kontrol', openControls), button('Katalog', home))
    } else if (phase === 'countdown' || countdown > 0) {
      dialog(String(Math.max(1, remaining)), 'Bersiap di garis servis.')
    } else if (state.phase === 'between' || state.phase === 'finished') {
      const finished = state.phase === 'finished'
      const scores = state.games.map(gim => gim[1] + '–' + gim[2]).join(' · ')
      const description = 'Skor ' + scores + ' · Reli terpanjang ' + state.longest
        + (finished ? ' · Perfect ' + state.stats[1].perfect + '–' + state.stats[2].perfect
          + ' · Smash poin ' + state.stats[1].smashPoints + '–' + state.stats[2].smashPoints
          + ' · Diving ' + state.stats[1].saves + '–' + state.stats[2].saves : '')
      const next = () => {
        if (finished) startLocal(state.format)
        else { continueSmash(state); resumeLocal() }
      }
      const message = finished ? playerName(state.winner!) + ' menang!' : 'Gim ' + state.game + ' selesai'
      const buttons = mode === 'online' ? [button(snap?.seats[seat]?.vote ? 'Batal' : finished ? 'Main lagi' : 'Gim berikutnya',
        voteOnline, true, Boolean(client.closed || !snap?.seats[opponents(seat)]?.connected || snap.abandonVotes[1] || snap.abandonVotes[2]))]
        : ATHLETES.map(id => button(ready[id] ? 'P' + id + ' siap' : 'P' + id + (finished ? ' Main lagi' : ' Lanjut'), () => voteLocal(id, next), true))
      if (snap && finished && !client.closed) buttons.push(button('Ganti game', () => switcher.choose(snap)))
      else if (abandon && !client.closed) buttons.push(abandon)
      dialog(message, description, ...buttons, button('Katalog', home))
    } else show(overlay, false)
  }

  function progress() {
    if (training === 'serve' || training === 'smash') return attempts >= 5
      ? (successes >= (training === 'serve' ? 4 : 3) ? 'Target tercapai · ' : 'Coba ulangi · ') + successes + '/5'
      : successes + ' berhasil dari ' + attempts + ' percobaan'
    if (training === 'rally') return state.longest >= 8 ? 'Target tercapai!' : 'Terbaik ' + state.longest + '/8'
    return 'Skor ' + state.score[1] + '–' + state.score[2]
  }

  function trainingProgress() {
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
      if (input.technique) client.racket(input.technique)
    } else if (mode !== 'online' && playing() && !paused && !issue() && !exitBlocked) {
      bank += elapsed
      while (bank >= 1000 / 60) {
        bank -= 1000 / 60
        if (countdown > 0) {
          countdown -= 1
          if (!countdown) controls.clear()
        } else {
          stepSmash(state, { 1: controls.take(1), 2: mode === 'practice' ? smashBot(state, training) : controls.take(2) },
            mode === 'practice' ? training : undefined)
          if (mode === 'practice') trainingProgress()
        }
      }
    }
    if (mode === 'online') {
      const current = client.snapshot
      const key = current && [current.phase, current.generation, current.gameEpoch, current.smash?.rally].join(':')
      if (key && key !== phaseKey) { controls.clear(); phaseKey = key }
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
