import QRCode from 'qrcode'
import { initialName } from '../../platform/preferences'
import { findGame, games as platformGames, type GameEntry, type GameView } from '../../platform/games'
import { BRAIN_BRAWL, ROOM_CODE, isDuelGame } from '../../shared/game-catalog'
import { BrainClient, savedBrainSession } from './client'
import { defaults, emotes, seats, Table, type Command, type ReviewRound, type Seat, type Settings, type Snapshot } from './engine'
import { showGuide } from './guide'
import { categories, formats, games, levels, modes, type Answer, type Difficulty, type Game, type Level, type Mode } from './puzzles'
import { answerBoard, button, Draft, element, group, labeled, select, toggle } from './ui'
import './style.css'

const descriptions: Record<Mode, string> = {
  Classic: 'Jawab, kejar rentetan, dan unggul di final.',
  Party: 'Pilih item dan hadapi aturan ronde yang berubah.',
  Royale: 'Lewati eliminasi untuk mencapai babak final.',
  'Co-op': 'Menangkan sedikitnya lima ronde bersama teman.',
  Survival: 'Bertahan dengan tiga nyawa dalam rangkaian soal.',
  Practice: 'Pilih satu permainan dan pelajari jawabannya.',
}
const difficultyNames = ['Mudah', 'Normal', 'Sulit']
const asChoices = (values: readonly string[]): [string, string][] => values.map(value => [value, value])
const gameChoices: [string, string][] = games.map(([id, name]) => [id, name])

export function mount(host: HTMLElement, entry: GameEntry, home: () => void): GameView {
  const root = element('main', '', 'bb-root')
  const body = element('div', '', 'bb-content')
  const toast = element('p', '', 'bb-toast')
  toast.hidden = true
  toast.setAttribute('role', 'status')
  const header = element('header', '', 'bb-header')
  header.append(element('h1', 'Brain Brawl'), group(button('Katalog', home), button('Panduan', openGuide)))
  root.append(header, toast, body)
  host.replaceChildren(root)
  const abort = new AbortController()
  const draft = new Draft()
  const client = new BrainClient(render, event => {
    if ('seat' in event.session) entry.changeGame?.(event.game, undefined, event.session)
    else entry.changeGame?.(event.game, event.session)
  })
  let screen: 'home' | 'join' | 'table' = 'home'
  let table: Table | undefined
  let snapshot: Snapshot | undefined
  let modal: HTMLDialogElement | undefined
  let localMessage = ''
  let joinName = initialName(1)
  let joinCode = entry.code ?? ''
  let localHumans = 2
  let localCapacity = 2
  let muted = false
  let pausedForExit = false
  let hiddenPause = false
  let inFlight = false
  let selectedTarget: Seat | undefined
  let targetPhase = -1
  let clockOffset = 0
  let lastRevision = -1
  let lastRoom = ''
  let settingsOpen = true
  let loadingProposal = ''

  function switchGame(view: Snapshot) {
    const wrap = element('div')
    const proposal = client.snapshot?.proposal
    if (!proposal) {
      const menu = element('details')
      menu.append(element('summary', 'Ganti game'))
      const tooMany = view.players.filter(p => !p.bot && !p.withdrawn).length > 2
      if (tooMany) menu.append(element('p', 'Dapur Ombak dan Smash Rush mendukung dua pemain.', 'bb-subtle'))
      menu.append(group(...platformGames.filter(game => game.id !== BRAIN_BRAWL && (!tooMany || !isDuelGame(game.id)))
        .map(game => button(game.title, () => command({ kind: 'switch', destination: game.id })))))
      wrap.append(menu)
      return wrap
    }
    const title = findGame(proposal.destination)?.title ?? proposal.destination
    wrap.append(element('p', proposal.stage === 'load' ? 'Memuat ' + title + '…' : named(proposal.by) + ' mengusulkan pindah ke ' + title))
    const reply = (response: 'accept' | 'decline' | 'cancel') => () => command({ kind: 'switch-reply', proposal: proposal.id, response })
    if (proposal.by === view.seat) wrap.append(button('Batalkan', reply('cancel')))
    else if (proposal.stage === 'confirm') wrap.append(group(button('Setuju pindah', reply('accept'), true), button('Tetap di sini', reply('decline'))))
    return wrap
  }

  function openGuide() {
    if (modal?.open) return
    const resume = table?.pausedAt === null && table.phase !== 'lobby' && table.phase !== 'result'
    if (resume) table?.pause(Date.now())
    modal = showGuide(root)
    modal.addEventListener('close', () => { if (resume) table?.resume(Date.now()); modal = undefined; render() }, { once: true })
  }

  function route(code?: string) {
    const url = new URL(location.href)
    url.searchParams.set('game', BRAIN_BRAWL)
    if (code) url.searchParams.set('room', code)
    else url.searchParams.delete('room')
    history.replaceState(null, '', url)
  }

  function command(action: Command, actor: Seat = snapshot?.seat ?? 1) {
    localMessage = ''
    if (table) {
      localMessage = table.command(actor, action, Date.now()) ?? ''
      render()
      return
    }
    if (!client.connected || inFlight) return
    inFlight = true
    void client.send(action).finally(() => { inFlight = false })
  }
  function submit(value: Answer) {
    if (!snapshot) return
    command({ kind: 'answer', value, phase: snapshot.phaseId, slot: snapshot.cursor })
  }

  function configureLocal(play: 'local' | 'solo', mode: Mode = 'Classic', tutorial = false) {
    table = new Table(play, Math.random, tutorial)
    table.add(1, initialName(1))
    if (play === 'local') table.add(2, initialName(2))
    localHumans = play === 'local' ? 2 : 1
    localCapacity = mode === 'Practice' || mode === 'Survival' ? 1 : 2
    table.capacity = localCapacity
    table.settings = { ...defaults, mode, ...(mode === 'Practice' ? { types: ['M01'], timer: false, difficulty: 1 } : {}) }
    table.command(1, { kind: 'fill' }, Date.now())
    if (tutorial) table.command(1, { kind: 'start' }, Date.now())
    screen = 'table'
    render()
  }

  const lobbyTitle = (view: Snapshot) => view.play === 'online' ? 'Room ' + client.session?.code : view.settings.mode === 'Practice' ? 'Latihan' : 'Atur pertandingan'
  const named = (seat: Seat, view = snapshot) => view?.players.find(player => player.seat === seat)?.name ?? 'Kursi ' + seat
  function goJoin() { screen = 'join'; table = undefined; localMessage = ''; render() }
  function menu() {
    const pane = element('section', '', 'bb-panel bb-menu')
    const copy = element('div', '', 'bb-menu-copy')
    copy.append(element('h2', 'Adu cepat, adu tepat.'), element('p', 'Berhitung, ingat pola, dan pecahkan teka-teki dalam satu pertandingan.'))
    copy.append(group(button('Main Online', goJoin, true), button('Main Lokal', () => configureLocal('local')),
      button('Solo', () => configureLocal('solo')), button('Latihan', () => configureLocal('solo', 'Practice')),
      button('Tutorial', () => configureLocal('solo', 'Practice', true))))
    const saved = savedBrainSession()
    if (saved) copy.append(button('Kembali ke room ' + saved.code, () => { goJoin(); void client.enter(saved.code, undefined, saved.token) }))
    const art = element('div', '', 'bb-emblem')
    art.setAttribute('aria-hidden', 'true')
    for (const symbol of ['◈', '×', '✦', '↗', '◉', '≠', '◆', '●', 'ぬ']) art.append(element('span', symbol))
    pane.append(copy, art)
    return pane
  }

  function join() {
    const panel = element('section', '', 'bb-panel bb-join')
    panel.append(element('h2', 'Main Online'))
    const name = element('input')
    name.maxLength = 22
    name.value = joinName
    name.oninput = () => { joinName = name.value }
    const code = element('input')
    code.value = joinCode
    code.maxLength = 6
    code.placeholder = 'K7M4TX'
    code.autocomplete = 'off'
    code.autocapitalize = 'characters'
    code.oninput = () => { joinCode = code.value.toUpperCase(); code.value = joinCode }
    const form = element('form', '', 'bb-form')
    const create = button('Buat room', () => { localMessage = ''; void client.enter(undefined, joinName) }, true)
    const submit = button('Gabung', () => {})
    submit.type = 'submit'
    create.disabled = submit.disabled = client.busy
    form.onsubmit = event => {
      event.preventDefault()
      const value = joinCode.trim()
      if (!ROOM_CODE.test(value)) { localMessage = 'Masukkan kode room enam karakter.'; render(); return }
      localMessage = ''
      const saved = savedBrainSession()
      void client.enter(value, joinName, saved?.code === value ? saved.token : undefined)
    }
    form.append(labeled('Nama panggilan', name), labeled('Kode room', code),
      group(create, submit, button('Kembali', () => { screen = 'home'; render() })))
    panel.append(form)
    return panel
  }

  function setSettings(view: Snapshot, patch: Partial<Settings>) {
    const settings = { ...view.settings, ...patch }
    if (table) {
      const wantsSolo = settings.mode === 'Practice' || settings.mode === 'Survival'
      const wasSolo = view.settings.mode === 'Practice' || view.settings.mode === 'Survival'
      if (wantsSolo !== wasSolo) {
        const play = table.play
        configureLocal(play === 'local' ? 'local' : 'solo', settings.mode)
        return
      }
    }
    if (settings.mode === 'Practice' && !settings.types.length) settings.types = ['M01']
    command({ kind: 'settings', settings })
  }

  function options(view: Snapshot) {
    const details = element('details', '', 'bb-options')
    details.open = settingsOpen
    details.ontoggle = () => { if (details.isConnected) settingsOpen = details.open }
    details.append(element('summary', 'Aturan pertandingan'))
    const pane = element('div', '', 'bb-options-grid')
    const { settings } = view
    const available = modes.filter(mode => (view.play === 'online' || view.play === 'local') ? mode !== 'Practice' && mode !== 'Survival' : mode !== 'Co-op')
    pane.append(select('Mode', asChoices(available), settings.mode, value => setSettings(view, { mode: value as Mode, format: 'Quick Battle' })))
    if (['Classic', 'Party'].includes(settings.mode)) pane.append(select('Format', asChoices(formats.filter(f => f !== 'Couple Battle' || view.play !== 'solo')),
      settings.format, value => setSettings(view, { format: value as Settings['format'] })))
    pane.append(select('Kesulitan', [['adaptive', 'Adaptif'], ...difficultyNames.map((value, i) => [String(i), value] as [string, string])],
      String(settings.difficulty), value => setSettings(view, { difficulty: value === 'adaptive' ? value : Number(value) as Difficulty })))
    if (settings.format === 'Category Battle') pane.append(select('Kategori', categories.map((name, i) => [String(i), name]), String(settings.category),
      value => setSettings(view, { category: Number(value) })))
    if (settings.format === 'Custom Battle') {
      pane.append(select('Jumlah ronde', Array.from({ length: 13 }, (_, i) => [String(i + 3), String(i + 3)]), String(settings.length),
        value => setSettings(view, { length: Number(value) })))
      const list = element('details')
      list.append(element('summary', settings.types.length ? settings.types.length + ' mini-game dipilih' : 'Semua mini-game'))
      for (const [id, title] of gameChoices) list.append(toggle(title, settings.types.includes(id as Game[0]), checked => {
        const next = checked ? [...settings.types, id as Game[0]] : settings.types.filter(type => type !== id)
        setSettings(view, { types: next })
      }))
      pane.append(list, toggle('Urutan pilihan', settings.ordered, value => setSettings(view, { ordered: value })))
    }
    if (['Practice', 'Survival'].includes(settings.mode)) {
      if (settings.mode === 'Practice') pane.append(select('Mini-game', gameChoices, settings.types[0] ?? 'M01',
        value => setSettings(view, { types: [value as Game[0]] })), toggle('Timer', settings.timer, value => setSettings(view, { timer: value })))
    } else {
      if (['Classic', 'Party'].includes(settings.mode)) pane.append(toggle('Nilai positif ganda di final', settings.final, value => setSettings(view, { final: value })))
      if (view.play === 'online') pane.append(toggle('Bot pengganti', settings.replacement, value => setSettings(view, { replacement: value })))
      if (['Classic', 'Party'].includes(settings.mode) && view.play !== 'solo') pane.append(toggle('Tantangan lucu setelah hasil', settings.challenge, value => setSettings(view, { challenge: value })))
    }
    details.append(pane)
    return details
  }

  function resizeLocal(humans: number, capacity: number) {
    if (!table) return
    for (const seat of seats) {
      const player = table.players.get(seat)
      if (seat <= humans && (!player || player.bot)) table.add(seat, seat <= 2 ? initialName(seat as 1 | 2) : 'Pemain ' + seat)
      if (seat > capacity || seat > humans && player && !player.bot) table.players.delete(seat)
    }
    table.capacity = capacity
    localCapacity = capacity
    localHumans = humans
    table.command(1, { kind: 'fill' }, Date.now())
    render()
  }

  async function invite(kind: 'copy' | 'share' | 'qr') {
    const code = client.session?.code
    if (!code || modal?.open) return
    const url = new URL(location.href)
    url.searchParams.set('game', BRAIN_BRAWL)
    url.searchParams.set('room', code)
    try {
      if (kind === 'share' && navigator.share) { await navigator.share({ title: 'Main Brain Brawl', url: url.href }); return }
      if (kind !== 'qr') { await navigator.clipboard.writeText(url.href); localMessage = 'Tautan disalin.'; render(); return }
    } catch { /* The link remains available in the dialog. */ }
    modal = element('dialog', '', 'arcade-dialog bb-guide')
    const active = modal
    const input = element('input')
    input.value = url.href
    input.readOnly = true
    active.append(element('h2', 'Undang ke ' + code))
    if (kind === 'qr') {
      const canvas = element('canvas')
      canvas.setAttribute('aria-label', 'Kode QR untuk room ' + code)
      active.append(canvas)
      void QRCode.toCanvas(canvas, url.href, { width: 208 }).catch(() => canvas.remove())
    }
    active.append(labeled('Tautan undangan', input), button('Tutup', () => active.close(), true))
    root.append(active)
    active.addEventListener('close', () => { active.remove(); modal = undefined }, { once: true })
    active.showModal()
  }

  async function leaveTable() {
    if (!table) await client.leave()
    table = undefined
    screen = 'home'
    lastRevision = -1
    lastRoom = ''
    localMessage = ''
    route()
    render()
  }

  function lobby(view: Snapshot) {
    const panel = element('section', '', 'bb-panel')
    const me = view.players.find(p => p.seat === view.seat)
    const host = view.seat === view.host
    const online = view.play === 'online'
    panel.append(element('h2', lobbyTitle(view)), element('p', descriptions[view.settings.mode]))
    if (online) panel.append(group(button('Salin tautan', () => void invite('copy')), button('Bagikan', () => void invite('share')), button('Tampilkan QR', () => void invite('qr'))))
    if (host && !['Practice', 'Survival'].includes(view.settings.mode)) {
      const available = [2, 3, 4].map(n => [String(n), String(n)] as [string, string])
      panel.append(select('Jumlah kursi', available, String(view.capacity), value => online
        ? command({ kind: 'capacity', count: Number(value) }) : resizeLocal(Math.min(localHumans, Number(value)), Number(value))))
      if (view.play === 'local') panel.append(select('Pemain manusia', available.filter(option => Number(option[0]) <= localCapacity),
        String(localHumans), value => resizeLocal(Number(value), localCapacity)))
    }
    const list = element('div', '', 'bb-seats')
    for (const seat of seats.slice(0, view.capacity)) {
      const player = view.players.find(p => p.seat === seat)
      const item = element('div', '', 'bb-seat')
      const state = !player ? 'Menunggu teman' : player.bot ? 'Bot · ' + player.level : player.away !== undefined ? 'Terputus' : online ? player.ready ? 'Siap' : 'Belum siap' : 'Pemain'
      item.append(element('span', String(seat), 'bb-seat-number'), element('strong', player?.name ?? 'Kursi kosong'),
        element('span', (seat === view.host ? 'Host · ' : '') + state, 'bb-subtle'))
      if (player && !player.bot && (!online || seat === view.seat)) {
        const name = element('input')
        name.value = player.name
        name.maxLength = 22
        name.setAttribute('aria-label', 'Nama pemain ' + seat)
        name.onchange = () => command({ kind: 'name', name: name.value }, seat)
        item.append(name)
      }
      if (host && (!player || player.bot)) item.append(select('Kursi ' + seat, [
        ['', 'Tunggu teman'], ...levels.map(level => [level, 'Bot · ' + level] as [string, string]),
      ], player?.level ?? '', value => command({ kind: 'bot', seat, level: value ? value as Level : null })))
      if ((view.settings.challenge || view.settings.format === 'Couple Battle') && player && !player.bot && (!online || seat === view.seat)) {
        item.append(toggle('Setuju tantangan lucu', player.consent, () => command({ kind: 'consent' }, seat)))
      }
      list.append(item)
    }
    panel.append(list)
    if (host) panel.append(options(view))
    else panel.append(element('p', view.settings.mode + ' · ' + view.settings.format, 'bb-subtle'))
    const actions = group()
    if (host && view.players.length < view.capacity) actions.append(button('Isi kursi dengan bot', () => command({ kind: 'fill' })))
    if (online) actions.append(button(me?.ready ? 'Batalkan siap' : 'Siap', () => command({ kind: 'ready' })))
    if (host) {
      const start = button(view.settings.mode === 'Practice' ? 'Mulai latihan' : 'Mulai', () => command({ kind: 'start' }), true)
      start.disabled = view.players.length < view.capacity || online && view.players.some(p => !p.ready || p.away !== undefined)
      actions.append(start)
    }
    if (online && !client.connected) {
      const retry = button('Sambung kembali', () => { const saved = client.session; if (saved) void client.enter(saved.code, undefined, saved.token) })
      retry.disabled = client.busy
      actions.append(retry)
    }
    actions.append(button(online ? 'Keluar room' : 'Kembali', () => void leaveTable()))
    panel.append(actions)
    if (online && client.connected) panel.append(switchGame(view))
    const waiting = view.players.filter(p => online && !p.ready && !p.bot).map(p => p.name)
    if (waiting.length) panel.append(element('p', 'Menunggu ' + waiting.join(', '), 'bb-subtle'))
    if (view.recent.length) {
      const previous = element('details')
      previous.append(element('summary', 'Riwayat sesi'))
      for (const result of view.recent) previous.append(element('p', result.title + ' · ' + result.mode + ' · ' + result.score + ' poin'))
      panel.append(previous)
    }
    return panel
  }

  function scorebar(view: Snapshot) {
    const list = element('div', '', 'bb-scorebar')
    const showScore = !view.disrupted || view.phase === 'review' || view.phase === 'result'
    for (const player of view.players) {
      const item = element('div', '', 'bb-score' + (player.seat === view.seat ? ' bb-own' : ''))
      const label = player.withdrawn ? 'Mundur' : player.eliminated !== undefined ? 'Gugur' : player.substitute ? 'Bot pengganti'
        : player.away !== undefined ? 'Terputus' : player.done ? 'Selesai' : player.bot ? 'Bot' : 'Bermain'
      item.append(element('strong', player.name), element('span', label, 'bb-subtle'))
      if (showScore) item.append(element('b', String(view.settings.mode === 'Royale' ? player.stageScore : player.score)))
      if (!muted && player.emote && view.phase !== 'watch') item.append(element('span', emotes[player.emote.index], 'bb-emote'))
      list.append(item)
    }
    return list
  }
  function review(view: Snapshot, recap: ReviewRound, expanded = false) {
    const panel = element('div', '', 'bb-recap')
    if (!expanded) panel.append(element('h2', recap.tie ? 'Hasil penentuan' : 'Rekap ronde ' + recap.number))
    for (const row of recap.scores) {
      const score = row.score
      const item = element('div', '', 'bb-review-row')
      item.append(element('strong', named(row.seat, view)), element('span', row.right + '/' + row.total + ' benar'),
        element('b', (score.total >= 0 ? '+' : '') + score.total + ' poin'))
      if (row.details) {
        const details = element('details')
        details.open = row.seat === view.seat && !expanded
        details.append(element('summary', 'Pembahasan'),
          element('p', 'Dasar ' + score.base + ' · Penalti ' + score.penalty + ' · Tercepat ' + score.speed + ' · Rentetan ' + score.streak))
        for (const task of row.details) {
          const answer = typeof task.answer === 'number' ? task.options?.[task.answer] ?? String(task.answer) :
            typeof task.answer === 'string' ? task.answer : task.answer ? 'Susunan dikirim' : 'Dilewati'
          details.append(element('p', task.prompt), element('p', 'Jawabanmu · ' + answer),
            element('strong', task.explain))
        }
        item.append(details)
      }
      panel.append(item)
    }
    return panel
  }

  function result(view: Snapshot) {
    const panel = element('section', '', 'bb-panel bb-result')
    const title = view.settings.mode === 'Co-op' ? view.coop >= 5 ? 'Berhasil bersama' : 'Target belum tercapai'
      : view.settings.mode === 'Practice' ? 'Latihan selesai' : view.settings.mode === 'Survival' ? 'Survival selesai'
        : view.winners.length ? view.winners.map(s => named(s, view)).join(' & ') + ' menang' : 'Pertandingan selesai'
    panel.append(element('h2', title), scorebar(view))
    if (view.settings.mode === 'Co-op') panel.append(element('p', view.coop + ' dari 7 ronde berhasil. Targetnya 5.'))
    if (view.settings.mode === 'Survival') panel.append(element('p', view.round + ' ronde dicoba · ' + view.players[0].score + ' poin'))
    if (view.social) panel.append(element('p', view.social))
    const ranked = [...view.players].sort((a, b) => Number(view.winners.includes(b.seat)) - Number(view.winners.includes(a.seat))
      || Number(a.withdrawn ?? false) - Number(b.withdrawn ?? false)
      || (view.settings.mode === 'Royale' ? (b.eliminated ?? 9) - (a.eliminated ?? 9) || b.stageScore - a.stageScore : b.score - a.score))
    const stats = element('div', '', 'bb-stats')
    const mostSpeed = Math.max(0, ...view.players.map(p => p.fastest))
    const award = (index: number) => view.players.every(p => p.statistics[index].total >= 2)
      ? Math.max(...view.players.map(p => p.statistics[index].right / p.statistics[index].total)) : -1
    for (const player of ranked) {
      const section = element('section')
      section.append(element('h3', player.name + ' · ' + player.score + ' poin'))
      const tags = [mostSpeed > 0 && player.fastest === mostSpeed ? 'Fastest Finger' : '',
        player.statistics[0].right / player.statistics[0].total === award(0) ? 'Math Master' : '',
        player.statistics[2].right / player.statistics[2].total === award(2) ? 'Jago Ingatan' : '',
        player.halfway && view.winners.includes(player.seat) ? 'Comeback' : ''].filter(Boolean)
      section.append(element('p', 'Rentetan ' + player.bestStreak + ' · Median ' + (player.median === undefined ? '—' : (player.median / 1000).toFixed(2) + ' dtk'), 'bb-subtle'))
      if (tags.length) section.append(element('p', tags.join(' · '), 'bb-accent'))
      for (const [i, category] of categories.entries()) {
        const stat = player.statistics[i]
        section.append(element('p', category + ' · ' + (stat.total ? Math.round(stat.right * 100 / stat.total) + '% · ' + stat.right + '/' + stat.total : '—')))
      }
      stats.append(section)
    }
    panel.append(stats)
    const details = element('details')
    details.append(element('summary', 'Pembahasan pertandingan'))
    for (const recap of view.history) {
      const round = element('details')
      round.append(element('summary', (recap.tie ? 'Sudden Death' : 'Ronde ' + recap.number) + ' · ' + recap.name), review(view, recap, true))
      details.append(round)
    }
    panel.append(details)
    const replay = button(view.voted ? 'Menunggu yang lain' : view.settings.mode === 'Practice' ? 'Soal baru' : 'Main lagi', () => command({ kind: 'rematch' }), true)
    replay.disabled = view.voted
    const actions = group(replay)
    if (view.settings.mode === 'Practice') actions.append(button('Ulangi soal ini', () => command({ kind: 'retry' })))
    if (!view.tutorial && (view.seat === view.host || view.play !== 'online')) actions.append(button('Atur pertandingan', () => command({ kind: 'lobby' })))
    actions.append(button('Bagikan hasil', () => shareResult(view, title)), button('Kembali ke katalog', home))
    panel.append(actions)
    if (view.play === 'online' && client.connected) panel.append(switchGame(view))
    return panel
  }

  function shareResult(view: Snapshot, title: string) {
    if (modal?.open) return
    const dialog = element('dialog', '', 'arcade-dialog bb-guide')
    modal = dialog
    const names = element('input')
    names.type = 'checkbox'
    dialog.append(element('h2', 'Bagikan hasil'), labeled('Tampilkan nama pemain', names))
    const make = async (share: boolean) => {
      const canvas = element('canvas')
      canvas.width = 900
      canvas.height = 460
      const context = canvas.getContext('2d')
      if (!context) return
      context.fillStyle = '#101b36'; context.fillRect(0, 0, 900, 460)
      context.fillStyle = '#d1fb7f'; context.font = '700 38px system-ui'; context.fillText('Brain Brawl · ' + view.settings.mode, 54, 80)
      context.fillStyle = '#f2f7ff'; context.font = '700 31px system-ui'
      context.fillText(names.checked ? title : view.winners.length ? view.winners.map(s => 'Pemain ' + s).join(' & ') + ' menang' : 'Pertandingan selesai', 54, 145, 780)
      for (const [i, p] of view.players.entries()) context.fillText((names.checked ? p.name : 'Pemain ' + p.seat) + '   ·   ' + p.score + ' poin', 58, 218 + i * 49, 780)
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve))
      if (!blob) return
      const file = new File([blob], 'brain-brawl-hasil.png', { type: 'image/png' })
      if (share && navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], title: 'Hasil Brain Brawl' }); return } catch { return }
      }
      const link = element('a')
      link.href = URL.createObjectURL(blob)
      link.download = file.name
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 3000)
    }
    dialog.append(group(button('Unduh PNG', () => void make(false), true), button('Bagikan', () => void make(true)), button('Tutup', () => dialog.close())))
    root.append(dialog)
    dialog.addEventListener('close', () => { dialog.remove(); modal = undefined }, { once: true })
    dialog.showModal()
  }

  function arena(view: Snapshot) {
    const stage = element('section', '', 'bb-panel bb-arena')
    const mode = view.tutorial ? 'Tutorial' : view.tie ? 'Sudden Death' : view.settings.mode === 'Royale' ? 'Royale · Babak ' + view.stage : view.settings.mode
    const counter = element('strong', '', 'bb-clock')
    counter.dataset.clock = ''
    counter.setAttribute('aria-label', 'Sisa waktu')
    const head = element('div', '', 'bb-arena-header')
    head.append(element('span', mode + (view.round ? ' · Ronde ' + view.round + (view.settings.mode === 'Survival' ? '' : '/' + view.length) : '')),
      view.deadline !== null ? counter : element('span', '', 'bb-clock'))
    stage.append(head, scorebar(view))
    const main = element('div', '', 'bb-stage')
    const self = view.players.find(p => p.seat === view.seat)
    if (view.settings.mode === 'Survival') main.append(element('p', 'Nyawa ' + self?.lives + ' / 3', 'bb-accent'))
    if (view.pausedAt !== null) {
      main.append(element('h2', view.restartAt ? 'Bersiap lanjut' : 'Dijeda'))
      if (!view.restartAt) main.append(button('Lanjut', () => command({ kind: 'resume' }), true))
    } else if (view.phase === 'countdown') main.append(element('h2', 'Bersiap'))
    else if (view.phase === 'brief') {
      main.append(element('h2', view.game?.[1]), element('p', categories[view.game?.[2] ?? 0] + ' · ' + difficultyNames[view.difficulty]))
      if (view.tutorial) main.append(element('p', 'Pilih satu angka yang cocok. Kamu bisa membaca cara menghitungnya setelah menjawab.'))
      if (view.final) main.append(element('p', 'Poin positif ganda', 'bb-accent'))
      if (view.event) main.append(element('p', view.event, 'bb-accent'))
      if (view.item) main.append(element('p', 'Item aktif · ' + view.item))
      if (view.blocked) main.append(element('p', 'Shield memblokir Sabotage.', 'bb-accent'))
      else if (view.disrupted) main.append(element('p', 'Sabotage menyembunyikan panel peringkat selama tiga detik.', 'bb-accent'))
    } else if (view.phase === 'handoff') {
      main.append(element('h2', 'Serahkan ke ' + (view.focus ? named(view.focus) : 'pemain berikutnya')),
        element('p', 'Timer mulai setelah pemain berikutnya siap.'),
        button('Aku siap', () => command({ kind: 'take' }, view.focus), true))
    } else if (view.phase === 'items') {
      if (targetPhase !== view.phaseId) { selectedTarget = undefined; targetPhase = view.phaseId }
      main.append(element('h2', view.play === 'local' && view.focus ? named(view.focus) + ', pilih item' : 'Pilih item'),
        element('p', view.game?.[1] + (view.event ? ' · ' + view.event : '')))
      if (view.voted || !view.itemOffers.length) main.append(element('p', 'Menunggu pilihan pemain lain.'))
      else {
        if (view.itemOffers.includes('Sabotage')) main.append(select('Target Sabotage', [['', 'Pilih lawan'],
          ...view.players.filter(p => p.seat !== view.seat && !p.withdrawn && p.eliminated === undefined).map(p => [String(p.seat), p.name] as [string, string])],
        String(selectedTarget ?? ''), value => { selectedTarget = value ? Number(value) as Seat : undefined }))
        main.append(group(...view.itemOffers.map(item => button(item, () => command({ kind: 'item', phase: view.phaseId, item, target: selectedTarget }))),
          button('Lewati', () => command({ kind: 'item', phase: view.phaseId, item: null }))))
      }
    } else if (view.phase === 'review' && view.review) {
      main.append(review(view, view.review))
      const next = button(view.voted ? 'Menunggu yang lain' : view.settings.mode === 'Practice' ? 'Lihat hasil' : 'Lanjut', () => command({ kind: 'next' }), true)
      next.disabled = view.voted
      main.append(group(next, button('Jeda', () => command({ kind: 'pause' }))))
    } else if (view.puzzle) {
      main.append(element('h2', view.game?.[1]), element('p', view.puzzle.prompt))
      if (view.taskCount > 1 && view.puzzle.kind !== 'pairs' && view.puzzle.kind !== 'search') {
        main.append(element('p', 'Soal ' + (view.cursor + 1) + '/' + view.taskCount, 'bb-subtle'))
      }
      if (view.helper) main.append(element('p', view.helper, 'bb-accent'))
      main.append(answerBoard(view, draft, submit, render))
    } else {
      main.append(element('h2', self?.eliminated !== undefined ? 'Menonton pertandingan' : view.done ? 'Jawaban terkunci' : 'Menunggu ronde'),
        element('p', view.players.filter(p => p.done).length + ' pemain sudah selesai.'))
    }
    if (view.tutorial) main.append(button('Lewati tutorial', () => void leaveTable()))
    if (view.phase === 'review' && view.pauseVotes) {
      main.append(element('p', view.pauseVotes + ' dari ' + view.connected + ' pemain setuju ' + (view.pausedAt === null ? 'jeda' : 'lanjut'), 'bb-subtle'))
    }
    stage.append(main)
    if (view.phase !== 'watch' && view.game?.[0] !== 'R01' && view.play === 'online') {
      const controls = group(...emotes.map((icon, index) => {
        const control = button(icon, () => command({ kind: 'emote', index }))
        control.setAttribute('aria-label', 'Kirim emote ' + icon)
        return control
      }), button(muted ? 'Tampilkan emote' : 'Bisukan emote', () => { muted = !muted; render() }))
      stage.append(controls)
    }
    return stage
  }

  function clocks() {
    const view = snapshot
    const timer = body.querySelector<HTMLElement>('[data-clock]')
    if (!view || !timer || view.deadline === null) return
    const liveNow = Date.now() + (table ? 0 : clockOffset)
    const remaining = Math.max(0, Math.ceil((view.deadline - (view.restartAt === null ? view.pausedAt ?? liveNow : liveNow)) / 1000))
    const text = String(Math.floor(remaining / 60)).padStart(2, '0') + ':' + String(remaining % 60).padStart(2, '0')
    if (timer.textContent !== text) timer.textContent = text
    timer.classList.toggle('bb-urgent', remaining <= 5)
  }

  function render() {
    if (abort.signal.aborted) return
    if (client.snapshot && lastRevision !== client.snapshot.revision) {
      lastRevision = client.snapshot.revision
      clockOffset = client.snapshot.time - Date.now()
    }
    if (client.session && lastRoom !== client.session.code) { lastRoom = client.session.code; route(lastRoom) }
    const phase = table?.phase
    const localSeat = table?.play === 'local' && phase && ['items', 'handoff', 'watch', 'answer'].includes(phase) ? table.focus : table?.host
    snapshot = table?.view(localSeat, Date.now()) ?? client.snapshot
    const view = snapshot
    draft.reset(view ? [view.phaseId, view.cursor, view.seat, view.puzzle?.kind].join(':') : '-', view?.puzzle)
    const message = localMessage || client.message || view?.note || ''
    toast.textContent = message
    toast.hidden = !message
    const buttons = Array.from(body.querySelectorAll('.bb-cell'))
    const focused = buttons.indexOf(document.activeElement as HTMLElement)
    body.replaceChildren(view ? view.phase === 'lobby' ? lobby(view) : view.phase === 'result' ? result(view) : arena(view) :
      screen === 'join' ? join() : menu())
    if (focused >= 0) body.querySelectorAll<HTMLElement>('.bb-cell')[focused]?.focus({ preventScroll: true })
    clocks()
    const proposal = client.snapshot?.proposal
    if (proposal?.stage === 'load' && loadingProposal !== proposal.id) {
      loadingProposal = proposal.id
      const game = findGame(proposal.destination)
      void (game ? game.prepare().then(() => true, () => false) : Promise.resolve(false)).then(success => {
        if (client.snapshot?.proposal?.id === proposal.id) void client.send({ kind: 'switch-loaded', proposal: proposal.id, success })
      })
    }
  }
  const interval = setInterval(() => { if (table?.tick(Date.now())) render(); clocks() }, 80)
  document.addEventListener('visibilitychange', () => {
    if (!table || table.phase === 'lobby' || table.phase === 'result') return
    if (document.hidden && table.pausedAt === null) { table.pause(Date.now()); hiddenPause = true; render() }
    if (!document.hidden && hiddenPause && table.play !== 'local') { hiddenPause = false; table.resume(Date.now()); render() }
  }, { signal: abort.signal })
  const concealLocal = () => {
    if (table?.play === 'local' && ['watch', 'answer'].includes(table.phase)) { table.pause(Date.now()); render() }
  }
  screenOrientationListener(concealLocal, abort.signal)
  root.addEventListener('keydown', event => {
    if (modal?.open || (event.target as HTMLElement).matches('input, select, textarea') || snapshot?.phase !== 'answer') return
    if (/^[0-9]$/.test(event.key)) {
      const choice = root.querySelector<HTMLElement>('[data-shortcut="' + event.key + '"]')
      if (choice) { event.preventDefault(); choice.click() }
    }
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
      const buttons = Array.from(body.querySelectorAll<HTMLButtonElement>('.bb-cell:not(:disabled)'))
      if (!buttons.length) return
      event.preventDefault()
      const step = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1
      buttons[Math.max(0, Math.min(buttons.length - 1, buttons.indexOf(document.activeElement as HTMLButtonElement) + step))].focus()
    }
  }, { signal: abort.signal })
  if (entry.code || entry.join) {
    screen = 'join'
    if (entry.code && ROOM_CODE.test(entry.code)) {
      const saved = entry.brainResume ?? savedBrainSession()
      void client.enter(entry.code, joinName, saved?.code === entry.code ? saved.token : undefined)
    }
  }
  render()
  return {
    closeDialog() { if (modal?.open) { modal.close(); return true } return false },
    exitNotice: () => client.session ? 'Kamu akan keluar dari room ' + client.session.code + '.'
      : table && !['lobby', 'result'].includes(table.phase) ? 'Pertandingan ini akan berakhir.' : undefined,
    pauseForExit() { if (table?.pausedAt === null) { table.pause(Date.now()); pausedForExit = true; render() } },
    cancelExit() { if (pausedForExit) table?.resume(Date.now()); pausedForExit = false; render() },
    leave: () => client.leave(),
    async dispose() { abort.abort(); clearInterval(interval); client.dispose(); modal?.close(); root.remove() },
  }
}

function screenOrientationListener(conceal: () => void, signal: AbortSignal) {
  window.screen.orientation?.addEventListener('change', conceal, { signal })
}
