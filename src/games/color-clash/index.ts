import QRCode from 'qrcode'
import type { GameEntry, GameView } from '../../platform/games'
import { findGame, games } from '../../platform/games'
import { initialName } from '../../platform/preferences'
import { BRAIN_BRAWL, HANGMAN, ROOM_CODE, UNO_SLUG, UNO_TITLE, isDuelGame } from '../../shared/game-catalog'
import { CardClient, savedCardSession } from './client'
import { showGuide } from './guide'
import { COLORS, EMOTES, LEVELS, families, labels, nameOf, symbols, teamOf, type Card, type Color, type Seat, type Settings } from './rules'
import type { Action } from './sim'
import { human, Table, type Command, type TableView } from './table'
import './style.css'

function node<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') {
  const element = document.createElement(tag)
  if (text) element.textContent = text
  if (className) element.className = className
  return element
}
function button(label: string, run: () => void, secondary = false) {
  const result = node('button', label, secondary ? 'cc-button cc-soft' : 'cc-button')
  result.type = 'button'
  result.addEventListener('click', run)
  return result
}
function row(...elements: HTMLElement[]) {
  const result = node('div', '', 'cc-row')
  result.append(...elements)
  return result
}
function field(label: string, control: HTMLElement) {
  const wrapper = node('label', '', 'cc-field')
  wrapper.append(node('span', label), control)
  return wrapper
}
function select(label: string, options: [string, string][], value: string, run: (value: string) => void) {
  const input = node('select')
  options.forEach(([id, name]) => input.add(new Option(name, id)))
  input.value = value
  input.onchange = () => run(input.value)
  return field(label, input)
}
function face(card: Card, element: HTMLElement) {
  element.classList.add('cc-card', 'cc-' + (card.color ?? 'neutral'))
  element.dataset.kind = card.kind
  const mark = String(card.number ?? (card.kind === 'reverse' ? '⇄' : symbols[card.kind]))
  const art = node('span', '', 'cc-card-art')
  art.setAttribute('aria-hidden', 'true')
  const suit = card.color ? families[card.color] : undefined
  art.append(
    node('span', mark, 'cc-corner'),
    node('span', suit?.symbol ?? '◆', 'cc-suit'),
    node('strong', mark, 'cc-number'),
    node('span', card.kind === 'number' && suit ? suit.label : labels[card.kind], 'cc-card-caption'),
  )
  element.append(art)
  if (element.tagName !== 'BUTTON') element.setAttribute('role', 'img')
  element.setAttribute('aria-label', nameOf(card))
  return element
}

function cardBackMark() {
  const back = node('span', '', 'cc-card-back')
  back.setAttribute('aria-hidden', 'true')
  return back
}

export function mount(host: HTMLElement, entry: GameEntry, home: () => void): GameView {
  const root = node('main', '', 'cc-root')
  const content = node('div', '', 'cc-content')
  const toast = node('p', '', 'cc-toast')
  toast.setAttribute('role', 'status')
  const sponsor = node('header', '', 'cc-header')
  const brand = node('div')
  brand.append(node('h1', UNO_TITLE))
  const controls = row(button('Katalog', home, true), button('Panduan', openGuide, true))
  sponsor.append(brand, controls)
  root.append(sponsor, toast, content)
  host.replaceChildren(root)

  const lifecycle = new AbortController()
  let dialog: HTMLDialogElement | undefined
  let mode: 'menu' | 'setup' | 'online' | 'table' = 'menu'
  let setup: 'solo' | 'local' = 'solo'
  let table: Table | undefined
  let publishedAt = Date.now()
  let setupCount = 2
  let setupHumans = 2
  let names = [initialName(1), initialName(2), 'Pemain 3', 'Pemain 4']
  let onlineName = initialName(1)
  let onlineCode = entry.code ?? ''
  let shared = ''
  let localMessage = ''
  let rulesOpen = false
  let selected: number | undefined
  let trace = false
  let call = false
  let selectionKey = ''
  let revealed = ''
  let pausedForExit = false
  let muted = false
  let pending = false
  let returnToRoom = false
  let cardBack = 'stars'
  let lastRevision = -1
  let view: TableView | undefined
  let localClock = Date.now()
  let localReal = localClock

  let loadingProposal = ''
  const online = new CardClient(() => {
    if (online.snapshot && lastRevision !== online.snapshot.revision) {
      lastRevision = online.snapshot.revision
      publishedAt = Date.now()
    }
    if (online.session && online.session.code !== shared) {
      shared = online.session.code
      const url = new URL(location.href)
      url.searchParams.set('game', UNO_SLUG)
      url.searchParams.set('room', shared)
      history.replaceState(null, '', url)
    }
    render()
    const proposal = online.snapshot?.proposal
    if (proposal?.stage === 'load' && loadingProposal !== proposal.id) {
      loadingProposal = proposal.id
      const game = findGame(proposal.destination)
      void (game ? game.prepare().then(() => true, () => false) : Promise.resolve(false)).then(success => {
        if (online.snapshot?.proposal?.id === proposal.id) void online.send({ kind: 'switch-loaded', proposal: proposal.id, success })
      })
    }
  }, transfer => entry.changeGame?.(transfer.game, transfer.session),
  session => entry.changeGame?.(BRAIN_BRAWL, undefined, session),
  session => entry.changeGame?.(HANGMAN, undefined, session))
  try { cardBack = sessionStorage.getItem('color-clash-card-back') || 'stars' } catch { /* use the default pattern */ }
  root.dataset.back = cardBack
  const seatName = (id: Seat, from = view) => from?.seats.find(item => item.id === id)?.player?.name ?? 'Kursi ' + id
  const localSeat = () => {
    if (!table || table.mode !== 'local' || table.phase !== 'playing') return table?.host ?? 1
    const decision = table.round?.decision
    return decision && !table.botSeat(decision.by) ? decision.by : undefined
  }
  const privateKey = () => table?.round ? table.roundId + ':' + table.round.step + ':' + localSeat() : ''
  const needsReveal = () => Boolean(table?.mode === 'local' && table.phase === 'playing' && localSeat()
    && !['last', 'jump'].includes(table.round?.decision.kind ?? '') && revealed !== privateKey())
  function applyHold() {
    if (table) table.setPrivateHold(needsReveal() || Boolean(dialog?.open) || pausedForExit || document.hidden, localClock)
  }

  function openGuide() {
    if (dialog?.open) return
    dialog = showGuide(root)
    dialog.addEventListener('close', () => {
      dialog = undefined
      applyHold()
    }, { once: true })
    applyHold()
  }

  function send(command: Command, actor?: Seat) {
    localMessage = ''
    if (mode === 'online') {
      if (pending || !online.connected) return
      pending = true
      void online.send(command).finally(() => { pending = false })
      return
    }
    if (!table) return
    const seat = actor ?? (command.kind === 'action' || command.kind === 'emote' ? localSeat() : table.host)
    if (!seat) return
    // Keep the private screen open for the consequence of a draw by the same player.
    const draw = command.kind === 'action' && command.action.kind === 'draw'
    localMessage = table.command(seat, command, localClock) ?? ''
    if (draw && table.round?.decision.by === seat && !localMessage) revealed = privateKey()
    applyHold()
    render()
  }

  function act(action: Action, actor?: Seat) {
    if (view?.round) send({ kind: 'action', action, step: view.round.step, round: view.roundId }, actor)
  }

  function makeLocal(lesson = false) {
    if (lesson && mode === 'online') returnToRoom = true
    table = new Table(lesson ? 'lesson' : setup)
    table.capacity = lesson ? 2 : setupCount
    const people = lesson || setup === 'solo' ? 1 : Math.min(setupCount, setupHumans)
    for (const id of table.openSeats.slice(0, people)) table.add(id, human(names[id - 1] || 'Pemain ' + id))
    table.command(1, { kind: 'fill' }, localClock)
    mode = 'table'
    revealed = ''
    if (lesson) {
      table.command(1, { kind: 'start' }, localClock)
      table.tick(localClock)
    }
    render()
  }

  function menu() {
    const panel = node('section', '', 'cc-panel cc-start')
    const cards = node('div', '', 'cc-feature')
    cards.setAttribute('aria-hidden', 'true')
    ;(['coral', 'blue', 'mint'] as const).forEach((color, i) =>
      cards.append(face({ id: i, color, kind: 'number', number: [4, 7, 2][i] }, node('div'))))
    const intro = node('div')
    intro.append(node('p', 'Kartu · 2–4 pemain', 'cc-meta'), node('h2', 'Satu kartu lagi.'), node('p', 'Cocokkan warna dan angka. Simpan Jejak untuk giliran yang menentukan.'))
    const start = (type: typeof setup) => {
      setup = type
      mode = 'setup'
      render()
    }
    intro.append(row(button('Main Online', () => { mode = 'online'; render() }),
      button('Main Lokal', () => start('local'), true), button('Solo', () => start('solo'), true),
      button('Belajar', () => makeLocal(true), true)))
    const saved = savedCardSession()
    if (saved) intro.append(button('Pulihkan room ' + saved.code, () => { mode = 'online'; void online.enter(saved.code, undefined, saved) }, true))
    panel.append(intro, cards)
    return panel
  }

  function setupPanel() {
    const panel = node('section', '', 'cc-panel cc-form')
    panel.append(node('h2', setup === 'solo' ? 'Solo melawan bot' : 'Main Lokal'),
      select('Jumlah kursi', [2, 3, 4].map(n => [String(n), String(n)]), String(setupCount), value => {
        setupCount = Number(value)
        setupHumans = Math.min(setupHumans, setupCount)
        render()
      }))
    if (setup === 'local') {
      panel.append(select('Pemain manusia', Array.from({ length: setupCount - 1 }, (_, i) => [String(i + 2), String(i + 2)]),
        String(setupHumans), value => { setupHumans = Number(value); render() }))
    }
    for (let i = 0; i < (setup === 'solo' ? 1 : setupHumans); i++) {
      const input = node('input')
      input.value = names[i]
      input.maxLength = 22
      input.oninput = () => { names[i] = input.value }
      panel.append(field('Nama pemain ' + (i + 1), input))
    }
    panel.append(row(button('Buka meja', () => makeLocal()), button('Kembali', () => { mode = 'menu'; render() }, true)))
    return panel
  }

  function onlinePanel() {
    const panel = node('section', '', 'cc-panel cc-form')
    const name = node('input')
    name.maxLength = 22
    name.value = onlineName
    name.oninput = () => { onlineName = name.value }
    const code = node('input')
    code.maxLength = 6
    code.autocapitalize = 'characters'
    code.autocomplete = 'off'
    code.value = onlineCode
    code.oninput = () => { onlineCode = code.value.trim().toUpperCase(); code.value = onlineCode }
    const form = node('form', '', 'cc-form')
    const join = button('Gabung', () => {}, true)
    join.type = 'submit'
    const create = button('Buat Room', () => void online.enter(undefined, onlineName))
    join.disabled = create.disabled = online.busy
    form.onsubmit = event => {
      event.preventDefault()
      if (!ROOM_CODE.test(onlineCode)) { localMessage = 'Masukkan kode room enam karakter.'; render(); return }
      localMessage = ''
      void online.enter(onlineCode, onlineName)
    }
    form.append(field('Nama panggilan', name), field('Kode undangan', code), row(create, join,
      button('Kembali', () => { mode = 'menu'; localMessage = ''; render() }, true)))
    panel.append(node('h2', 'Main Online'), form)
    return panel
  }

  function rulesPanel(state: TableView) {
    const details = node('details', '', 'cc-rules')
    details.open = rulesOpen
    details.ontoggle = () => { if (details.isConnected) rulesOpen = details.open }
    const update = (rules: Partial<Settings>) => send({ kind: 'rules', rules: { ...state.rules, ...rules } })
    const options = node('div', '', 'cc-options')
    options.append(
      select('Format', [['false', 'Main Cepat'], ['true', 'Championship · 500 poin']], String(state.rules.championship), value => update({ championship: value === 'true' })),
      select('Timer giliran', [0, 15, 20, 30].map(sec => [String(sec), sec ? sec + ' detik' : 'Mati']), String(state.rules.timer),
        value => update({ timer: Number(value) as Settings['timer'] })))
    const flags: [keyof Settings, string, boolean][] = [
      ['teams', 'Team Battle 2v2', state.seats.length === 4], ['stacking', 'Stacking', true],
      ['jumpIn', 'Jump-in', state.mode !== 'local'], ['swap', 'Tukar tangan dengan 7', true],
      ['replacement', 'Bot pengganti saat putus', state.mode === 'online'],
    ]
    for (const [key, label, available] of flags) {
      if (!available) continue
      const control = node('input')
      control.type = 'checkbox'
      control.checked = Boolean(state.rules[key])
      control.onchange = () => update({ [key]: control.checked })
      options.append(field(label, control))
    }
    details.append(node('summary', 'Aturan meja'), options)
    return details
  }

  async function invite(kind: 'copy' | 'share' | 'qr', code: string) {
    const url = new URL(location.href)
    url.searchParams.set('game', UNO_SLUG)
    url.searchParams.set('room', code)
    if (kind === 'share' && navigator.share) {
      try { await navigator.share({ title: 'Main ' + UNO_TITLE, url: url.href }); return } catch { /* keep the invitation available */ }
    }
    if (kind !== 'qr') {
      try { await navigator.clipboard.writeText(url.href); localMessage = 'Tautan disalin.'; render(); return } catch { /* use a selectable link */ }
    }
    if (dialog?.open || lifecycle.signal.aborted) return
    const modal = node('dialog', '', 'cc-dialog arcade-dialog')
    dialog = modal
    modal.setAttribute('aria-label', 'Undangan ' + UNO_TITLE)
    const link = node('input')
    link.readOnly = true
    link.value = url.href
    modal.append(node('h2', 'Undang ke ' + code))
    if (kind === 'qr') {
      const canvas = node('canvas')
      canvas.setAttribute('aria-label', 'QR undangan room ' + code)
      modal.append(canvas)
      void QRCode.toCanvas(canvas, url.href, { width: 208 }).catch(() => canvas.remove())
    }
    modal.append(field('Tautan room', link), button('Tutup', () => modal.close()))
    modal.addEventListener('close', () => { modal.remove(); dialog = undefined }, { once: true })
    root.append(modal)
    modal.showModal()
  }

  function lobby(state: TableView) {
    const panel = node('section', '', 'cc-panel')
    const isOnline = state.mode === 'online'
    const isHost = state.seat === state.host
    const enabled = !isOnline || online.connected
    const code = online.session?.code
    const modeName = state.rules.championship ? 'Championship' : 'Main Cepat'
    const summary = [modeName, state.rules.teams ? 'Team Battle' : 'Individu', state.rules.timer ? state.rules.timer + ' detik' : 'Timer mati']
    panel.append(node('h2', isOnline && code ? 'Room ' + code : 'Atur meja'), node('p', summary.join(' · '), 'cc-meta'))
    if (code) panel.append(row(button('Salin tautan', () => void invite('copy', code), true),
      button('Bagikan', () => void invite('share', code), true), button('Tampilkan QR', () => void invite('qr', code), true)))
    if (isOnline && isHost && enabled) {
      panel.append(select('Jumlah kursi', [2, 3, 4].map(n => [String(n), String(n)]), String(state.seats.length),
        value => send({ kind: 'capacity', count: Number(value) })))
    }
    const list = node('div', '', 'cc-seats')
    for (const { id, player } of state.seats) {
      const item = node('div', '', 'cc-seat-row')
      const status = player?.type === 'bot' ? 'Bot · ' + player.level : !player ? 'Menunggu teman'
        : player.away !== null ? 'Terputus' : isOnline ? (player.ready ? 'Siap' : 'Belum siap') : 'Pemain'
      const title = node('strong', player?.name || 'Kursi ' + id)
      item.append(row(title, node('span', [id === state.host ? 'Host' : '', state.rules.teams ? 'Tim ' + teamOf(id) : '', status].filter(Boolean).join(' · '), 'cc-meta')))
      if (isHost && enabled && player?.type !== 'human') {
        item.append(select('Kursi ' + id, [['', 'Tunggu teman'], ...LEVELS.map(level => [level, 'Bot · ' + level] as [string, string])],
          player?.level ?? '', value => send({ kind: 'seat', seat: id, level: value ? value as typeof LEVELS[number] : null })))
      }
      if (isHost && enabled && state.rules.teams && player) {
        item.append(select('Tukar posisi', [['', 'Pilih kursi'], ...state.seats.filter(other => other.id !== id && other.player)
          .map(other => [String(other.id), seatName(other.id)] as [string, string])], '',
        value => { if (value) send({ kind: 'move-seat', from: id, to: Number(value) as Seat }) }))
      }
      list.append(item)
    }
    panel.append(list)
    if (state.rules.stacking) panel.append(node('p', 'Tantangan Badai dimatikan selama stacking.', 'cc-meta'))
    if (isHost && enabled) {
      panel.append(rulesPanel(state))
      const start = button('Mulai', () => send({ kind: 'start' }))
      const waiting = state.seats.filter(item => !item.player || isOnline && item.player.type === 'human' && (!item.player.ready || item.player.away !== null))
      start.disabled = waiting.length > 0
      const extras = row()
      if (state.seats.some(item => !item.player)) extras.append(button('Isi dengan bot', () => send({ kind: 'fill' }), true))
      if (isOnline && state.seats.length < 4) extras.append(button('Main berempat', () => send({ kind: 'capacity', count: 4 }), true))
      extras.append(start)
      panel.append(extras)
      if (waiting.length) panel.append(node('p', waiting.map(item => item.player ? item.player.name + ' belum siap' : 'Kursi ' + item.id + ' masih kosong').join(' · '), 'cc-meta'))
    }
    if (isOnline && enabled) {
      const player = state.seats.find(item => item.id === state.seat)?.player
      panel.append(button(player?.ready ? 'Batalkan siap' : 'Siap', () => send({ kind: 'ready' }), Boolean(player?.ready)))
      if (state.seat === state.host && state.seats.filter(item => item.player?.type === 'human').length === 1 && !player?.ready) {
        panel.append(button('Latihan sambil menunggu', () => makeLocal(true), true))
      }
    }
    panel.append(select('Motif belakang kartu', [['stars', 'Rasi'], ['wave', 'Gelombang'], ['grid', 'Kotak']], cardBack, value => {
      cardBack = value
      root.dataset.back = value
      try { sessionStorage.setItem('color-clash-card-back', value) } catch { /* keep the preference in memory */ }
    }))
    panel.append(button(isOnline ? 'Keluar dari room' : 'Kembali', leaveTable, true))
    if (isOnline && enabled) panel.append(switchPanel(state))
    if (state.history.length) panel.append(historyPanel(state))
    return panel
  }

  function leaveTable() {
    if (mode === 'online') void online.leave().then(() => {
      shared = ''
      lastRevision = -1
      clearRoomLink()
      render()
    })
    else {
      table = undefined
      mode = returnToRoom ? 'online' : 'menu'
      returnToRoom = false
      render()
    }
  }

  function clearRoomLink() {
    const url = new URL(location.href)
    url.searchParams.delete('room')
    url.searchParams.set('game', UNO_SLUG)
    history.replaceState(null, '', url)
  }

  function historyPanel(state: TableView) {
    const details = node('details', '', 'cc-rules')
    details.append(node('summary', 'Riwayat sesi'))
    const items = node('ol')
    for (const item of state.history) items.append(node('li', item.winner + ' · ' + item.points + ' poin · ' + item.names.join(', ')))
    details.append(items)
    return details
  }

  function switchPanel(state: TableView) {
    const proposal = online.snapshot?.proposal
    const wrap = node('div', '', 'cc-switch')
    if (proposal) {
      const title = findGame(proposal.destination)?.title ?? proposal.destination
      const owner = state.seat === proposal.by
      wrap.append(node('p', proposal.stage === 'load' ? 'Memuat ' + title + '…' : owner
        ? 'Menunggu persetujuan untuk pindah ke ' + title : seatName(proposal.by) + ' mengajak pindah ke ' + title))
      const reply = (response: 'accept' | 'decline' | 'cancel') => () => send({ kind: 'switch-reply', proposal: proposal.id, response })
      if (owner) wrap.append(button('Batalkan', reply('cancel'), true))
      else if (proposal.stage === 'confirm') wrap.append(row(button('Setuju', reply('accept')), button('Tetap di sini', reply('decline'), true)))
    } else {
      const tooMany = state.seats.filter(item => item.player?.type === 'human').length > 2
      if (tooMany) wrap.append(node('p', 'Dapur Ombak dan Smash Rush mendukung dua pemain.', 'cc-meta'))
      const choices = node('details')
      choices.append(node('summary', 'Ganti game'), row(...games.flatMap(game => {
        const id = game.id
        return id === BRAIN_BRAWL || id === HANGMAN || !tooMany && isDuelGame(id) ? [button(game.title, () => send({ kind: 'switch', destination: id }), true)] : []
      })))
      wrap.append(choices)
    }
    return wrap
  }

  function resultPanel(state: TableView) {
    const result = state.round?.result
    const winner = result?.team ? 'Tim ' + result.team : result?.winner ? seatName(result.winner, state) : 'Seri'
    const pane = node('section', '', 'cc-panel cc-result')
    const title = result?.winner ? winner + ' menang' : winner
    pane.append(node('p', 'Ronde ' + state.roundNumber, 'cc-meta'), node('h2', title), node('p', (result?.points ?? 0) + ' poin ronde'))
    const points = node('div', '', 'cc-seats')
    state.seats.forEach(({ id }, index) => {
      points.append(row(node('strong', seatName(id)), node('span', (result?.counts[index] ?? 0) + ' kartu · ' + (result?.values[index] ?? 0) + ' nilai', 'cc-meta')))
    })
    if (state.rules.championship) {
      points.append(node('p', state.rules.teams ? 'Tim 1 · ' + state.scores[0] + '   |   Tim 2 · ' + state.scores[1]
        : state.seats.map(({ id }) => seatName(id) + ' · ' + state.scores[id - 1]).join('   |   '), 'cc-meta'))
    }
    const actions = row()
    const isOnline = state.mode === 'online'
    const forward = state.phase === 'round' ? 'next' : 'again'
    if (state.mode === 'lesson') actions.append(button('Ulangi latihan', () => makeLocal(true)))
    else {
      const voted = state.seat != null && state.votes.includes(state.seat)
      const next = button(voted ? 'Menunggu pemain lain' : forward === 'next' ? 'Lanjut ronde' : 'Main lagi', () => send({ kind: forward }))
      next.disabled = voted || (isOnline && !online.connected)
      actions.append(next)
      if (state.seat === state.host) actions.append(button('Atur meja', () => send({ kind: 'lobby' }), true))
      actions.append(button('Unduh hasil', () => {
        if (dialog?.open) return
        const modal = node('dialog', '', 'cc-dialog arcade-dialog')
        dialog = modal
        modal.setAttribute('aria-label', 'Unduh hasil')
        const showNames = node('input')
        showNames.type = 'checkbox'
        const anonymous = result?.team ? 'Tim ' + result.team + ' menang' : result?.winner ? 'Kursi ' + result.winner + ' menang' : 'Seri'
        modal.append(node('h2', 'Unduh hasil'), field('Sertakan nama pemain', showNames),
          row(button('Unduh PNG', () => {
            downloadResult(showNames.checked ? title : anonymous, result?.points ?? 0,
              showNames.checked ? state.seats.map(item => seatName(item.id)) : [])
            modal.close()
          }), button('Tutup', () => modal.close(), true)))
        modal.addEventListener('close', () => { modal.remove(); dialog = undefined }, { once: true })
        root.append(modal)
        modal.showModal()
      }, true))
    }
    actions.append(button(isOnline ? 'Keluar dari room' : 'Kembali', leaveTable, true))
    pane.append(points, actions)
    if (isOnline && state.phase === 'result' && online.connected) pane.append(switchPanel(state))
    if (state.history.length) pane.append(historyPanel(state))
    return pane
  }

  function downloadResult(title: string, points: number, names: string[]) {
    const canvas = node('canvas')
    canvas.width = 900
    canvas.height = 480
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = '#0d1730'
    ctx.fillRect(0, 0, 900, 480)
    ctx.strokeStyle = '#6fdfba'
    ctx.lineWidth = 3
    ctx.strokeRect(30, 30, 840, 420)
    ctx.fillStyle = '#6fdfba'
    ctx.font = '600 30px system-ui'
    ctx.fillText(UNO_TITLE, 72, 105)
    ctx.fillStyle = '#fff7df'
    ctx.font = '700 58px system-ui'
    ctx.fillText(title, 72, 206, 760)
    ctx.font = '28px system-ui'
    ctx.fillText(points + ' poin ronde', 72, 274)
    if (names.length) ctx.fillText(names.join('  ·  '), 72, 364, 750)
    const link = node('a')
    link.href = canvas.toDataURL('image/png')
    link.download = 'uno-hasil.png'
    link.click()
  }

  function clock(end: number, time: number) {
    const element = node('strong', '', 'cc-clock')
    element.dataset.end = String(end)
    element.dataset.time = String(time)
    element.dataset.at = String(mode === 'online' ? publishedAt : Date.now())
    return element
  }

  function updateClocks() {
    for (const el of Array.from(root.querySelectorAll<HTMLElement>('[data-end]'))) {
      const time = mode === 'online' ? Number(el.dataset.time) + Date.now() - Number(el.dataset.at) : localClock
      const seconds = String(Math.max(0, Math.ceil((Number(el.dataset.end) - time) / 1000)))
      if (el.textContent !== seconds) el.textContent = seconds
    }
  }

  function board(state: TableView) {
    const round = state.round!
    const mine = state.seat
    const enabled = !state.paused && !state.blocked && (state.mode !== 'online' || online.connected)
    const isMine = mine === round.turn
    const stage = node('div', '', 'cc-stage')
    const sky = node('section', '', 'cc-board')
    const opponents = node('div', '', 'cc-opponents')
    const seating = state.seats.filter(item => item.player)
    const origin = seating.findIndex(item => item.id === mine)
    const ordered = origin < 0 ? seating : [...seating.slice(origin + 1), ...seating.slice(0, origin)]
    for (const item of ordered) {
      const count = round.counts.find(entry => entry.seat === item.id)?.count ?? 0
      const opponent = node('div', '', 'cc-opponent' + (round.turn === item.id ? ' cc-active' : ''))
      const live = item.player
      const indicator = live?.away != null ? (live.substitute ? 'Bot pengganti' : 'Terputus') : live?.type === 'bot' ? 'Bot' : ''
      const names = row(node('strong', seatName(item.id)), node('span', indicator, 'cc-meta'))
      if (!muted && item.emote) names.append(node('span', item.emote, 'cc-emote'))
      const backs = node('div', '', 'cc-backs')
      for (let i = 0; i < Math.min(count, 5); i++) backs.append(cardBackMark())
      backs.setAttribute('aria-hidden', 'true')
      opponent.append(names, backs, node('span', count + ' kartu' + (state.rules.teams ? ' · Tim ' + teamOf(item.id) : ''), 'cc-meta'))
      opponents.append(opponent)
    }
    sky.append(opponents)
    const center = node('div', '', 'cc-center')
    const phaseName = state.resumeAt ? 'Bersiap lanjut' : state.paused ? 'Dijeda' : state.blocked ? 'Menunggu sambungan' : round.kind === 'last'
      ? 'Panggilan terakhir' : round.kind === 'jump' ? 'Kesempatan menyela' : isMine ? 'Giliran kamu' : 'Giliran ' + seatName(round.turn)
    const turn = row(node('strong', phaseName), node('span', round.direction === 1 ? '↻' : '↺'), node('span', '→ ' + seatName(round.next), 'cc-meta'))
    turn.setAttribute('aria-live', 'polite')
    if (state.resumeAt) turn.append(clock(state.resumeAt, state.time))
    else if (round.deadline !== null && enabled) turn.append(clock(round.deadline, state.time))
    const draw = button('', () => act({ kind: 'draw' }), true)
    draw.classList.add('cc-draw')
    draw.append(cardBackMark(), node('span', 'Ambil · ' + round.pile, 'cc-draw-label'))
    draw.disabled = !(enabled && isMine && round.kind === 'turn' && round.drawn === undefined && !needsReveal())
    const color = families[round.color]
    const colorRow = row(node('span', color.symbol + ' ' + color.label, 'cc-chip cc-' + round.color))
    if (round.trace) colorRow.append(node('span', 'Jejak · ' + families[round.trace].label, 'cc-chip cc-trace'))
    const discard = node('div', '', 'cc-discard')
    discard.append(face(round.top, node('div')), node('span', 'Kartu aktif', 'cc-draw-label'))
    const piles = node('div', '', 'cc-piles')
    piles.append(draw, discard)
    center.append(turn, piles, colorRow)
    sky.append(center)
    const log = round.log.at(-1)
    if (log) sky.append(node('p', (log.seat ? seatName(log.seat) + ' ' : '') + log.text, 'cc-event'))
    stage.append(sky)

    const hand = node('section', '', 'cc-hand-area')
    if (state.mode === 'lesson') {
      const hint = round.kind === 'last' ? 'Tekan Terakhir! sebelum lawan menangkap.' : round.kind === 'storm'
        ? 'Badai memberi lawan pilihan menerima atau menantang. Lihat hasilnya di meja.'
        : round.hand.length === 3 ? 'Ketuk Biru 4, lalu Mainkan. Angkanya cocok dengan Koral 4.'
        : round.hand.length === 2 ? 'Pilih Koral 8, aktifkan Jejak, lalu tekan Terakhir! dan Mainkan.'
        : 'Mainkan Badai dan pilih warna untuk menutup ronde.'
      hand.append(row(node('p', hint, 'cc-meta'), button('Ulangi latihan', () => makeLocal(true), true), button('Lewati', leaveTable, true)))
    }
    if (needsReveal() && enabled) {
      hand.append(node('h3', 'Serahkan ke ' + (mine ? seatName(mine) : 'pemain berikutnya')),
        button('Lihat kartuku', () => { revealed = privateKey(); applyHold(); render() }))
    } else if (enabled && round.kind === 'last') {
      hand.append(node('p', seatName(round.turn) + ' punya satu kartu.'))
      const actions = row()
      if (isMine || state.mode === 'local' && table?.humans.includes(round.turn)) actions.append(button('Terakhir!', () => act({ kind: 'call' }, round.turn)))
      if (mine && !isMine && state.mode !== 'local') actions.append(button('Tangkap', () => act({ kind: 'catch' }), true))
      if (state.mode === 'local') {
        const catcher = table?.humans.find(id => id !== round.turn)
        if (catcher) actions.append(button('Tangkap', () => act({ kind: 'catch' }, catcher), true))
      }
      hand.append(actions)
    } else if (enabled && isMine && round.kind === 'storm') {
      hand.append(node('p', 'Badai diarahkan ke kursimu.'), row(button('Ambil 4', () => act({ kind: 'accept' })),
        button('Tantang', () => act({ kind: 'challenge' }), true)))
    } else if (enabled && isMine && round.kind === 'swap') {
      hand.append(node('p', 'Tukar tangan dengan pemain lain?'), row(...round.targets.map(target => button(
        seatName(target) + ' · ' + (round.counts.find(item => item.seat === target)?.count ?? 0) + ' kartu',
        () => act({ kind: 'swap', target }))), button('Lewati', () => act({ kind: 'pass' }), true)))
    }
    if (!needsReveal() && mine && (state.mode !== 'local' || (round.kind !== 'last' && !state.paused && !state.blocked))) {
      const owner = state.seats.find(item => item.id === mine)
      const handBar = row(node('strong', 'Kartumu · ' + round.hand.length))
      if (state.rules.teams) handBar.append(node('span', 'Tim ' + teamOf(mine), 'cc-meta'))
      if (!muted && owner?.emote) handBar.append(node('span', owner.emote, 'cc-emote'))
      hand.append(handBar)
      const cards = node('div', '', 'cc-hand')
      cards.setAttribute('aria-label', 'Kartumu')
      for (const card of round.hand) {
        const choice = round.choices.find(item => item.card === card.id)
        const tile = button('', () => chooseCard(card), true)
        face(card, tile)
        tile.dataset.card = String(card.id)
        tile.setAttribute('aria-pressed', String(selected === card.id))
        if (choice && enabled) tile.classList.add(choice.trace ? 'cc-trace-card' : 'cc-playable')
        if (selected === card.id) tile.classList.add('cc-picked')
        cards.append(tile)
      }
      hand.append(cards)
      const chosen = round.hand.find(card => card.id === selected)
      const choice = round.choices.find(item => item.card === selected)
      const actions = row()
      if (enabled && isMine && round.kind === 'stack') actions.append(button('Ambil ' + round.debt, () => act({ kind: 'accept' })))
      if (enabled && isMine && round.kind === 'turn' && round.drawn !== undefined) actions.append(button('Simpan kartu', () => act({ kind: 'keep' }), true))
      if (enabled && round.choices.some(item => item.trace)) {
        const toggle = button(trace ? 'Jejak aktif' : 'Pakai Jejak', () => { trace = !trace; render(true) }, true)
        toggle.setAttribute('aria-pressed', String(trace))
        actions.append(toggle)
      }
      if (enabled && round.hand.length === 2 && round.choices.length) {
        const toggle = button(call ? 'Terakhir! aktif' : 'Terakhir!', () => { call = !call; render(true) }, true)
        toggle.setAttribute('aria-pressed', String(call))
        actions.append(toggle)
      }
      if (chosen) {
        const play = button('Mainkan ' + nameOf(chosen), playCard)
        play.disabled = !(enabled && choice && (!choice.trace || trace))
        actions.append(play)
      }
      hand.append(actions)
    }
    stage.append(hand)
    const pause = button(state.paused ? 'Lanjut' : 'Jeda', () => send({ kind: state.paused ? 'resume' : 'pause' }), true)
    pause.disabled = Boolean(state.resumeAt || state.blocked)
    const footer = row(pause)
    if (state.pauseVotes.length) footer.append(node('span', state.pauseVotes.length + ' setuju ' + (state.paused ? 'lanjut' : 'jeda'), 'cc-meta'))
    if (state.mode !== 'lesson') {
      for (const [index, emote] of EMOTES.entries()) {
        const reaction = button(emote, () => send({ kind: 'emote', index }), true)
        reaction.setAttribute('aria-label', 'Kirim emote ' + emote)
        footer.append(reaction)
      }
      footer.append(button(muted ? 'Tampilkan emote' : 'Bisukan emote', () => { muted = !muted; render() }, true))
    }
    stage.append(footer)
    return stage
  }

  function chooseCard(card: Card) {
    if (selected === card.id) playCard()
    else { selected = card.id; render(true) }
  }

  function playCard() {
    const round = view?.round
    const card = round?.hand.find(item => item.id === selected)
    const choice = round?.choices.find(item => item.card === selected)
    if (!round || !card || !choice || choice.trace && !trace || needsReveal() || view?.paused || view?.blocked || dialog?.open) return
    if (card.color) act({ kind: 'play', card: card.id, trace: choice.trace, call })
    else {
      const modal = node('dialog', '', 'cc-dialog arcade-dialog')
      dialog = modal
      modal.setAttribute('aria-label', 'Pilih warna aktif')
      const routes = row(...COLORS.map(color => {
        const family = families[color]
        const choiceButton = button(family.symbol + ' ' + family.label, () => {
          modal.close()
          if (view?.round?.step === round.step && view.roundId === roundId) act({ kind: 'play', card: card.id, color, call })
        })
        choiceButton.classList.add('cc-' + color, 'cc-pick-color')
        return choiceButton
      }))
      const roundId = view?.roundId
      modal.append(node('h2', 'Pilih warna aktif'), routes, button('Batal', () => modal.close(), true))
      modal.addEventListener('close', () => { modal.remove(); dialog = undefined }, { once: true })
      root.append(modal)
      modal.showModal()
    }
  }

  function render(preserve = false) {
    if (lifecycle.signal.aborted) return
    const handScroll = content.querySelector('.cc-hand')?.scrollLeft ?? 0
    const focused = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.card : undefined
    const privateView = table?.mode === 'local' && table.phase === 'playing'
      && (needsReveal() || table.round?.decision.kind === 'last' || table.paused || document.hidden || pausedForExit)
    view = mode === 'online' ? online.snapshot : table?.view(privateView ? undefined : localSeat(), localClock)
    const key = [mode, view?.roundId, view?.round?.step, view?.seat].join(':')
    if (key !== selectionKey) {
      selectionKey = key
      selected = undefined
      trace = false
      call = false
    }
    const message = localMessage || (mode === 'online' && online.message) || view?.notice || ''
    if (toast.textContent !== message) toast.textContent = message
    toast.hidden = !message
    if (mode === 'menu') content.replaceChildren(menu())
    else if (mode === 'setup') content.replaceChildren(setupPanel())
    else if (!view) content.replaceChildren(onlinePanel())
    else if (needsReveal() && !view.paused && table?.round) {
      const id = localSeat()
      const panel = node('section', '', 'cc-panel cc-result')
      panel.append(node('h2', 'Serahkan ke ' + (id ? seatName(id) : 'pemain berikutnya')),
        button('Lihat kartuku', () => { revealed = privateKey(); applyHold(); render() }))
      content.replaceChildren(panel)
    } else if (view.phase === 'lobby') content.replaceChildren(lobby(view))
    else if (view.phase === 'countdown') {
      const panel = node('section', '', 'cc-panel cc-result')
      panel.append(node('h2', 'Siapkan kartumu'), clock(view.countdown, view.time))
      content.replaceChildren(panel)
    } else if (view.phase === 'playing' && view.round) content.replaceChildren(board(view))
    else content.replaceChildren(resultPanel(view))
    updateClocks()
    const newHand = content.querySelector('.cc-hand')
    if (newHand) newHand.scrollLeft = handScroll
    if (preserve && focused) content.querySelector<HTMLElement>('[data-card="' + focused + '"]')?.focus({ preventScroll: true })
  }

  root.addEventListener('keydown', event => {
    if (dialog?.open || !view?.round || view.phase !== 'playing' || needsReveal()
      || (event.target as HTMLElement).matches('input,select,textarea')) return
    const key = event.key.toLowerCase()
    const hand = view.round.hand
    if (key === 'arrowleft' || key === 'arrowright') {
      if (!hand.length) return
      event.preventDefault()
      const index = hand.findIndex(card => card.id === selected)
      selected = hand[Math.max(0, Math.min(hand.length - 1, index + (key === 'arrowleft' ? -1 : 1)))].id
      render()
      content.querySelector<HTMLElement>('[data-card="' + selected + '"]')?.focus()
    } else if (key === 'a') act({ kind: 'draw' })
    else if (key === 'j') { trace = !trace; render(true) }
    else if (key === 't') { call = !call; render(true) }
    else if (key === 'enter' && !(event.target as HTMLElement).closest('button')) { event.preventDefault(); playCard() }
  }, { signal: lifecycle.signal })

  const conceal = () => {
    if (table?.mode !== 'local') return
    revealed = ''
    dialog?.close()
    dialog = undefined
    applyHold()
    render()
  }
  document.addEventListener('visibilitychange', conceal, { signal: lifecycle.signal })
  screen.orientation?.addEventListener('change', conceal, { signal: lifecycle.signal })
  const timer = setInterval(() => {
    const now = Date.now()
    localClock += now - localReal
    localReal = now
    if (table && mode === 'table') {
      applyHold()
      if (table.tick(localClock)) {
        applyHold()
        render()
      }
    }
    updateClocks()
  }, 100)

  if (entry.code || entry.join) {
    mode = 'online'
    const saved = entry.cardResume ?? savedCardSession()
    if (entry.code && saved?.code === entry.code) void online.enter(saved.code, undefined, saved)
    else if (entry.code && ROOM_CODE.test(entry.code)) void online.enter(entry.code, onlineName)
  }
  render()
  return {
    closeDialog() { if (!dialog?.open) return false; dialog.close(); return true },
    exitNotice: () => online.session ? 'Kamu akan meninggalkan room ' + online.session.code + '.'
      : table?.phase === 'playing' ? 'Ronde ini akan berakhir.' : undefined,
    pauseForExit() { pausedForExit = true; applyHold(); if (table?.mode === 'local') render() },
    cancelExit() { pausedForExit = false; applyHold(); render() },
    leave: async () => { if (online.session) await online.leave() },
    dispose: async () => {
      lifecycle.abort()
      clearInterval(timer)
      online.dispose()
      dialog?.close()
      root.remove()
    },
  }
}
