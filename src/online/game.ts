import { actionHint, chooseTarget, hasDropAction } from '../sim/interaction'
import type { MatchState, PlayerId, Position } from '../sim/model'
import { moveExpandedChef } from '../sim/hazards'
import { dashEnabled } from '../sim/expansion'
import { DEFAULT_SETTINGS, MAPS, MODES, playerName, type MapId } from '../sim/catalog'
import { HZ, ITEMS, PLAYERS, STEP_MS } from '../sim/rules'
import type { Hud } from '../game/hud'
import { challengeProgress, challengeText, field, LobbyEditor, saveProfile, select, storedProfile } from '../game/lobby'
import { openResultCard } from '../game/result-card'
import type { Keyboard } from '../game/keyboard'
import type { Presentation } from '../game/presentation'
import type { SoundEffects } from '../game/sound'
import { TouchControls, type TouchAction } from '../game/touch'
import { isVoyage } from '../sim/voyage'
import { CAMPAIGN, campaignActive, campaignBoss, campaignStars } from '../sim/voyage-campaign'
import { ROOM_CODE, type Action, type Availability, type Direction, type RoomSnapshot } from '../shared/protocol'
import type { OnlineClient } from './client'
import { roomClient } from '../platform/connection'
import type { GameEntry } from '../platform/games'
import { RoomSwitch } from '../platform/room-switch'
import { DAPUR } from '../shared/game-catalog'

const ZERO: Direction = { horizontal: 0, vertical: 0 }
const find = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const setText = (element: HTMLElement, text: string) => {
  if (element.textContent !== text) element.textContent = text
}
const sameDirection = (a: Direction, b: Direction) => a.horizontal === b.horizontal && a.vertical === b.vertical
const opposite = (player: PlayerId) => player === 1 ? 2 : 1

export class OnlineGame {
  mode: 'home' | 'entry' | 'online' | 'local' = 'home'
  private readonly client = roomClient
  private readonly touch: TouchControls
  private readonly app = document.querySelector<HTMLElement>('.app')!
  private readonly layout = document.querySelector<HTMLElement>('.layout')!
  private readonly panel = find('mode-panel')
  private readonly leaveDialog = find<HTMLDialogElement>('leave-room-dialog')
  private readonly codeInput = find<HTMLInputElement>('room-code-input')
  private readonly touchDevice = matchMedia('(any-pointer: coarse)')
  private readonly controlMode = find<HTMLSelectElement>('control-mode')
  private lastEntry: () => void = () => void this.client.enter('create')
  private joiningByCode = false
  private lastDialog = ''
  private prior?: RoomSnapshot
  private view?: MatchState
  private remoteFrom?: Position
  private receivedAt = 0
  private offset = 0
  private inputSource: 'keyboard' | 'touch' = 'keyboard'
  private keyboardDirection: Direction = ZERO
  private touchDirection: Direction = ZERO
  private direction: Direction = ZERO
  private lastSent = 0
  private pending = new Map<string, number>()
  private feedbackUntil = 0
  private layoutTimer?: ReturnType<typeof setTimeout>
  private waitingForPause = false
  private leaving = false
  private lastIdleRender = 0
  private seat: PlayerId = 1
  private practice = false
  private trainingRoom = false
  private practicePress: TouchAction | undefined
  private practicePlaying = false
  private practiceThrow?: Direction
  private profileRoom = ''
  private releasing = false
  private readonly switcher: RoomSwitch

  constructor(private readonly hud: Hud, private readonly keyboard: Keyboard, private readonly presentation: Presentation,
    private readonly sound: SoundEffects, private readonly editor: LobbyEditor,
    private readonly startLocal: (practice?: MapId) => void, signal: AbortSignal, private readonly entry: GameEntry) {
    this.switcher = new RoomSwitch(this.client, signal)
    this.client.subscribe({
      changed: () => this.changed(),
      events: batch => {
        this.presentation.receive(batch.events, batch.tick)
        batch.events.forEach(event => this.sound.play(event.kind))
      },
      action: response => {
        if (!this.pending.delete(response.actionId)) return
        if (!response.reply.ok) {
          this.feedback(response.reply.message)
          this.presentation.receive([{ kind: 'rejected', player: this.seat, message: response.reply.message }], response.tick)
        } else if (this.pending.size === 0) this.feedback('', 0)
      },
    }, signal)
    this.touch = new TouchControls(signal, () => this.isPlaying() || this.practicePlaying,
      () => { if (!this.practice) this.touchChanged() },
      kind => { if (this.practice) this.practicePress = kind; else this.action(kind) }, find('touch-controls'),
      direction => { if (this.practice) this.practiceThrow = direction; else this.action('throw', undefined, direction) })
    const click = (id: string, run: () => void) => find(id).addEventListener('click', run, { signal })
    click('select-online', () => this.showEntry())
    click('select-local', () => this.local())
    click('select-practice', () => this.startPractice(false))
    click('room-practice', () => this.startPractice(true))
    click('room-rules', () => {
      const snap = this.client.snapshot
      if (snap?.phase === 'lobby') this.editor.open(snap, change => this.changeLobby(change), this.seat)
    })
    click('entry-back', () => {
      if (this.client.session || this.client.busy) this.confirmLeave()
      else this.home()
    })
    click('entry-local', () => this.local())
    click('create-room', () => this.enter('create'))
    click('retry-entry', () => this.lastEntry())
    click('room-ready', () => this.vote())
    click('room-switch', () => {
      if (this.client.snapshot) this.switcher.choose(this.client.snapshot)
    })
    click('leave-lobby', () => this.confirmLeave())
    click('copy-room', () => void this.share(false))
    click('share-room', () => void this.share(true))
    click('show-room-qr', () => void this.qr())
    click('resume-lobby', () => void this.client.restore())
    find('left-handed').addEventListener('change', () => this.touchSettings(true), { signal })
    find('stick-size').addEventListener('change', () => this.touchSettings(true), { signal })
    this.touchSettings(false)
    try {
      const saved = localStorage.getItem('dapur-input')
      if (saved === 'touch' || saved === 'keyboard') this.controlMode.value = saved
    } catch { /* optional */ }
    this.controlMode.addEventListener('change', () => {
      try { localStorage.setItem('dapur-input', this.controlMode.value) } catch { /* optional */ }
      this.cleanInput()
      this.changed()
    }, { signal })
    find('room-control-mode').replaceChildren(this.controlFields()[0])
    find('join-room').addEventListener('submit', event => {
      event.preventDefault()
      this.enter('join')
    }, { signal })
    this.codeInput.addEventListener('input', () => setText(find('code-error'), ''), { signal })
    this.hud.guide.addEventListener('close', () => this.availability(), { signal })
    this.leaveDialog.addEventListener('close', () => {
      if (this.leaveDialog.returnValue === 'leave') void this.leave(true)
      else this.availability()
    }, { signal })
    window.addEventListener('resize', () => {
      clearTimeout(this.layoutTimer)
      this.layoutTimer = setTimeout(() => {
        this.availability()
        this.changed()
      }, 220)
    }, { signal })
    window.addEventListener('focus', () => this.availability(), { signal })
    document.addEventListener('visibilitychange', () => this.availability(), { signal })
    window.addEventListener('pagehide', () => this.interrupt(), { signal })
    signal.addEventListener('abort', () => {
      clearTimeout(this.layoutTimer)
      this.leaveDialog.close()
    }, { once: true })
    this.home()
    if (entry.carryRoom && this.client.snapshot) this.showEntry()
    else if (entry.join || entry.resume) {
      this.codeInput.value = entry.code ?? entry.resume?.code ?? ''
      this.showEntry()
      if (entry.resume) {
        this.lastEntry = () => void this.client.restore(entry.resume)
        this.lastEntry()
      } else {
        this.codeInput.focus()
        if (entry.replace) void this.releasePrevious(entry.replace)
      }
    }
  }

  get keyboardSuspended() {
    return this.leaveDialog.open || this.mode === 'home' || this.mode === 'entry'
      || (this.mode === 'online' && this.client.snapshot?.phase === 'lobby')
  }

  private async releasePrevious(previous: NonNullable<GameEntry['replace']>) {
    this.releasing = true
    this.showJoin()
    await this.client.restore(previous, true)
    if (!this.releasing) return
    await this.client.leave()
    if (!this.releasing) return
    this.releasing = false
    this.showEntry()
  }

  private local() {
    this.practice = this.trainingRoom = false
    if (this.client.session || this.client.busy) void this.client.leave()
    this.mode = 'local'
    this.panel.hidden = true
    this.layout.hidden = false
    this.app.classList.remove('online-match', 'touch-layout', 'touch-compact', 'local-touch-layout')
    find('touch-controls').hidden = true
    this.hud.setOnline()
    this.startLocal()
  }

  home() {
    this.practice = this.trainingRoom = this.practicePlaying = false
    this.mode = 'home'
    this.cleanInput()
    find('back-mode').hidden = true
    this.panel.hidden = false
    this.layout.hidden = true
    this.hud.pause.disabled = true
    this.app.classList.remove('online-match', 'touch-layout', 'touch-compact', 'local-touch-layout')
    find('end-series').hidden = true
    find('practice-notice').hidden = true
    find('local-rules').hidden = true
    this.hud.setOnline()
    this.hud.guidebook.setSettings()
    this.sections('Pilih cara bermain', 'Masak berdua di satu perangkat, main lewat room, atau latihan sendiri.', 'mode-home')
  }

  private showEntry() {
    this.mode = 'entry'
    this.changed()
  }

  private startPractice(fromRoom: boolean) {
    const snap = this.client.snapshot
    if (fromRoom && (snap?.phase !== 'lobby' || snap.seats[opposite(this.seat)])) return
    this.practice = true
    this.trainingRoom = fromRoom
    this.mode = 'local'
    this.panel.hidden = true
    this.layout.hidden = false
    this.client.setAvailability('practice')
    this.startLocal(fromRoom ? snap!.settings.map : DEFAULT_SETTINGS.map)
  }

  get trainingInRoom() { return this.trainingRoom }
  get usesTouch() {
    return this.controlMode.value === 'touch' || (this.controlMode.value === 'auto' && this.touchDevice.matches)
  }

  controlFields() {
    const mode = field('Kontrol', select([['auto', 'Otomatis'], ['touch', 'Sentuh'], ['keyboard', 'Keyboard']],
      this.controlMode.value, value => {
        this.controlMode.value = value
        this.controlMode.dispatchEvent(new Event('change'))
      }))
    const size = find<HTMLSelectElement>('stick-size')
    const handed = find<HTMLInputElement>('left-handed')
    const side = document.createElement('input')
    side.type = 'checkbox'
    side.checked = handed.checked
    side.onchange = () => { handed.checked = side.checked; this.touchSettings(true) }
    return [
      mode,
      field('Joystick di kanan · satu koki', side),
      field('Ukuran joystick · satu koki', select([['96', 'Ringkas'], ['108', 'Sedang'], ['120', 'Besar']],
        size.value, value => { size.value = value; this.touchSettings(true) })),
    ]
  }
  get localTouchIssue() {
    if (!this.usesTouch) return ''
    if (innerWidth < innerHeight) return 'Putar HP untuk bermain'
    return innerWidth < 568 || innerHeight < 280 ? 'Perbesar area bermain' : ''
  }
  get practiceTouch() { return this.practice && this.usesTouch }
  get voyageActive() { return Boolean(this.view && isVoyage(this.view)) }
  get aimDirection() { return this.touch.aimDirection ?? this.keyboard.aimDirection(1) ?? this.keyboard.aimDirection(2) }
  get practiceNeedsLayout() { return Boolean(this.hint()) }
  get onlineEmotesActive() { return this.isPlaying() }
  get preferredEmote() { return this.client.snapshot?.profiles[this.seat].emote ?? 0 }
  emote(index: number) { this.action('emote', index) }
  suspendMovement() { this.cleanInput() }

  renderPractice(state: MatchState, playing: boolean) {
    this.practicePlaying = playing && this.practiceTouch && this.viewportAvailability() === 'ready'
    this.app.classList.toggle('online-match', this.practiceTouch)
    this.app.classList.toggle('touch-layout', this.practiceTouch)
    this.app.classList.toggle('touch-compact', this.practiceTouch && innerWidth >= innerHeight && innerHeight <= 520)
    find('touch-controls').hidden = !this.practiceTouch
    find('touch-priority').hidden = !this.practiceTouch
    const chef = state.chefs[1]
    this.touch.label(chooseTarget(state, 1)?.label ?? 'Aksi', hasDropAction(state, 1), Boolean(chef.chopping))
    this.touch.throwing(isVoyage(state))
    this.touch.dashLabel(Boolean(dashEnabled(state)), (state.expansion?.effects[1].dashReady ?? 0) - state.tick)
    this.touch.ultimateLabel(state, 1)
    setText(find('touch-priority'), 'Latihan')
    setText(find('touch-held'), chef.held ? ITEMS[chef.held].name : 'Tangan kosong')
    setText(find('touch-stove'), state.stove.kind === 'empty' ? 'Kompor kosong' : state.tick >= state.stove.readyAt ? 'Siap diangkat' : 'Memasak')
    this.trainingNotice()
  }

  private trainingNotice() {
    const notice = find('practice-notice')
    const peer = this.client.snapshot?.seats[opposite(this.seat)]
    notice.hidden = !this.trainingRoom || (!peer && !this.client.closed)
    if (!notice.hidden) {
      const message = this.client.closed ? 'Room berakhir.' : 'Temanmu sudah datang.'
      if (notice.dataset.message !== message || !notice.querySelector('button')) {
        notice.dataset.message = message
        const back = document.createElement('button')
        back.type = 'button'
        back.className = 'quiet'
        back.textContent = this.client.closed ? 'Buat Room Baru' : 'Kembali ke Lobi'
        back.onclick = () => this.exitPractice()
        notice.replaceChildren(message + ' ', back)
      }
    } else if (this.practiceTouch && this.hint()) {
      notice.hidden = false
      setText(notice, this.hint())
    }
  }

  exitPractice() {
    if (!this.trainingRoom) { this.home(); return }
    this.practice = this.trainingRoom = this.practicePlaying = false
    this.cleanInput()
    find('practice-notice').hidden = true
    this.lastDialog = ''
    this.mode = this.client.session ? 'online' : 'entry'
    if (this.mode === 'entry') this.codeInput.value = ''
    this.changed()
  }

  practiceInput() {
    const keys = this.keyboard.consumeOnline()
    const press = this.practicePress
    this.practicePress = undefined
    const throwDirection = this.practiceThrow ?? keys.throwDirection
    this.practiceThrow = undefined
    const stick = this.touch.direction
    return {
      ...keys, horizontal: this.touch.aiming ? 0 : stick.horizontal || keys.horizontal,
      vertical: this.touch.aiming ? 0 : stick.vertical || keys.vertical, throwDirection,
      interactPressed: press === 'interact' || keys.interactPressed, dropPressed: press === 'drop' || keys.dropPressed,
      dashPressed: press === 'dash' || keys.dashPressed,
      ultimatePressed: press === 'ultimate' || keys.ultimatePressed,
    }
  }

  private async changeLobby(change: Parameters<OnlineClient['configure']>[0]) {
    if (change.kind === 'profile') saveProfile(change.profile, 1)
    const controls = Array.from(this.editor.content.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLButtonElement>(
      'input:enabled, select:enabled, button:enabled',
    ))
    for (const control of controls) control.disabled = true
    await this.client.configure(change)
    for (const control of controls) control.disabled = false
  }

  private sections(title: string, description: string, visible: string) {
    setText(find('mode-title'), title)
    setText(find('mode-description'), description)
    for (const id of ['mode-home', 'online-entry', 'room-lobby']) find(id).hidden = visible !== id
    setText(find('online-notice'), this.client.notice)
  }

  private enter(kind: 'create' | 'join') {
    this.sound.unlock()
    const code = this.codeInput.value.trim().toUpperCase()
    this.codeInput.value = code
    if (kind === 'join' && !ROOM_CODE.test(code)) {
      setText(find('code-error'), 'Masukkan kode room enam karakter yang sah.')
      this.codeInput.focus()
      return
    }
    setText(find('code-error'), '')
    this.joiningByCode = kind === 'join'
    this.lastEntry = () => void this.client.enter(kind, kind === 'join' ? code : '')
    this.lastEntry()
  }

  private viewportAvailability(): Availability {
    if (document.hidden) return 'hidden'
    if (find<HTMLDialogElement>('route-dialog')?.open) return 'hidden'
    if (this.hud.guide.open) return 'guide'
    if (!this.usesTouch) return 'ready'
    if (innerWidth < innerHeight) return 'rotate'
    if (innerWidth < 568 || innerHeight < 280) return 'window'
    return 'ready'
  }

  private availability() {
    if (this.mode !== 'online' && this.mode !== 'entry') return
    const availability = this.viewportAvailability()
    if (availability !== 'ready') this.cleanInput()
    this.client.setAvailability(availability)
  }

  refreshAvailability() { this.availability() }

  interrupt() {
    if (this.mode !== 'online') return
    this.cleanInput()
    // Browser focus loss on a different tab can leave the page visible for a frame.
    this.client.setAvailability('hidden')
  }

  openGuide() {
    this.cleanInput()
    this.hud.guide.showModal()
    this.availability()
  }

  pause() {
    const phase = this.client.snapshot?.phase
    if (phase === 'playing' || phase === 'countdown') {
      this.waitingForPause = true
      this.cleanInput()
      this.client.pause()
    } else if (phase === 'paused' && this.canVote()) this.vote()
  }

  private canVote() {
    const seats = this.client.snapshot?.seats
    return this.client.connected && !this.client.busy && !this.client.closed && !this.leaving && !this.client.snapshot?.gameProposal
      && !this.client.snapshot?.abandonVotes[1] && !this.client.snapshot?.abandonVotes[2]
      && this.viewportAvailability() === 'ready'
      && Boolean(seats?.[1]?.connected && seats[2]?.connected && seats[this.seat]?.available === 'ready')
  }

  private vote() {
    if (!this.canVote()) return
    this.sound.unlock()
    this.client.vote(!this.client.snapshot?.seats[this.seat]?.vote)
  }

  private changed() {
    if (this.releasing) return
    const snap = this.client.snapshot
    if (this.client.session && snap?.gameId && snap.gameId !== DAPUR) {
      this.cleanInput(false)
      this.entry.changeGame?.(snap.gameId)
      return
    }
    if (this.trainingRoom && snap?.gameProposal?.stage === 'load') {
      this.exitPractice()
      return
    }
    if (snap) this.switcher.update(snap)
    if (this.mode === 'local' || this.mode === 'home') {
      if (this.practice) this.trainingNotice()
      return
    }
    if (this.client.session) this.seat = this.client.session.player
    if (this.client.session && snap) this.mode = 'online'
    if (this.client.closed && snap?.phase !== 'results') this.mode = 'entry'
    this.hud.setOnline(this.seat)
    this.availability()
    const inArena = this.mode === 'online' && snap && snap.phase !== 'lobby'
    if (inArena && this.editor.dialog.open) this.editor.dialog.close()
    this.panel.hidden = Boolean(inArena)
    this.layout.hidden = !inArena
    this.app.classList.toggle('online-match', Boolean(inArena))
    const touch = this.usesTouch
    this.app.classList.toggle('touch-layout', Boolean(inArena && touch))
    this.app.classList.toggle('touch-compact', Boolean(inArena && touch && innerWidth >= innerHeight && innerHeight <= 520))
    find('touch-controls').hidden = !inArena || !touch
    find('touch-priority').hidden = !inArena || !touch
    if (!inArena) {
      this.hud.pause.disabled = true
      if (this.mode === 'online' && snap) this.showLobby(snap)
      else this.showJoin()
      return
    }

    if (snap !== this.prior) {
      const prior = this.prior
      const samePhase = prior?.phaseEpoch === snap.phaseEpoch && prior.id === snap.id
      if (!samePhase) {
        this.waitingForPause = false
        this.cleanInput(false)
        this.presentation.reset()
        this.feedback('', 0)
        if (snap.phase === 'playing') this.sound.play('start')
      }
      this.remoteFrom = samePhase ? this.view?.chefs[opposite(this.seat)].position : undefined
      this.view = {
        ...snap.match,
        expansion: snap.match.expansion ? { ...snap.match.expansion,
          effects: { ...snap.match.expansion.effects,
            [this.seat]: { ...snap.match.expansion.effects[this.seat], drift: { ...snap.match.expansion.effects[this.seat].drift },
              dash: snap.match.expansion.effects[this.seat].dash ? { ...snap.match.expansion.effects[this.seat].dash! } : null } },
        } : undefined,
        chefs: {
          1: { ...snap.match.chefs[1], position: { ...snap.match.chefs[1].position } },
          2: { ...snap.match.chefs[2], position: { ...snap.match.chefs[2].position } },
        },
      }
      this.offset = 0
      this.receivedAt = performance.now()
      this.prior = snap
    }
    if (!this.client.connected) this.cleanInput(false)
    if (this.waitingForPause && this.client.notice.includes('belum dikonfirmasi')) this.waitingForPause = false
    this.renderDialog(snap)
    this.renderArena(snap)
  }

  private showJoin() {
    this.hud.guidebook.setSettings()
    this.sections(this.codeInput.value ? 'Gabung ke dapur' : 'Main Online',
      'Buat room untuk dua koki atau masukkan kode undangan.', 'online-entry')
    find<HTMLButtonElement>('create-room').disabled = this.releasing || this.client.busy || Boolean(this.client.session)
    find<HTMLButtonElement>('join-submit').disabled = this.releasing || this.client.busy || Boolean(this.client.session)
    find<HTMLButtonElement>('entry-local').disabled = this.releasing || this.client.busy
    find('retry-entry').hidden = !this.client.notice || this.client.busy
    if (this.client.closed) setText(find('code-error'), '')
    else if (this.joiningByCode && !this.client.busy && this.client.notice.startsWith('Room')) {
      setText(find('code-error'), this.client.notice)
      setText(find('online-notice'), '')
    }
  }

  private showLobby(snap: RoomSnapshot) {
    this.hud.guidebook.setSettings(snap.settings)
    this.sections('Lobi kapal', this.hint() || MODES[snap.settings.mode].name + ' · ' + MAPS[snap.settings.map].name
      + (snap.settings.bestOf === 3 ? ' · Best of 3' : '') + ' · Siap untuk mulai.', 'room-lobby')
    setText(find('room-code'), snap.code)
    const url = new URL(location.href)
    url.searchParams.delete('game')
    url.searchParams.set('room', snap.code)
    const link = find<HTMLInputElement>('room-link')
    if (link.value !== url.href) {
      find('room-qr').hidden = true
      find('show-room-qr').setAttribute('aria-expanded', 'false')
      link.value = url.href
    }
    const control = find('room-control-mode').querySelector('select')
    if (control) control.value = this.controlMode.value
    find('resume-lobby').hidden = this.client.connected || this.client.busy
    for (const id of PLAYERS) {
      const seat = snap.seats[id]
      const name = snap.profiles[id].name
      setText(find('room-you-' + id), (name ? '· ' + name + ' ' : '') + (id === this.seat ? '· Kamu' : ''))
      setText(find('room-seat-' + id), !seat ? 'Menunggu pemain' : !seat.connected ? 'Menyambung kembali…'
        : seat.available === 'practice' ? 'Sedang latihan' : seat.vote ? 'Siap' : seat.available === 'rotate' ? 'Putar HP' : 'Belum siap')
    }
    find('room-practice').hidden = Boolean(snap.seats[opposite(this.seat)])
    find('room-switch').hidden = !this.switcher.available(snap.gameId)
    if (this.editor.dialog.open) this.editor.render(snap, change => this.changeLobby(change), this.seat)
    if (this.profileRoom !== snap.id) {
      this.profileRoom = snap.id
      const profile = storedProfile(1)
      if (profile.name && !snap.profiles[this.seat].name) this.client.configure({ kind: 'profile', profile })
    }
    const ready = find<HTMLButtonElement>('room-ready')
    ready.disabled = !this.canVote()
    setText(ready, snap.seats[this.seat]?.vote ? 'Batal Siap' : 'Siap')
  }

  private hint() {
    const state = this.viewportAvailability()
    if (state === 'rotate') return 'Putar HP agar seluruh dek terlihat.'
    if (state === 'window') return 'Perbesar area permainan agar seluruh dek terlihat.'
    return ''
  }

  private renderDialog(snap: RoomSnapshot) {
    const own = snap.seats[this.seat]
    const other = snap.seats[opposite(this.seat)]
    const abandonPending = snap.abandonVotes[1] || snap.abandonVotes[2]
    const abandon = this.switcher.available(snap.gameId) && own?.connected && other?.connected ? {
      label: snap.abandonVotes[this.seat] ? 'Batal akhiri pertandingan'
        : abandonPending ? 'Setuju akhiri pertandingan' : 'Akhiri pertandingan',
      run: () => void this.client.configure({ kind: 'abandon-match' }),
    } : undefined
    const exp = snap.match.expansion
    const deciderCountdown = exp?.phase === 'decider-countdown' ? Math.ceil((exp.phaseUntil - snap.match.tick) / HZ) : 0
    const signature = [snap.id, snap.phaseEpoch, snap.phase, snap.countdown, deciderCountdown, own?.vote, other?.vote, own?.available,
      other?.available, own?.connected, other?.connected, this.client.connected, this.client.busy,
      this.client.closed, this.client.notice, this.hint(), this.leaving, snap.abandonVotes[1], snap.abandonVotes[2]].join('|')
    if (this.lastDialog === signature) return
    this.lastDialog = signature
    this.hud.pause.disabled = true
    if (!this.client.connected && !this.client.closed) {
      this.hud.showDialog('Menyambung kembali', this.client.notice || 'Mencari koneksi ke room…', 'Ⅱ', [
        { label: 'Coba Lagi', run: () => void this.client.restore() }, { label: 'Keluar', run: () => this.confirmLeave() },
      ])
    } else if (snap.phase === 'results') {
      this.hud.showResults(snap.match, () => this.vote(), () => this.confirmLeave(), {
        player: this.seat, ready: Boolean(own?.vote), waiting: Boolean(other?.vote),
        closed: this.client.closed || !other?.connected, outcome: snap.outcome, profiles: snap.profiles,
        series: snap.series, challenge: challengeText(snap.settings, snap.challenge),
        catalog: () => find('open-catalog').click(),
        changeGame: snap.series.complete && this.client.connected && this.switcher.available(snap.gameId)
          ? () => this.switcher.choose(snap) : undefined,
        abandon: !snap.series.complete ? abandon : undefined, matchLocked: abandonPending,
        card: () => openResultCard(snap.match, snap.profiles, snap.series),
        rules: () => this.client.configure({ kind: 'rules' }),
        next: this.seat === 1 && snap.outcome?.voyage?.stars && CAMPAIGN[(snap.settings.level ?? 0) + 1]
          ? () => void this.client.configure({ kind: 'next-level' }) : undefined,
      })
    } else if (snap.phase === 'playing' && deciderCountdown) {
      this.hud.countdown(deciderCountdown * HZ)
    } else if (snap.phase === 'playing' && !this.waitingForPause) {
      this.hud.play()
    } else if (snap.phase === 'countdown' && !this.waitingForPause) {
      this.hud.countdown(snap.countdown)
    } else if (this.waitingForPause) {
      this.hud.showDialog('Menunggu jeda…', 'Server sedang menyimpan posisi kedua koki.', 'Ⅱ')
    } else {
      const waiting = !other?.connected
      const reasons = { manual: 'menjeda pertandingan', guide: 'membuka panduan', rotate: 'memutar layar', window: 'menyesuaikan layar',
        hidden: 'beralih dari game', disconnect: 'terputus', practice: 'masuk latihan' }
      const cause = snap.pause ? 'Koki ' + snap.pause.by + ' ' + reasons[snap.pause.reason] + '.' : ''
      const description = this.hint() || (waiting ? 'Menunggu Koki ' + opposite(this.seat) + ' kembali.'
        : own?.vote ? 'Menunggu persetujuan lawan.' : this.client.notice || cause || 'Kedua koki harus setuju untuk lanjut.')
      const actions = this.canVote() ? [{ label: own?.vote ? 'Batal' : 'Lanjut', run: () => this.vote() }] : []
      actions.push({ label: 'Panduan', run: () => this.openGuide() },
        { label: 'Suara', run: () => this.hud.sound.click() }, { label: 'Katalog', run: () => find('open-catalog').click() },
        { label: 'Keluar', run: () => this.confirmLeave() })
      if (abandon) actions.push(abandon)
      if (exp?.deciding) actions.push({ label: snap.endVotes[this.seat] ? 'Batal akhiri seri' : 'Akhiri sebagai Seri',
        run: () => this.client.configure({ kind: 'end-series' }) })
      this.hud.showDialog(waiting ? 'Koneksi terputus' : 'Dijeda', description, 'Ⅱ', actions)
    }
  }

  private renderArena(snap: RoomSnapshot) {
    const state = this.view ?? snap.match
    const peer = snap.seats[opposite(this.seat)]
    const remaining = peer?.until == null ? null : Math.max(0, Math.ceil((peer.until - snap.serverTime
      - (performance.now() - this.receivedAt)) / 1000))
    const status = remaining === null ? this.client.notice || (snap.phase === 'playing' ? 'Antar pesanan ke loket saji' : 'Room ' + snap.code)
      : 'Menunggu Koki ' + opposite(this.seat) + ' kembali · ' + remaining + ' dtk'
    const challenge = challengeProgress(snap.match, snap.challenge)
    this.hud.render(snap.match, challenge || status, false, snap.profiles, snap.series, this.seat)
    this.presentation.setProfiles(snap.profiles)
    setText(find('touch-priority'), remaining === null ? challenge || ('Prioritas P' + state.priority) : 'Koneksi · ' + remaining + ' dtk')
    this.presentation.render(state, this.isPlaying(), this.seat, this.usesTouch, { [this.seat]: this.aimDirection })
    const tie = find<HTMLButtonElement>('end-series')
    const finishLevel = campaignActive(state) && !campaignBoss(state) && campaignStars(state) > 0
    tie.hidden = (!state.expansion?.deciding && !finishLevel) || snap.phase !== 'playing'
    setText(tie, snap.endVotes[this.seat] ? 'Menunggu pasangan setuju' : finishLevel ? 'Selesaikan Level' : 'Akhiri sebagai Seri')
    tie.onclick = () => this.client.configure({ kind: finishLevel ? 'end-voyage' : 'end-series' })
    const chef = state.chefs[this.seat]
    const target = chooseTarget(state, this.seat)
    this.touch.label(chef.chopping ? 'Memotong…' : target?.label ?? 'Aksi', hasDropAction(state, this.seat), Boolean(chef.chopping))
    this.touch.throwing(isVoyage(state))
    this.touch.dashLabel(Boolean(dashEnabled(state)), (state.expansion?.effects[this.seat].dashReady ?? 0) - state.tick)
    this.touch.ultimateLabel(state, this.seat)
    setText(find('touch-held'), chef.held ? ITEMS[chef.held].name : 'Tangan kosong')
    const stove = state.stove
    setText(find('touch-stove'), stove.kind === 'occupied'
      ? 'P' + stove.owner + (state.tick >= stove.readyAt ? ' · Angkat ' + Math.ceil((stove.burnAt - state.tick) / HZ) + ' dtk' : ' · Memasak')
      : 'Kompor kosong')
  }

  update(delta: number, choosingEmote = false) {
    const snap = this.client.snapshot
    if (this.mode !== 'online' || !snap || snap.phase === 'lobby') return
    const playing = this.isPlaying() && !choosingEmote
    if (choosingEmote) this.keyboard.consumeOnline()
    if (playing && this.view) {
      const keys = this.keyboard.consumeOnline()
      const direction = { horizontal: keys.horizontal, vertical: keys.vertical }
      if (!sameDirection(direction, this.keyboardDirection)) {
        this.keyboardDirection = direction
        this.inputSource = 'keyboard'
      }
      this.sendMovement()
      if (keys.interactPressed) this.action('interact')
      else if (keys.dropPressed) this.action('drop')
      else if (keys.throwDirection) this.action('throw', undefined, keys.throwDirection)
      else if (keys.ultimatePressed) this.action('ultimate')
      else if (keys.dashPressed) this.action('dash')
      const steps = Math.min(6, Math.floor((performance.now() - this.receivedAt) / STEP_MS))
      for (; this.offset < steps && this.view.expansion; this.offset += 1) {
        if (this.view.party?.game === 'chop' || this.view.party?.tieBreak || this.view.voyage?.campaign?.transition) break
        this.view.tick = snap.match.tick + this.offset
        moveExpandedChef(this.view, this.seat, { ...this.direction, interactPressed: false, dropPressed: false }, true)
      }
      this.view.tick = snap.match.tick
      const remote = opposite(this.seat)
      if (this.remoteFrom) {
        const t = Math.min(1, (performance.now() - this.receivedAt) / 50)
        const destination = snap.match.chefs[remote].position
        this.view.chefs[remote].position = {
          x: this.remoteFrom.x + (destination.x - this.remoteFrom.x) * t,
          y: this.remoteFrom.y + (destination.y - this.remoteFrom.y) * t,
        }
      }
    }
    const time = performance.now()
    if ([...this.pending.values()].some(start => time - start > 500)) {
      if (this.feedbackUntil <= time) this.feedback('Menunggu aksi…', 400)
      for (const [id, start] of this.pending) if (time - start > 5000) this.pending.delete(id)
    }
    if (this.feedbackUntil && this.feedbackUntil <= time) this.feedback('', 0)
    if (delta > 0 && (playing || time - this.lastIdleRender >= 500)) {
      this.lastIdleRender = time
      this.renderArena(snap)
    }
  }

  private touchChanged() {
    const direction = this.touch.aiming ? ZERO : this.touch.direction
    if (sameDirection(this.touchDirection, direction)) return
    this.touchDirection = direction
    this.inputSource = 'touch'
    this.sendMovement()
  }

  private sendMovement() {
    const direction = this.inputSource === 'keyboard' ? this.keyboardDirection : this.touchDirection
    if (!sameDirection(direction, this.direction) || ((direction.horizontal || direction.vertical) && performance.now() - this.lastSent >= 100)) {
      this.client.move(direction)
      this.direction = direction
      this.lastSent = performance.now()
    }
  }

  private action(kind: Action['kind'], emote?: number, direction?: Direction) {
    if (!this.isPlaying() || !this.view) return
    const target = kind === 'interact' ? actionHint(chooseTarget(this.view, this.seat)) : undefined
    const id = this.client.action(kind, target, emote, direction)
    if (id) this.pending.set(id, performance.now())
  }

  private cleanInput(send = true) {
    if (send && (this.direction.horizontal || this.direction.vertical)) this.client.stop()
    this.keyboard.clear()
    this.touch.clear()
    this.practicePress = undefined
    this.practiceThrow = undefined
    this.direction = this.keyboardDirection = this.touchDirection = ZERO
    this.pending.clear()
  }

  private isPlaying() {
    return this.mode === 'online' && this.client.connected && !this.client.busy && !this.leaving
      && !this.waitingForPause && !this.leaveDialog.open && this.viewportAvailability() === 'ready'
      && this.client.snapshot?.phase === 'playing' && this.client.snapshot.match.expansion?.phase !== 'decider-countdown'
  }

  private feedback(message: string, duration = 1800) {
    this.feedbackUntil = duration ? performance.now() + duration : 0
    setText(find('touch-feedback'), message)
  }

  private async share(native: boolean) {
    const link = find<HTMLInputElement>('room-link')
    try {
      if (native && navigator.share) await navigator.share({ title: 'Dapur Kapal Oleng', url: link.value })
      else {
        await navigator.clipboard.writeText(link.value)
        setText(find('online-notice'), 'Link disalin.')
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      link.focus()
      link.select()
      setText(find('online-notice'), 'Salin link undangan dari kolom di atas.')
    }
  }

  private async qr() {
    const figure = find('room-qr')
    const button = find<HTMLButtonElement>('show-room-qr')
    if (!figure.hidden) {
      figure.hidden = true
      button.setAttribute('aria-expanded', 'false')
      return
    }
    button.disabled = true
    const link = find<HTMLInputElement>('room-link').value
    try {
      const { default: qr } = await import('qrcode')
      await qr.toCanvas(find<HTMLCanvasElement>('room-qr-image'), link, { width: 152, margin: 2 })
      if (this.client.snapshot?.phase === 'lobby' && find<HTMLInputElement>('room-link').value === link) {
        figure.hidden = false
        button.setAttribute('aria-expanded', 'true')
      }
    } catch {
      setText(find('online-notice'), 'Kode QR belum tersedia. Gunakan Salin Link.')
    } finally {
      button.disabled = false
    }
  }

  private touchSettings(save: boolean) {
    const handed = find<HTMLInputElement>('left-handed')
    const size = find<HTMLSelectElement>('stick-size')
    const key = 'dapur-kapal-oleng-controls'
    try {
      if (save) localStorage.setItem(key, JSON.stringify({ right: handed.checked, size: size.value }))
      else {
        const saved = JSON.parse(localStorage.getItem(key) ?? '{}')
        handed.checked = saved?.right === true
        if (['96', '108', '120'].includes(saved?.size)) size.value = saved.size
      }
    } catch { /* settings can stay in memory */ }
    this.app.classList.toggle('left-handed', handed.checked)
    this.app.style.setProperty('--stick-size', size.value + 'px')
  }

  private confirmLeave() {
    this.leaveDialog.returnValue = 'cancel'
    if (!this.leaveDialog.open) this.leaveDialog.showModal()
  }

  get exitNotice() {
    if (this.client.session) return this.seat === 1
      ? 'Room akan ditutup. Temanmu akan melihat pemberitahuan.'
      : 'Kamu akan meninggalkan kursimu. Jika ronde sudah dimulai, sesi berakhir.'
    if (this.client.busy) return 'Percobaan masuk room akan dibatalkan.'
    return undefined
  }

  async exitToCatalog() {
    this.releasing = false
    if (this.client.session || this.client.busy) await this.leave(false)
    this.client.dispose()
  }

  private async leave(toHome: boolean) {
    if (this.leaving) return
    this.leaving = true
    this.cleanInput()
    await this.client.leave()
    this.leaving = false
    this.prior = undefined
    this.view = undefined
    this.lastDialog = ''
    const url = new URL(location.href)
    url.searchParams.delete('room')
    history.replaceState(null, '', url)
    if (toHome) this.home()
  }
}
