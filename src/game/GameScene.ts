import Phaser from 'phaser'
import { createMatch, stepMatch } from '../sim/match'
import type { PlayerId } from '../sim/model'
import { COUNTDOWN_TICKS, HZ, STEP_MS } from '../sim/rules'
import { Hud } from './hud'
import { Keyboard } from './keyboard'
import { Presentation } from './presentation'
import { SoundEffects } from './sound'
import { OnlineGame } from '../online/game'
import { CHAOS, DEFAULT_SETTINGS, MAPS, POWERS, SOCIAL_CHALLENGES, TEAM_CHALLENGES, type Chaos, type MapId, type Power } from '../sim/catalog'
import { startCaptain, startChaos } from '../sim/expansion'
import { applyPower, resetMotion } from '../sim/hazards'
import { newSeries, recordRound, settingsForRound } from '../sim/series'
import { LobbyEditor, button, challengeProgress, challengeText, element, field, saveProfile, select, storedProfile, type Change, type Setup } from './lobby'
import { EmoteControls } from './emotes'
import { openResultCard } from './result-card'
import { chooseTarget } from '../sim/interaction'
import type { Controls, Dish } from '../sim/model'
import { MENU } from '../sim/rules'
import { LocalTouch } from './local-touch'
import { CAMPAIGN, campaignActive, campaignBoss, campaignStars } from '../sim/voyage-campaign'
import type { GameEntry } from '../platform/games'
import { saveSound, soundEnabled } from '../platform/preferences'

type Screen = 'ready' | 'countdown' | 'playing' | 'paused' | 'confirm' | 'results'

export class GameScene extends Phaser.Scene {
  private screen: Screen = 'ready'
  private previous: 'countdown' | 'playing' = 'playing'
  private state = createMatch(1)
  private ready = { 1: false, 2: false }
  private countdown = COUNTDOWN_TICKS
  private displayedCountdown = 0
  private accumulator = 0
  private lastFrame = 0
  private keyboard!: Keyboard
  private hud!: Hud
  private presentation!: Presentation
  private online!: OnlineGame
  private readonly effects = new SoundEffects()
  private readonly editor = new LobbyEditor()
  private readonly setup: Setup = { settings: { ...DEFAULT_SETTINGS }, profiles: { 1: storedProfile(1), 2: storedProfile(2) }, challenge: null }
  private series = newSeries()
  private practiceMap?: MapId
  private practiceArcade = true
  private voyagePractice = false
  private practiceDish: Dish = 'pickle'
  private endVotes = { 1: false, 2: false }
  private nextVotes: Record<PlayerId, boolean> | null = null
  private emotes!: EmoteControls
  private localTouch!: LocalTouch
  private layoutIssue = ''
  private continueVotes = { 1: false, 2: false }
  private pendingEmotes: Partial<Record<PlayerId, number>> = {}
  private deciderDialog = -1

  constructor(private readonly entry: GameEntry, private readonly openCatalog: () => void) {
    super('game')
  }

  create() {
    const events = new AbortController()
    const { signal } = events
    this.keyboard = new Keyboard(code => this.press(code), () => this.hud.guide.open || this.editor.dialog.open
      || element<HTMLDialogElement>('result-card').open || Boolean(document.querySelector('dialog[open]'))
      || Boolean(this.online?.keyboardSuspended),
    () => this.online?.mode === 'online' ? this.online.voyageActive : Boolean(this.state.voyage))
    this.hud = new Hud({
      ready: player => this.toggleReady(player),
      togglePause: () => this.togglePause(),
      openGuide: () => this.openGuide(),
      toggleSound: () => {
        this.effects.enabled = !this.effects.enabled
        saveSound(this.effects.enabled)
        this.effects.unlock()
        this.hud.setSound(this.effects.enabled)
      },
    }, signal)
    this.effects.enabled = soundEnabled()
    this.hud.setSound(this.effects.enabled)
    this.presentation = new Presentation(this)
    this.localTouch = new LocalTouch(signal, player => this.toggleReady(player), (player, button) => this.emotes.toggle(player, button))
    this.goHome()
    this.online = new OnlineGame(this.hud, this.keyboard, this.presentation, this.effects, this.editor, practice => {
      this.practiceMap = practice
      this.series = newSeries(this.series.bestTeam)
      if (practice) this.beginRound(1)
      else this.goHome()
    }, signal, this.entry)
    this.emotes = new EmoteControls(signal, () => !document.querySelector('dialog[open]') && (this.online.onlineEmotesActive
      || (this.online.mode === 'local' && this.screen === 'playing' && !this.online.localTouchIssue
        && this.state.expansion?.phase !== 'decider-countdown')), () => {
      if (this.online.mode === 'online') this.online.suspendMovement()
    }, (player, index) => {
      if (this.online.mode === 'online') {
        this.online.emote(index ?? this.online.preferredEmote)
      } else {
        const chef = this.practiceMap ? 1 : player
        this.pendingEmotes[chef] = index ?? this.setup.profiles[chef].emote
      }
    })
    document.getElementById('back-mode')!.addEventListener('click', () => this.online.home(), { signal })
    element('open-catalog').addEventListener('click', this.openCatalog, { signal })
    element('local-rules').addEventListener('click', () => this.editor.open(this.setup, this.changeLocal), { signal })
    element<HTMLInputElement>('hide-emotes').addEventListener('change', event => {
      this.presentation.hideOpponentEmotes = (event.currentTarget as HTMLInputElement).checked
    }, { signal })
    window.addEventListener('blur', this.onBlur, { signal })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.onBlur()
    }, { signal })
    const cleanup = () => {
      if (signal.aborted) return
      events.abort()
      this.hud.guide.close()
      this.editor.dialog.close()
      this.keyboard.dispose()
      this.effects.dispose()
      this.events.off(Phaser.Scenes.Events.SHUTDOWN, cleanup)
      this.events.off(Phaser.Scenes.Events.DESTROY, cleanup)
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup)
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanup)
  }

  exitNotice() {
    return this.online?.exitNotice ?? (this.online?.mode === 'local' && this.screen !== 'ready' && this.screen !== 'results'
      ? 'Ronde saat ini akan berakhir. Hasil yang sudah tersimpan tetap bisa dibuka.' : undefined)
  }

  pauseForExit() {
    if (this.online?.mode === 'local' && this.isRunning()) this.pause(false)
    else this.online?.interrupt()
  }

  cancelExit() {
    this.online?.refreshAvailability()
  }

  async leaveRoom() {
    await this.online?.exitToCatalog()
  }

  update() {
    const now = performance.now()
    const delta = this.lastFrame ? now - this.lastFrame : 0
    this.lastFrame = now
    if (this.online.mode !== 'local') {
      if (!this.localTouch.root.hidden) this.localTouch.hide()
      if (this.layoutIssue) {
        this.layoutIssue = ''
        element('local-turn').hidden = true
      }
      if (!this.online.onlineEmotesActive && this.emotes.openPlayer) this.emotes.close()
      this.online.update(delta, this.emotes.openPlayer !== null)
      return
    }
    const issue = this.online.localTouchIssue
    if (issue !== this.layoutIssue) {
      this.layoutIssue = issue
      if (issue && this.isRunning()) this.pause(true)
      this.render()
    }
    if (this.screen === 'ready') {
      this.hud.previewKeys(key => this.keyboard.isDown(key))
      return
    }
    if (!this.isRunning()) return
    if (this.practiceMap && this.online.practiceTouch && this.online.practiceNeedsLayout) {
      this.online.renderPractice(this.state, false)
      return
    }
    if (document.hidden || (!this.practiceMap && delta > 250)) {
      this.onBlur()
      return
    }

    this.accumulator += this.practiceMap ? Math.min(delta, STEP_MS * 8) : delta
    let steps = 0
    while (this.accumulator + 0.00001 >= STEP_MS && steps < 8 && this.isRunning()) {
      this.accumulator = Math.max(0, this.accumulator - STEP_MS)
      steps += 1
      this.step()
    }
    if (steps > 0) this.render()
  }

  private isRunning() {
    return this.screen === 'countdown' || this.screen === 'playing'
  }

  private step() {
    if (this.screen === 'countdown') {
      this.countdown -= 1
      if (this.countdown === 0) {
        this.screen = 'playing'
        this.keyboard.clear()
        this.hud.play()
        this.effects.play('start')
      } else {
        this.showCountdown()
      }
      return
    }
    const neutral: Controls = { horizontal: 0, vertical: 0, interactPressed: false, dropPressed: false }
    const input = this.practiceMap ? { 1: this.online.practiceInput(), 2: neutral } : this.localTouch.consume(this.keyboard.consume())
    for (const player of [1, 2] as const) {
      if (this.emotes.openPlayer === player || (this.practiceMap && this.emotes.openPlayer)) input[player] = { ...neutral }
      input[player].emote = this.pendingEmotes[player]
    }
    this.pendingEmotes = {}
    const previous = this.state.expansion?.phase
    const events = stepMatch(this.state, input)
    if (previous !== this.state.expansion?.phase) {
      this.keyboard.clear()
      this.emotes.close()
      if (this.state.expansion?.phase === 'decider') this.hud.play()
    }
    this.presentation.receive(events, this.state.tick)
    for (const event of events) {
      this.effects.play(event.kind)
      if (event.kind === 'finished') this.showResults()
    }
  }

  private press(code: string) {
    if (this.online.mode !== 'local') {
      if (this.online.mode === 'online' && code === 'Escape') {
        this.online.pause()
        return true
      }
      return false
    }
    if (code === 'Escape') {
      this.togglePause()
      return true
    }
    if (this.screen === 'ready' && (code === 'KeyE' || code === 'KeyK')) {
      this.toggleReady(code === 'KeyE' ? 1 : 2)
      return true
    }
    if (this.screen === 'results' && this.nextVotes && (code === 'KeyE' || code === 'KeyK')) {
      this.confirmNext(code === 'KeyE' ? 1 : 2)
      return true
    }
    if (this.screen === 'paused' || this.screen === 'results' || this.screen === 'confirm') {
      return this.hud.navigate(code)
    }
    return false
  }

  private toggleReady(player: PlayerId) {
    if (this.screen !== 'ready' || this.online.localTouchIssue) return
    this.effects.unlock()
    this.ready[player] = !this.ready[player]
    if (this.ready[1] && this.ready[2]) {
      if (this.setup.challenge && !(this.setup.challenge.votes[1] && this.setup.challenge.votes[2])) this.setup.challenge = null
      this.beginRound(1)
    } else {
      this.hud.showReady(this.ready, this.online.usesTouch)
      this.render()
    }
  }

  private beginRound(round: number) {
    this.effects.unlock()
    this.state = createMatch(round, this.practiceMap
      ? { ...DEFAULT_SETTINGS, mode: 'practice', map: this.practiceMap, arcade: this.practiceArcade || this.voyagePractice,
        voyagePractice: this.voyagePractice } : settingsForRound(this.series, this.setup.settings), undefined, this.setup.profiles)
    if (this.state.expansion) this.state.expansion.practiceDish = this.practiceDish
    this.endVotes = { 1: false, 2: false }
    this.nextVotes = null
    this.deciderDialog = -1
    this.presentation.reset()
    this.screen = 'countdown'
    document.getElementById('back-mode')!.hidden = true
    element('local-rules').hidden = true
    this.countdown = COUNTDOWN_TICKS
    this.displayedCountdown = 0
    this.resetClock()
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    this.showCountdown()
    this.render()
  }

  private showCountdown() {
    const seconds = Math.ceil(this.countdown / HZ)
    if (seconds === this.displayedCountdown) return
    this.displayedCountdown = seconds
    this.hud.countdown(this.countdown)
  }

  private togglePause() {
    if (this.online.mode === 'online') {
      this.online.pause()
      return
    }
    if (this.online.mode !== 'local') return
    if (this.screen === 'confirm') this.showPause()
    else if (this.screen === 'paused') this.resume()
    else if (this.screen === 'playing' || this.screen === 'countdown') this.pause(false)
  }

  private openGuide() {
    if (this.hud.guide.open) return
    if (this.online.mode !== 'local') {
      this.online.openGuide()
      return
    }
    if (this.isRunning()) this.pause(false)
    this.keyboard.clear()
    this.hud.guide.showModal()
  }

  private readonly onBlur = () => {
    this.keyboard.clear(false)
    if (this.online.mode !== 'local') {
      this.online.interrupt()
      return
    }
    if (this.screen === 'playing' || this.screen === 'countdown') this.pause(true)
  }

  private pause(automatic: boolean) {
    if (this.screen !== 'playing' && this.screen !== 'countdown') return
    this.previous = this.screen
    this.showPause(automatic)
  }

  private showPause(automatic = false) {
    this.screen = 'paused'
    this.continueVotes = { 1: false, 2: false }
    this.resetClock()
    this.hud.pause.disabled = false
    this.pauseMenu(automatic)
  }

  private pauseMenu(automatic = false) {
    const options = [
      { label: 'Lanjut', run: () => this.resume() },
      { label: 'Panduan', run: () => this.openGuide() },
    ]
    if (this.online.usesTouch && !this.practiceMap) {
      options.splice(0, 1, ...([1, 2] as const).map(player => ({
        label: 'P' + player + (this.continueVotes[player] ? ' siap ✓' : ' Lanjut'),
        run: () => {
          this.continueVotes[player] = !this.continueVotes[player]
          if (this.continueVotes[1] && this.continueVotes[2]) this.resume()
          else this.pauseMenu()
        },
      })))
    }
    options.push({ label: 'Pengaturan Kontrol', run: () => this.openLocalControls() })
    if (this.practiceMap) options.push({ label: 'Alat Latihan', run: () => this.trainingTools() },
      { label: 'Ulangi', run: () => this.beginRound(1) },
      { label: this.online.trainingInRoom ? 'Kembali ke Lobi' : 'Beranda', run: () => this.online.exitPractice() })
    else options.push({ label: 'Kembali ke awal', run: () => this.confirmExit() })
    options.push({ label: 'Katalog', run: this.openCatalog })
    this.hud.showDialog('Dijeda', automatic ? 'Fokus terputus. Tekan Lanjut saat siap.' : 'Tekan Esc atau pilih Lanjut.', 'Ⅱ', options)
    this.render()
  }

  private confirmExit() {
    this.screen = 'confirm'
    this.hud.showDialog('Akhiri ronde?', 'Skor ronde ini akan direset.', '', [
      { label: 'Tetap di ronde', run: () => this.showPause() },
      { label: 'Akhiri ronde', run: () => this.online.home() },
    ])
    this.render()
  }

  private resume() {
    if (this.online.localTouchIssue) return
    if (this.online.usesTouch && !this.practiceMap && !(this.continueVotes[1] && this.continueVotes[2])) return
    this.effects.unlock()
    this.screen = this.previous
    this.resetClock()
    if (this.screen === 'playing') {
      this.hud.play()
    } else {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      this.displayedCountdown = 0
      this.showCountdown()
    }
    this.render()
  }

  private openLocalControls() {
    this.editor.content.replaceChildren(...this.online.controlFields(), ...this.localTouch.sizeFields())
    this.editor.dialog.showModal()
  }

  private goHome() {
    this.screen = 'ready'
    this.state = createMatch(1, this.setup.settings)
    this.ready = { 1: false, 2: false }
    this.nextVotes = null
    document.getElementById('back-mode')!.hidden = false
    element('local-rules').hidden = false
    this.resetClock()
    this.presentation.reset()
    this.hud.showReady(this.ready, this.online?.usesTouch)
    this.render()
  }

  private showResults() {
    this.screen = 'results'
    this.resetClock()
    recordRound(this.series, this.state, this.setup.settings)
    const next = (this.setup.settings.level ?? 0) + 1
    this.hud.showResults(this.state, () => {
      if (this.setup.settings.bestOf === 3 || this.setup.settings.partySeries) {
        this.nextVotes = { 1: false, 2: false }
        this.confirmNext()
      } else this.nextRound()
    }, () => this.online.home(), {
      series: this.series, profiles: this.setup.profiles,
      catalog: this.openCatalog,
      card: () => openResultCard(this.state, this.setup.profiles, this.series),
      rules: () => { this.setup.challenge = null; this.series = newSeries(this.series.bestTeam); this.goHome(); this.editor.open(this.setup, this.changeLocal) },
      next: campaignActive(this.state) && campaignStars(this.state) > 0 && CAMPAIGN[next] ? () => {
        this.setup.settings = { ...this.setup.settings, level: next, map: CAMPAIGN[next].map }
        this.series = newSeries(this.series.bestTeam)
        this.goHome()
      } : undefined,
      challenge: challengeText(this.setup.settings, this.setup.challenge),
    })
  }

  private nextRound() {
    if (this.series.complete) {
      this.series = newSeries(this.series.bestTeam)
      this.setup.challenge = null
    }
    this.beginRound(this.state.round + 1)
  }

  private confirmNext(player?: PlayerId) {
    const votes = this.nextVotes
    if (!votes) return
    if (player) votes[player] = !votes[player]
    if (votes[1] && votes[2]) { this.nextRound(); return }
    this.hud.showDialog(this.series.complete ? 'Mulai seri baru' : 'Ronde Berikutnya', 'Keduanya pilih siap. Tekan E dan K atau gunakan tombol.', '', [
      { label: votes[1] ? 'P1 siap ✓' : 'P1 siap', run: () => this.confirmNext(1) },
      { label: votes[2] ? 'P2 siap ✓' : 'P2 siap', run: () => this.confirmNext(2) },
      { label: 'Kembali ke hasil', run: () => { this.nextVotes = null; this.showResults() } },
    ])
  }

  private resetClock() {
    this.accumulator = 0
    this.lastFrame = performance.now()
    this.keyboard.clear()
    this.localTouch.clear()
    resetMotion(this.state)
    this.pendingEmotes = {}
    this.emotes?.close()
    this.online?.suspendMovement()
  }

  private readonly changeLocal: Change = (change, player = 1) => {
    if (change.kind === 'settings') {
      if (this.setup.settings.mode !== change.settings.mode) this.setup.challenge = null
      this.setup.settings = change.settings
      this.state = createMatch(1, this.setup.settings)
    } else if (change.kind === 'profile') {
      this.setup.profiles[player] = change.profile
      saveProfile(change.profile, player)
      this.ready[player] = false
    } else if (change.kind === 'challenge') {
      const length = this.setup.settings.mode === 'coop' ? TEAM_CHALLENGES.length : SOCIAL_CHALLENGES.length
      const previous = this.setup.challenge?.id
      const id = previous === undefined ? Math.floor(Math.random() * length) : (previous + 1 + Math.floor(Math.random() * (length - 1))) % length
      this.setup.challenge = { id, revision: (this.setup.challenge?.revision ?? 0) + 1, votes: { 1: false, 2: false } }
    } else if (change.kind === 'challenge-vote' && this.setup.challenge?.id === change.challengeId) {
      if (change.value) this.setup.challenge.votes[player] = true
      else this.setup.challenge = null
    }
    if (change.kind !== 'profile') this.ready = { 1: false, 2: false }
    this.hud.showReady(this.ready)
    this.editor.render(this.setup, this.changeLocal)
    this.render()
  }

  private trainingTools() {
    const exp = this.state.expansion
    if (!exp || !this.practiceMap) return
    const map = select(Object.entries(MAPS).map(([id, value]) => [id, value.name]), this.practiceMap, value => {
      this.practiceMap = value as MapId
      this.editor.dialog.close()
      this.beginRound(1)
    })
    const dish = select(Object.entries(MENU).map(([id, value]) => [id, value.name]), this.practiceDish, value => {
      this.practiceDish = exp.practiceDish = value as Dish
    })
    const arcade = document.createElement('input')
    arcade.type = 'checkbox'
    arcade.checked = this.practiceArcade
    arcade.onchange = () => { this.practiceArcade = exp.settings.arcade = arcade.checked }
    const apply = (power: Power) => {
      applyPower(this.state, 1, power)
      this.editor.dialog.close()
      this.resume()
    }
    const voyage = document.createElement('input')
    voyage.type = 'checkbox'
    voyage.checked = this.voyagePractice
    voyage.onchange = () => {
      this.voyagePractice = voyage.checked
      this.editor.dialog.close()
      this.beginRound(1)
    }
    this.editor.content.replaceChildren(field('Ganti Map', map), field('Resep latihan', dish), field('Paket Arcade', arcade),
      field('Latihan Selat Kembar', voyage),
      ...Object.entries(POWERS).map(([key, value]) => button(value.icon + ' ' + value.name, () => apply(key as Power))),
      button('Pesanan kapten', () => { startCaptain(this.state, exp, []); this.editor.dialog.close(); this.resume() }),
      button('Uji es lawan', () => {
        exp.ice = { target: 1, position: { ...this.state.chefs[1].position }, starts: this.state.tick + 45, until: this.state.tick + 285 }
        this.editor.dialog.close(); this.resume()
      }),
      ...Object.entries(CHAOS).map(([key, name]) => button(name, () => {
        startChaos(exp, key as Chaos, this.state.tick + 2 * HZ)
        this.editor.dialog.close(); this.resume()
      })))
    this.editor.dialog.showModal()
  }

  private render() {
    const status = {
      ready: 'Menunggu kedua koki siap', countdown: 'Bersiap memasak', playing: 'Antar pesanan ke loket saji',
      paused: 'Pertandingan dijeda', confirm: 'Konfirmasi keluar', results: 'Ronde selesai',
    }
    const exp = this.state.expansion
    const countdown = exp?.phase === 'decider-countdown' ? Math.ceil((exp.phaseUntil - this.state.tick) / HZ) : 0
    if (countdown && this.screen === 'playing' && countdown !== this.deciderDialog) {
      this.deciderDialog = countdown
      this.hud.countdown(countdown * HZ)
    }
    const chef = this.state.chefs[1]
    let practiceStatus = ''
    if (exp && this.practiceMap) {
      const dish = exp.practiceDish
      const recipe: Partial<Record<Dish, string>> = { pickle: 'timun', grilledFish: 'ikan', shrimpSatay: 'udang' }
      const stove = this.state.stove
      const task = chef.held === dish ? 'Antar ke loket saji'
        : chef.held === 'cucumber' || chef.held === 'shrimp' ? 'Potong bahan di talenan'
          : chef.held === 'fish' || chef.held === 'skeweredShrimp' ? 'Masukkan bahan ke kompor'
            : chef.held ? chooseTarget(this.state, 1)?.label ?? 'Taruh bahan untuk mencoba resep ini'
              : stove.kind === 'occupied' ? stove.readyAt <= this.state.tick ? 'Angkat hasil dari kompor' : 'Tunggu masakan matang'
                : 'Ambil ' + (recipe[dish] ?? 'bahan') + ' dari rak'
      practiceStatus = this.voyagePractice ? 'Latihan Selat Kembar · Coba timing, susun burger atau lempar bahan' : MENU[dish].name + ' · ' + task
    }
    const challenge = challengeProgress(this.state, this.setup.challenge)
    this.hud.render(this.state, practiceStatus || challenge || status[this.screen], this.screen === 'ready', this.setup.profiles, this.series)
    this.presentation.setProfiles(this.setup.profiles)
    const twoSticks = this.online?.mode === 'local' && !this.practiceMap && this.online.usesTouch
    const issue = this.online?.mode === 'local' ? this.online.localTouchIssue : ''
    document.querySelector('.app')!.classList.toggle('local-touch-layout', Boolean(twoSticks && !issue))
    const turn = element('local-turn')
    turn.hidden = !issue
    turn.textContent = issue
    this.localTouch.render(this.state, Boolean(twoSticks && !issue), this.screen === 'playing' && !countdown,
      this.screen === 'ready' ? this.ready : undefined)
    this.presentation.render(this.state, this.screen === 'playing' && !countdown, this.practiceMap ? 1 : undefined,
      Boolean(this.online?.practiceTouch || twoSticks), this.practiceMap ? { 1: this.online?.aimDirection }
        : { 1: this.localTouch.aimDirection(1) ?? this.keyboard.aimDirection(1),
          2: this.localTouch.aimDirection(2) ?? this.keyboard.aimDirection(2) })
    if (this.practiceMap) this.online?.renderPractice(this.state, this.screen === 'playing')
    const end = element<HTMLButtonElement>('end-series')
    const finishLevel = campaignActive(this.state) && !campaignBoss(this.state) && campaignStars(this.state) > 0
    end.hidden = (!exp?.deciding && !finishLevel) || this.screen !== 'playing'
    if (!end.hidden && exp) {
      end.textContent = finishLevel ? 'Selesaikan Level' : 'Akhiri sebagai Seri'
      end.onclick = () => {
        this.pause(false)
        const options = ([1, 2] as const).map(player => button('P' + player + ' Setuju', () => {
          this.endVotes[player] = true
          options[player - 1].disabled = true
          if (!(this.endVotes[1] && this.endVotes[2])) return
          this.editor.dialog.close()
          exp.winner = null
          exp.phase = 'done'
          this.setup.challenge = null
          this.showResults()
        }))
        this.endVotes = { 1: false, 2: false }
        this.editor.content.replaceChildren(...options)
        this.editor.dialog.showModal()
      }
    }
  }
}
