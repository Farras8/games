import QRCode from 'qrcode'
import { initialName, saveSound, soundEnabled } from '../../platform/preferences'
import { findGame, games, type GameEntry, type GameView } from '../../platform/games'
import { HANGMAN, ROOM_CODE, isDuelGame } from '../../shared/game-catalog'
import { HangmanClient, savedHangmanSession } from './client'
import { Match, capacity, challenges, defaults, emotes, modeChoices, modes, powers, seats, type Play, type Seat, type Settings, type Snapshot } from './engine'
import type { Command } from './protocol'
import { alphabet, categories, categoryIds, eligible, levels, type Level } from './words'
import { showGuide } from './guide'
import { button, drawing, element, group, resultCard } from './ui'
import './style.css'

type Screen = 'menu' | 'online' | 'setup' | 'match'
const clock = (value: number | null) => value === null ? '—' : String(Math.ceil(value / 1000)).padStart(2, '0') + ' dtk'

export function mount(host: HTMLElement, entry: GameEntry, home: () => void): GameView {
  const root = element('main', '', 'hm')
  const header = element('header', '', 'hm-header')
  const stage = element('div', '', 'hm-stage')
  const feedback = element('p', '', 'hm-feedback')
  feedback.setAttribute('role', 'status')
  const announce = element('div', '', 'hm-sr')
  announce.setAttribute('role', 'status')
  let screen: Screen = 'menu'
  let play: Play = 'solo'
  let local: Match | undefined
  let settings = defaults(play)
  let pendingSettings: Settings | undefined
  let localNames = [initialName(1) || 'Pemain 1', initialName(2) || 'Pemain 2', 'Pemain 3', 'Pemain 4']
  let nick = initialName(1)
  let code = entry.code ?? ''
  let message = ''
  let word: string[] | undefined
  let wordEpoch = -1
  let confirmGuess = false
  let dialog: HTMLDialogElement | undefined
  let qrDialog: HTMLDialogElement | undefined
  let loadingProposal = ''
  let dead = false
  let emoteOpen = false
  let switchOpen = false
  let resultSaved: Snapshot['result']
  let audio: AudioContext | undefined
  let preferences = { chalk: 'white', accessory: '', reduced: false }
  try { preferences = { ...preferences, ...JSON.parse(localStorage.getItem('hangman-display') || '{}') } } catch { /* Use defaults. */ }

  const client = new HangmanClient(() => {
    if (client.session) {
      screen = 'match'
      code = client.session.code
      route(code)
    } else if (play === 'online') {
      screen = 'online'
      route()
    }
    const proposal = client.snapshot?.proposal
    if (proposal?.stage === 'load' && proposal.id !== loadingProposal) {
      loadingProposal = proposal.id
      void Promise.resolve(findGame(proposal.destination)?.prepare()).then(Boolean, () => false).then(success => {
        if (client.snapshot?.proposal?.id === proposal.id) void client.send({ kind: 'switch-loaded', proposal: proposal.id, success })
      })
    }
    draw()
  }, event => {
    if ('seat' in event.session) entry.changeGame?.(event.game, undefined, event.session)
    else entry.changeGame?.(event.game, event.session)
  })
  const localSeat = () => local?.view(1, performance.now()).seat ?? 1
  function snapshot() {
    return play === 'online' ? client.snapshot : local?.view(localSeat(), performance.now())
  }
  const name = (view: Snapshot, seat: Seat) => view.players.find(player => player.seat === seat)?.name ?? 'Pemain ' + seat

  function route(room?: string) {
    const url = new URL(location.href)
    url.searchParams.set('game', HANGMAN)
    if (room) url.searchParams.set('room', room)
    else url.searchParams.delete('room')
    history.replaceState(null, '', url)
  }

  function action(command: Command) {
    message = ''
    if (play === 'online') { void client.send(command); return }
    if (!local || command.kind === 'switch' || command.kind === 'switch-loaded' || command.kind === 'switch-reply') return
    const now = performance.now()
    local.tick(now)
    message = local.act(localSeat(), command, now) ?? ''
    local.tick(now)
    draw()
  }

  function chooseScreen(next: Screen, method: Play = play) {
    screen = next
    play = method
    message = ''
    word = undefined
    pendingSettings = undefined
    draw()
    focusStage()
  }

  function focusStage() {
    stage.tabIndex = -1
    stage.focus({ preventScroll: true })
  }

  function startLocal(practice = false) {
    const next = new Match(play, Math.random, practice)
    const config = practice ? { ...defaults('solo'), categories: ['animals'] as Settings['categories'] } : settings
    const error = next.configure(config)
    if (error) { message = error; draw(); return }
    for (const seat of seats.slice(0, config.count)) {
      const bot = play === 'solo' && seat !== 1
      next.add(seat, bot ? '' : localNames[seat - 1], bot)
    }
    local = next
    next.start(performance.now(), practice ? eligible(['animals'], 'Normal').find(word => word.answer === 'GIRAFFE') : undefined)
    chooseScreen('match', play)
  }

  function menu() {
    const panel = element('section', '', 'hm-menu')
    const text = element('div', '', 'hm-intro')
    text.append(element('h1', 'Hangman'), element('p', 'Tebak kata bahasa Inggris sebelum kesempatanmu habis. Siap memilih satu huruf lagi?'))
    panel.append(text, drawing(3, 6))
    const options = element('div', '', 'hm-menu-options')
    const item = (title: string, desc: string, select: () => void) => {
      const option = button('', select)
      option.append(element('strong', title), element('span', desc))
      return option
    }
    options.append(
      item('Solo', 'Classic, duel bot, dan kejar rekor', () => { settings = defaults('solo'); chooseScreen('setup', 'solo') }),
      item('Main Lokal', 'Bergantian di satu perangkat', () => { settings = defaults('local'); chooseScreen('setup', 'local') }),
      item('Main Online', 'Buat room atau masukkan kode', () => chooseScreen('online', 'online')),
      item('Latihan', 'Coba kata GIRAFFE tanpa timer', () => { play = 'solo'; startLocal(true) }),
    )
    panel.append(options)
    return panel
  }

  function onlineMenu() {
    const panel = element('section', '', 'hm-panel hm-connect')
    panel.append(element('h1', 'Main Online'), element('p', 'Ajak teman dengan kode room. Mode tersedia untuk 2–4 pemain.'))
    const form = element('form', '', 'hm-connect-fields')
    const player = field('Nama pemain', nick, 16, value => { nick = value })
    const invite = field('Kode room', code, 6, value => { code = value.trim().toUpperCase() })
    const join = button('Gabung', () => {}, true, client.busy)
    join.type = 'submit'
    form.onsubmit = event => {
      event.preventDefault()
      if (!ROOM_CODE.test(code)) { message = 'Masukkan kode room enam karakter.'; draw(); return }
      const saved = savedHangmanSession()
      void client.enter(code, nick, saved?.code === code ? saved.token : undefined)
    }
    form.append(player, invite, group(join, button('Buat Room', () => void client.enter(undefined, nick), false, client.busy)))
    panel.append(form)
    const saved = savedHangmanSession()
    if (saved) panel.append(button('Lanjutkan room ' + saved.code, () => void client.enter(saved.code, nick, saved.token), false, client.busy))
    panel.append(button('Kembali', () => chooseScreen('menu', 'solo')))
    return panel
  }

  function field(label: string, value: string, max: number, update: (value: string) => void) {
    const wrap = element('label', label)
    const input = element('input')
    input.value = value
    input.maxLength = max
    input.autocomplete = 'off'
    input.setAttribute('aria-label', label)
    input.oninput = () => update(input.value)
    wrap.append(input)
    return wrap
  }

  function select<T extends string>(label: string, value: T, options: readonly T[], labels: (value: T) => string, update: (value: T) => void) {
    const wrap = element('label', label)
    const input = element('select')
    input.setAttribute('aria-label', label)
    for (const item of options) input.add(new Option(labels(item), item, false, item === value))
    input.onchange = () => update(input.value as T)
    wrap.append(input)
    return wrap
  }

  function controls(value: Settings, update: (value: Settings) => void) {
    const box = element('div', '', 'hm-rules')
    const adjust = (part: Partial<Settings>) => update({ ...value, ...part })
    const [min, max] = capacity(value.mode, play)
    const modesSelect = select('Mode', value.mode, modeChoices(play), mode => modes[mode][0], mode => {
      const [minimum, maximum] = capacity(mode, play)
      adjust({ mode, count: Math.max(minimum, Math.min(maximum, value.count)) })
    })
    box.append(modesSelect, element('p', modes[value.mode][1], 'hm-mode-description'))
    const details = element('div', '', 'hm-form-grid')
    details.append(select('Kesulitan', value.level, Object.keys(levels) as Level[], level => level, level => adjust({ level })))
    if (min !== max) details.append(select('Kursi', String(value.count), Array.from({ length: max - min + 1 }, (_, index) => String(min + index)), count => count,
      count => adjust({ count: Number(count) })))
    if (value.mode === 'chaos' || value.mode === 'versus') details.append(select('Maks. ronde', String(value.rounds), ['3', '5', '7'] as const, count => count,
      count => adjust({ rounds: Number(count) as Settings['rounds'] })))
    if (value.mode !== 'secret' && value.mode !== 'coop' && play !== 'local' && value.count > 1) {
      details.append(select('Tingkat bot', value.bot, ['Easy', 'Normal', 'Hard'], bot => bot, bot => adjust({ bot })))
    }
    box.append(details)
    const fieldset = element('fieldset')
    fieldset.append(element('legend', 'Kategori · ' + eligible(value.categories, value.level).length + ' kata'))
    const all = element('label', 'Semua kategori')
    const allInput = element('input')
    allInput.type = 'checkbox'
    allInput.checked = value.categories.length === 8
    allInput.onchange = () => adjust({ categories: allInput.checked ? [...categoryIds] : [] })
    all.prepend(allInput)
    fieldset.append(all)
    const grid = element('div', '', 'hm-categories')
    for (const category of categoryIds) {
      const label = element('label', categories[category])
      const input = element('input')
      input.type = 'checkbox'
      input.checked = value.categories.includes(category)
      input.onchange = () => adjust({ categories: input.checked ? [...value.categories, category] : value.categories.filter(item => item !== category) })
      label.prepend(input)
      grid.append(label)
    }
    fieldset.append(grid)
    box.append(fieldset)
    if (play !== 'solo') box.append(select('Tantangan bersama', value.challenge, challenges, item => item, challenge => adjust({ challenge })))
    return box
  }

  function setup() {
    const panel = element('section', '', 'hm-panel')
    panel.append(element('h1', play === 'solo' ? 'Solo' : 'Main Lokal'), controls(settings, value => { settings = value; draw() }))
    const names = element('div', '', 'hm-form-grid')
    for (const seat of seats.slice(0, play === 'solo' ? 1 : settings.count)) {
      names.append(field('Pemain ' + seat, localNames[seat - 1], 16, value => { localNames[seat - 1] = value }))
    }
    panel.append(names)
    panel.append(group(button('Mulai', () => startLocal(), true, !settings.categories.length), button('Kembali', () => chooseScreen('menu'))))
    return panel
  }

  function shareLink() {
    const url = new URL(location.href)
    url.searchParams.set('game', HANGMAN)
    url.searchParams.set('room', code)
    return url.href
  }
  async function copyInvite() {
    try { await navigator.clipboard.writeText(shareLink()); message = 'Tautan disalin.' }
    catch { openQR() }
    draw()
  }
  function openQR() {
    if (qrDialog?.open) return
    const popup = qrDialog = element('dialog', '', 'arcade-dialog hm-guide')
    const link = element('input')
    link.value = shareLink()
    link.readOnly = true
    link.setAttribute('aria-label', 'Tautan undangan')
    link.onfocus = () => link.select()
    const canvas = element('canvas')
    canvas.setAttribute('aria-label', 'QR undangan Hangman')
    void QRCode.toCanvas(canvas, link.value, { width: 208 }).catch(() => canvas.remove())
    popup.append(element('h2', 'Undang teman'), canvas, link, button('Tutup', () => popup.close(), true))
    popup.onclose = () => popup.remove()
    root.append(popup)
    popup.showModal()
  }

  function lobby(view: Snapshot) {
    const panel = element('section', '', 'hm-panel')
    const isHost = view.host === view.seat
    panel.append(element('h1', 'Room ' + code), group(button('Salin tautan', () => void copyInvite()), button('QR', openQR)))
    if (isHost) {
      const draft = pendingSettings ?? view.settings
      panel.append(controls(draft, value => { pendingSettings = value; draw() }))
      if (pendingSettings) panel.append(group(
        button('Simpan aturan', () => { action({ kind: 'settings', value: draft }); pendingSettings = undefined; draw() }, true, !draft.categories.length),
        button('Batalkan perubahan', () => { pendingSettings = undefined; draw() }),
      ))
    } else {
      panel.append(element('p', modes[view.settings.mode][0] + ' · ' + view.settings.level),
        element('p', view.settings.categories.map(key => categories[key].split(' · ')[1]).join(', ')))
      if (view.settings.challenge !== challenges[0]) panel.append(element('p', view.settings.challenge))
    }
    const list = element('ul', '', 'hm-seats')
    for (const seat of seats.slice(0, view.settings.count)) {
      const player = view.players.find(item => item.seat === seat)
      const row = element('li')
      row.append(element('strong', player?.name ?? 'Kursi ' + seat), element('span', player
        ? player.bot ? 'Bot' : !player.connected ? 'Terputus' : player.ready ? 'Siap' : 'Menunggu'
        : 'Kosong'))
      if (isHost && !['secret', 'coop'].includes(view.settings.mode) && (!player || player.bot)) {
        row.append(button(player ? 'Hapus bot' : 'Tambah bot', () => action({ kind: player ? 'kick-bot' : 'bot', seat })))
      }
      list.append(row)
    }
    const ready = view.players.find(player => player.seat === view.seat)?.ready
    panel.append(list, group(button(ready ? 'Batalkan siap' : 'Siap', () => action({ kind: 'ready' }), !isHost, !client.connected),
      ...(isHost ? [button('Mulai', () => action({ kind: 'start' }), true, !view.canStart || !client.connected || !!pendingSettings)] : [])))
    if (!view.canStart) panel.append(element('p', 'Isi semua kursi dan minta setiap pemain menekan Siap.'))
    panel.append(switchControls(view), button('Keluar room', home))
    return panel
  }

  function switchControls(view: Snapshot) {
    const area = element('div', '', 'hm-switch')
    const proposal = client.snapshot?.proposal
    if (proposal) {
      const title = findGame(proposal.destination)?.title || proposal.destination
      area.append(element('p', proposal.stage === 'load' ? 'Memuat ' + title + '…' : name(view, proposal.by) + ' mengusulkan ' + title))
      const vote = (response: 'accept' | 'decline' | 'cancel') => action({ kind: 'switch-reply', proposal: proposal.id, response })
      if (proposal.by === view.seat) area.append(button('Batalkan', () => vote('cancel')))
      else if (proposal.stage === 'confirm') area.append(group(button('Setuju pindah', () => vote('accept'), true), button('Tetap di sini', () => vote('decline'))))
    } else {
      area.append(button('Ganti game', () => { switchOpen = !switchOpen; draw() }))
      if (switchOpen) {
        const groupSize = view.players.filter(player => !player.bot && !player.withdrawn).length
        area.append(group(...games.filter(game => game.id !== HANGMAN).map(game => button(game.title,
          () => action({ kind: 'switch', destination: game.id }), false, isDuelGame(game.id) && groupSize > 2))))
        if (groupSize > 2) area.append(element('p', 'Dapur Ombak dan Smash Rush mendukung maksimal dua pemain.'))
      }
    }
    return area
  }

  function useLetter(view: Snapshot, letter: string) {
    if (!view.canGuess || play === 'online' && !client.connected) return
    if (word) {
      const index = word.indexOf('_')
      if (index !== -1) { word[index] = letter; draw() }
      return
    }
    if (view.board?.used.includes(letter)) return
    keySound()
    announce.textContent = 'Memeriksa huruf ' + letter
    action({ kind: 'letter', value: letter, epoch: view.epoch })
  }
  function keySound() {
    if (!soundEnabled() || !window.AudioContext) return
    try {
      audio ??= new AudioContext()
      if (audio.state === 'suspended') void audio.resume().catch(() => {})
      const note = audio.createOscillator()
      const gain = audio.createGain()
      const now = audio.currentTime
      note.type = 'sine'
      note.frequency.setValueAtTime(460, now)
      gain.gain.setValueAtTime(0.035, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055)
      note.connect(gain).connect(audio.destination)
      note.start(now)
      note.stop(now + 0.06)
    } catch { /* Sound is optional. */ }
  }

  function undo(view: Snapshot) {
    if (!word || !view.board) return
    for (let i = word.length - 1; i >= 0; i--) if (word[i] !== '_' && view.board.inputPattern[i] === '_') {
      word[i] = '_'
      draw()
      return
    }
  }

  function draft(view: Snapshot) {
    if (!view.board) return
    word = word ? undefined : [...view.board.inputPattern]
    wordEpoch = view.epoch
    confirmGuess = false
    if (play === 'online') action({ kind: 'draft', value: Boolean(word), epoch: view.epoch })
    draw()
  }

  function submitWord(view: Snapshot) {
    if (!word || word.includes('_') || !view.canGuess) return
    if (view.board && view.board.lives <= 2 && !confirmGuess) { confirmGuess = true; draw(); return }
    const answer = word.join('')
    word = undefined
    confirmGuess = false
    action({ kind: 'word', value: answer, epoch: view.epoch })
    draw()
  }

  function keyboard(view: Snapshot) {
    const keys = element('div', '', 'hm-keyboard')
    keys.setAttribute('aria-label', 'Papan huruf')
    for (const letter of 'QWERTYUIOPASDFGHJKLZXCVBNM') {
      const used = !word && view.board?.used.includes(letter)
      const wrong = view.board?.wrong.includes(letter)
      const node = button(letter, () => useLetter(view, letter), false, !view.canGuess || Boolean(used) || play === 'online' && !client.connected)
      node.dataset.key = letter
      node.setAttribute('aria-label', used ? letter + (wrong ? ', salah' : ', benar') : letter)
      if (used) {
        node.classList.add(wrong ? 'hm-key-wrong' : 'hm-key-right')
        node.append(element('small', wrong ? '×' : '✓'))
      }
      keys.append(node)
    }
    return keys
  }

  function liveBoard(view: Snapshot) {
    const panel = element('section', '', 'hm-game')
    const countdown = view.phase === 'countdown'
    const board = view.board
    const opponentLine = element('div', '', 'hm-opponents')
    for (const opponent of view.opponents) {
      const player = view.players.find(p => p.seat === opponent.seat)
      const status = opponent.drafting ? ' · Menyusun jawaban' : opponent.status === 'failed' ? ' · Gagal' : opponent.status === 'solved' ? ' · Selesai' : ''
      opponentLine.append(element('span', name(view, opponent.seat) + ' · ' + opponent.open + '/' + opponent.length +
        ' kotak · ' + opponent.lives + ' ♥' + status + (player?.emote ? ' ' + player.emote : '')))
    }
    const info = element('div', '', 'hm-game-info')
    info.append(element('strong', view.sudden ? 'Ronde penentu' : 'Ronde ' + view.round),
      element('span', board ? categories[board.category] : modes[view.settings.mode][0]),
      element('span', clock(view.remaining), 'hm-clock'))
    panel.append(info)
    if (opponentLine.childElementCount) panel.append(opponentLine)
    if (!board) {
      panel.append(element('p', 'Menunggu pemain yang masih aktif.'))
      return panel
    }
    if (word && (wordEpoch !== view.epoch || !view.canGuess)) word = undefined
    const slate = element('div', '', 'hm-slate')
    const artwork = element('div', '', 'hm-art')
    artwork.append(drawing(board.lives, board.maximum, board.status === 'solved', preferences.accessory))
    const artText = countdown ? 'Mulai dalam ' + clock(view.remaining)
      : view.settings.mode === 'coop' ? 'Giliran ' + name(view, view.turn) : name(view, view.seat)
    artwork.append(element('span', artText, countdown ? 'hm-count-label' : ''))
    const letters = element('div', '', 'hm-word')
    if (board.pattern.length > 10) letters.classList.add('hm-long-word')
    letters.setAttribute('aria-label', (word ?? board.pattern).join(' '))
    for (const letter of word ?? board.pattern) letters.append(element('span', letter === '_' ? '' : letter))
    const life = element('div', 'Kesempatan ' + board.lives + '/' + board.maximum, 'hm-lives')
    const hidden = board.hint ? element('p', board.hint, 'hm-hint') : undefined
    if (hidden) hidden.lang = 'en'
    slate.append(artwork, letters, life)
    if (hidden) slate.append(hidden)
    if (board.status !== 'playing') slate.append(element('p', board.status === 'solved' ? 'Kata terpecahkan.' : 'Kesempatan atau waktu habis.'))
    const myself = view.players.find(player => player.seat === view.seat)
    if (myself?.emote) slate.append(element('span', myself.emote, 'hm-emote-pop'))
    const input = element('div', '', 'hm-input')
    input.append(keyboard(view))
    const blocked = !view.canGuess || play === 'online' && !client.connected
    const commands = word
      ? group(button('Hapus', () => undo(view), false, blocked), button('Batal', () => draft(view)),
        button(confirmGuess ? 'Kirim berisiko' : 'Kirim', () => submitWord(view), true, blocked || word.includes('_')))
      : group(button('Petunjuk', () => action({ kind: 'hint', epoch: view.epoch }), false, blocked || !board.canHint),
        button('Tebak Kata', () => draft(view), true, blocked), button('Reaksi', () => { emoteOpen = !emoteOpen; draw() }))
    input.append(commands)
    if (word) input.append(element('p', confirmGuess ? 'Satu jawaban yang salah bisa mengakhiri giliran ini.' : 'Jawaban salah memakai 2 kesempatan.', 'hm-hint'))
    if (emoteOpen && !word) input.append(group(...emotes.map((emote, index) => button(emote, () => {
      emoteOpen = false
      action({ kind: 'emote', index })
    }))))
    if (view.settings.mode === 'chaos') {
      input.append(group(element('span', 'Energi ' + board.energy + '/5'), ...Object.keys(powers).map(key => {
        const power = key as keyof typeof powers
        return button(key[0].toUpperCase() + key.slice(1) + ' · ' + powers[power], () => action({ kind: 'power', power, epoch: view.epoch }),
          false, blocked || board.energy < powers[power])
      })))
    }
    const split = element('div', '', 'hm-play-layout')
    split.append(slate, input)
    panel.append(split)
    if (view.settings.mode === 'coop' && !view.canGuess && !countdown) panel.append(element('p', 'Menunggu tebakan ' + name(view, view.turn) + '.'))
    return panel
  }

  function special(view: Snapshot) {
    const panel = element('section', '', 'hm-panel hm-special')
    if (view.phase === 'handoff') {
      panel.append(element('h1', 'Serahkan perangkat'), element('p', 'Giliran ' + name(view, view.handoff) + '.'),
        button('Saya siap', () => action({ kind: 'handoff' }), true))
    } else if (view.phase === 'choose') {
      panel.append(element('h1', view.choices.length ? 'Pilih kata rahasia' : 'Menunggu ' + name(view, view.chooser)),
        element('p', clock(view.remaining), 'hm-clock'))
      if (view.choices.length) {
        const options = element('div', '', 'hm-private-choices')
        for (const [index, choice] of view.choices.entries()) options.append(button(choice.answer + ' · ' + categories[choice.category],
          () => action({ kind: 'choose', index, epoch: view.epoch })))
        panel.append(options)
      }
    } else {
      panel.append(element('h1', 'Rekap ronde ' + view.round))
      if (view.roundWinner) panel.append(element('p', name(view, view.roundWinner) + ' memenangkan ronde.'))
      for (const entry of view.recap) {
        const row = element('div', '', 'hm-recap')
        row.append(element('strong', entry.answer),
          element('span', name(view, entry.seat) + ' · ' + (entry.status === 'solved' ? 'Terpecahkan' : 'Gagal') + ' · ' + entry.score + ' poin'),
          element('p', entry.hint))
        panel.append(row)
      }
      panel.append(element('p', 'Lanjut dalam ' + clock(view.remaining), 'hm-clock'))
    }
    return panel
  }

  function results(view: Snapshot) {
    const result = view.result!
    const panel = element('section', '', 'hm-panel')
    const winning = result.winners.map(seat => name(view, seat)).join(' & ')
    const headline = winning ? winning : 'Sesi selesai'
    panel.append(element('h1', headline), element('p', result.reason))
    const list = element('ol', '', 'hm-seats')
    const scores = [...view.players].sort((a, b) => b.wins - a.wins || b.score - a.score)
    for (const p of scores) list.append(scoreRow(p))
    panel.append(list)
    const entries = result.rounds.flatMap(round => round.entries)
    if (entries.length) {
      const hardest = [...entries].sort((a, b) => Number(a.status === 'solved') - Number(b.status === 'solved') || b.elapsed - a.elapsed)[0]
      const details = element('details')
      details.append(element('summary', 'Rincian kata · Tersulit ' + hardest.answer))
      for (const e of entries) details.append(element('p', e.answer + ' · ' + name(view, e.seat) + ' · ' + e.score + ' poin · ' + e.hint))
      panel.append(details)
    }
    if (view.settings.mode === 'survival' || view.settings.mode === 'time' || view.settings.mode === 'coop') {
      const record = 'hangman-record:' + JSON.stringify([view.settings.mode, view.settings.level, [...view.settings.categories].sort()])
      const total = view.settings.mode === 'coop' ? entries.filter(e => e.status === 'solved').length : scores[0].score
      try {
        const best = Math.max(Number(localStorage.getItem(record) || '0'), total)
        if (resultSaved !== result && !local?.practice) localStorage.setItem(record, String(best))
        panel.append(element('p', 'Rekor perangkat · ' + best + (view.settings.mode === 'coop' ? ' kata' : ' poin')))
      } catch { /* Results still work without storage. */ }
      resultSaved = result
    }
    if (view.settings.challenge !== challenges[0]) panel.append(element('p', view.settings.challenge))
    const voted = view.rematch.includes(view.seat)
    panel.append(group(button(voted ? 'Menunggu teman' : 'Main lagi', () => action({ kind: 'rematch' }), true, voted),
      ...(local && play === 'solo' && view.settings.mode === 'classic' && entries[0] ? [button('Ulang kata ini', () => {
        const previous = entries[0]
        const original = eligible(view.settings.categories, view.settings.level).find(word => word.answer === previous.answer)
        local?.start(performance.now(), original)
        draw()
      })] : []),
      ...(play !== 'online' || view.host === view.seat ? [button('Ubah aturan', () => {
        if (play === 'online') action({ kind: 'lobby' })
        else {
          settings = local?.practice ? defaults(play) : view.settings
          chooseScreen('setup')
        }
      })] : []), button('Unduh hasil', () => resultCard(view, headline))))
    if (play === 'online') panel.append(switchControls(view))
    panel.append(button(play === 'online' ? 'Keluar room' : 'Menu Hangman', () => play === 'online' ? home() : chooseScreen('menu')))
    return panel
  }
  function scoreRow(player: Snapshot['players'][number]) {
    const row = element('li')
    const accuracy = player.attempts ? Math.round(100 * player.correct / player.attempts) + '%' : '—'
    row.append(element('strong', player.name), element('span', player.score + ' poin · ' + player.solved + ' kata · ' + accuracy + ' akurat'))
    if (player.wins) row.append(element('span', player.wins + ' ronde menang'))
    return row
  }

  function draw() {
    if (dead) return
    const previous = document.activeElement
    const focusLabel = stage.contains(previous) && previous instanceof HTMLElement
      ? previous.getAttribute('aria-label') || (previous instanceof HTMLButtonElement ? previous.textContent : null) : null
    const view = snapshot()
    const previousFeedback = feedback.textContent
    const msg = client.message || message || view?.notice || ''
    feedback.textContent = msg
    feedback.hidden = !msg
    let content: Node
    if (screen === 'menu') content = menu()
    else if (screen === 'online') content = onlineMenu()
    else if (screen === 'setup') content = setup()
    else if (!view) content = element('p', 'Memuat pertandingan…')
    else if (view.phase === 'lobby') content = lobby(view)
    else if (view.phase === 'result') content = results(view)
    else if (view.phase === 'play' || view.phase === 'countdown') content = liveBoard(view)
    else content = special(view)
    stage.replaceChildren(content)
    root.classList.toggle('hm-playing', screen === 'match' && !!view && ['countdown', 'play'].includes(view.phase))
    if (focusLabel) {
      const controls = Array.from(stage.querySelectorAll<HTMLElement>('button:not(:disabled), input, select'))
      controls.find(node => (node.getAttribute('aria-label') || node.textContent) === focusLabel)?.focus({ preventScroll: true })
    }
    if (previousFeedback !== msg && msg) announce.textContent = msg
  }

  function openGuide() {
    if (dialog?.open) return
    if (screen === 'match') local?.pause(performance.now())
    dialog = showGuide(root, play === 'online')
    dialog.addEventListener('close', () => { local?.resume(performance.now()); draw() }, { once: true })
  }
  function customize() {
    if (dialog?.open) return
    if (screen === 'match') local?.pause(performance.now())
    const popup = dialog = element('dialog', '', 'arcade-dialog hm-guide')
    function save() {
      root.dataset.chalk = preferences.chalk
      root.classList.toggle('hm-reduced', preferences.reduced)
      try { localStorage.setItem('hangman-display', JSON.stringify(preferences)) } catch { /* Keep session settings. */ }
      draw()
    }
    popup.append(element('h2', 'Tampilan'), select('Warna kapur', preferences.chalk, ['white', 'gold', 'pink'],
      key => ({ white: 'Putih', gold: 'Emas', pink: 'Merah muda' })[key] ?? 'Putih', key => { preferences.chalk = key; save() }),
    select('Aksesori', preferences.accessory, ['', 'hat', 'crown'], key => ({ '': 'Kosong', hat: 'Topi', crown: 'Mahkota' })[key] ?? 'Kosong',
      key => { preferences.accessory = key; save() }),
    select('Animasi', preferences.reduced ? 'off' : 'on', ['on', 'off'] as const, key => key === 'on' ? 'Aktif' : 'Dikurangi',
      key => { preferences.reduced = key === 'off'; save() }),
    select('Suara', soundEnabled() ? 'on' : 'off', ['on', 'off'] as const, key => key === 'on' ? 'Aktif' : 'Mati',
      key => saveSound(key === 'on')), button('Tutup', () => popup.close(), true))
    popup.onclose = () => { popup.remove(); local?.resume(performance.now()); draw() }
    root.append(popup)
    popup.showModal()
  }

  function keydown(event: KeyboardEvent) {
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || dialog?.open || qrDialog?.open ||
      screen !== 'match' || event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return
    const view = snapshot()
    if (!view?.canGuess) return
    const letter = event.key.toUpperCase()
    if (letter.length === 1 && alphabet.includes(letter)) { event.preventDefault(); useLetter(view, letter) }
    else if (word && event.key === 'Backspace') { event.preventDefault(); undo(view) }
    else if (word && event.key === 'Escape') { event.preventDefault(); draft(view) }
    else if (word && event.key === 'Enter' && !(event.target instanceof HTMLButtonElement && event.target.matches(':focus-visible'))) {
      event.preventDefault()
      submitWord(view)
    }
  }
  let lastPattern = ''
  const timer = setInterval(() => {
    if (play !== 'online' && local && screen === 'match') {
      const now = performance.now()
      const ambient = local.ambient(now)
      if (local.tick(now) || ambient) draw()
    }
    const view = snapshot()
    if (!view || screen !== 'match') return
    const hint = view.board?.pattern.join('') ?? ''
    if (hint && hint !== lastPattern) announce.textContent = 'Kotak kata ' + hint.split('').join(' ') + '. Sisa ' + view.board?.lives
    lastPattern = hint
    const remaining = play === 'online' && view.remaining !== null ? Math.max(0, view.remaining - (performance.now() - client.received)) : view.remaining
    const time = stage.querySelector('.hm-clock')
    if (time) time.textContent = (view.phase === 'recap' ? 'Lanjut dalam ' : '') + clock(remaining)
    const label = stage.querySelector('.hm-count-label')
    if (label) label.textContent = 'Mulai dalam ' + clock(remaining)
  }, 100)
  document.addEventListener('keydown', keydown)
  root.dataset.chalk = preferences.chalk
  root.classList.toggle('hm-reduced', preferences.reduced)
  header.append(button('← Arcade', home), element('span', 'Hangman', 'hm-brand'),
    group(button('Tampilan', customize), button('Panduan', openGuide)))
  root.append(header, feedback, announce, stage)
  host.replaceChildren(root)
  draw()
  if (entry.join || entry.hangmanResume) {
    chooseScreen('online', 'online')
    const session = entry.hangmanResume ?? savedHangmanSession()
    if (code && ROOM_CODE.test(code)) void client.enter(code, nick, session?.code === code ? session.token : undefined)
  }

  return {
    closeDialog() {
      if (dialog?.open) { dialog.close(); return true }
      if (qrDialog?.open) { qrDialog.close(); return true }
      return false
    },
    exitNotice: () => client.session ? 'Kursimu dilepas ketika keluar dari room.' : screen === 'match' && local?.working ? 'Progres sesi Hangman ini akan berakhir.' : undefined,
    pauseForExit: () => local?.pause(performance.now()),
    cancelExit: () => { local?.resume(performance.now()); draw() },
    leave: () => client.leave(),
    async dispose() {
      dead = true
      client.dispose()
      clearInterval(timer)
      document.removeEventListener('keydown', keydown)
      root.remove()
      if (audio) await audio.close().catch(() => {})
    },
  }
}
