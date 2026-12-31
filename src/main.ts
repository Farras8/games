import './platform/style.css'
import { findGame, games, type GameEntry, type GameView } from './platform/games'
import { initialName, saveDisplayName, saveSound, soundEnabled } from './platform/preferences'
import { storedSession } from './platform/session'
import { BRAIN_BRAWL, COLOR_CLASH, DAPUR, HANGMAN, ROOM_CODE, isDuelGame, type GameId } from './shared/game-catalog'
import { locateColorRoom, savedCardSession } from './games/color-clash/client'
import { resolveRoomGame, savedBrainSession } from './games/brain-brawl/client'
import { savedHangmanSession } from './games/hangman/client'
import { roomClient } from './platform/connection'
import type { Session } from './shared/protocol'
import type { CardSession } from './games/color-clash/protocol'

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const arcade = get('arcade')
const host = get('game-host')
const status = get('catalog-status')
const resumeButton = get<HTMLButtonElement>('resume-room')
const soundButton = get<HTMLButtonElement>('platform-sound')
const routeDialog = get<HTMLDialogElement>('route-dialog')
const profileDialog = get<HTMLDialogElement>('profile-dialog')
type CatalogGame = typeof games[number]
let active: GameView | undefined
let activeUrl: URL | undefined
let coverGuide: HTMLDialogElement | undefined
let returnFocus: HTMLElement | undefined
let catalogScroll = 0
let navigation = 0
let leaving = false

function notice(message = '') {
  status.textContent = message
  status.hidden = !message
}

function syncCatalog() {
  resumeButton.hidden = !storedSession() && !savedCardSession() && !savedBrainSession() && !savedHangmanSession()
  const enabled = soundEnabled()
  soundButton.textContent = enabled ? 'Suara aktif' : 'Suara mati'
  soundButton.setAttribute('aria-pressed', String(enabled))
}

function catalogUrl() {
  const url = new URL(location.href)
  url.searchParams.delete('game')
  url.searchParams.delete('room')
  return url
}

function confirmRoute(title: string, message: string, confirm: string, cancel: string) {
  if (routeDialog.open) return Promise.resolve(false)
  get('route-title').textContent = title
  get('route-message').textContent = message
  get('route-confirm').textContent = confirm
  get('route-cancel').textContent = cancel
  routeDialog.returnValue = 'cancel'
  routeDialog.showModal()
  return new Promise<boolean>(resolve => routeDialog.addEventListener('close', () => {
    resolve(routeDialog.returnValue === 'continue')
  }, { once: true }))
}

async function showCatalog() {
  if (leaving) return
  if (active?.closeDialog()) return
  const view = active
  if (view) {
    const reason = view.exitNotice()
    if (reason) {
      leaving = true
      view.pauseForExit()
      const confirmed = await confirmRoute('Kembali ke katalog?', reason, 'Kembali ke katalog', 'Tetap di sini')
      leaving = false
      if (!confirmed) { view.cancelExit(); return }
    }
    leaving = true
    await view.leave()
    await view.dispose()
    active = undefined
    activeUrl = undefined
    leaving = false
  }
  navigation += 1
  history.replaceState(null, '', catalogUrl())
  host.hidden = true
  arcade.hidden = false
  document.title = 'Duo Arcade'
  notice()
  syncCatalog()
  window.scrollTo(0, catalogScroll)
  const focus = returnFocus?.isConnected && !returnFocus.hidden ? returnFocus : get('catalog-title')
  focus?.focus({ preventScroll: true })
}

async function startGame(game: CatalogGame, entry: GameEntry = {}, update = true) {
  if (active || leaving) return
  const request = ++navigation
  const source = document.activeElement
  if (source instanceof HTMLElement && source !== document.body) returnFocus = source
  notice('Memuat ' + game.title + '…')
  try {
    const module = await game.prepare()
    if (request !== navigation) return
    const url = catalogUrl()
    if (entry.code) {
      url.searchParams.set('room', entry.code)
      if (!isDuelGame(game.id)) url.searchParams.set('game', game.slug)
    }
    else if (!entry.join) url.searchParams.set('game', game.slug)
    if (entry.carryRoom || !update) history.replaceState(null, '', url)
    else history.pushState(null, '', url)
    activeUrl = new URL(location.href)
    if (!arcade.hidden) catalogScroll = window.scrollY
    arcade.hidden = true
    host.hidden = false
    active = module.mount(host, { ...entry, changeGame: (id, resume, migrating) => void changeOnlineGame(id, resume, migrating) }, () => void showCatalog())
    document.title = game.title + ' · Duo Arcade'
    host.tabIndex = -1
    host.focus({ preventScroll: true })
  } catch (error) {
    if (request !== navigation) return
    console.error('Gagal membuka game', error)
    host.replaceChildren()
    host.hidden = true
    arcade.hidden = false
    history.replaceState(null, '', catalogUrl())
    notice('Game belum bisa dibuka. Pilih Mainkan lagi untuk mencoba ulang.')
  }
}

async function changeOnlineGame(id: GameId, resume?: Session, migrating?: CardSession) {
  const game = findGame(id)
  const view = active
  if (!game || !view || leaving) return
  const previous = roomClient.session ?? storedSession()
  const fromDuel = previous ? { code: previous.code, token: previous.token, seat: previous.player } : undefined
  const cardResume = id === COLOR_CLASH ? migrating ?? fromDuel : undefined
  const brainResume = id === BRAIN_BRAWL ? migrating ?? fromDuel : undefined
  const hangmanResume = id === HANGMAN ? migrating ?? fromDuel : undefined
  leaving = true
  await view.dispose()
  if ((cardResume || brainResume || hangmanResume) && !migrating) roomClient.end('')
  active = undefined
  leaving = false
  await startGame(game, { carryRoom: true, code: resume?.code ?? migrating?.code ?? previous?.code, cardResume, brainResume, hangmanResume, resume }, false)
}

async function showGameGuide(game: CatalogGame) {
  if (coverGuide?.open || active) return
  const request = ++navigation
  try {
    const module = await game.guide()
    if (request !== navigation || active) return
    notice()
    coverGuide = module.showGuide(get('guide-host'))
  } catch {
    if (request === navigation) notice('Panduan gagal dimuat. Coba buka lagi.')
  }
}

async function launchRoom(code: string | undefined, update = true, hint?: GameId) {
  const fallback = findGame(DAPUR)!
  const request = ++navigation
  let actual = hint
  if (code && ROOM_CODE.test(code)) {
    notice('Mencari room…')
    const found = await resolveRoomGame(code)
    if (found) actual = found
    else if (found === undefined && !actual) {
      if (code === savedCardSession()?.code || await locateColorRoom(code)) actual = COLOR_CLASH
    }
  }
  if (request !== navigation || active) return
  const brain = savedBrainSession()
  const card = savedCardSession()
  const hangman = savedHangmanSession()
  const stored = storedSession()
  if (actual === HANGMAN || !actual && code && code === hangman?.code) {
    const hangmanResume = code && code === stored?.code ? { code, token: stored.token, seat: stored.player }
      : [hangman, brain, card].find(session => code && code === session?.code)
    if (hangmanResume && code === stored?.code) roomClient.end('')
    void startGame(findGame(HANGMAN)!, { code, join: true, hangmanResume }, update)
    return
  }
  if (actual === BRAIN_BRAWL || !actual && code && code === brain?.code) {
    const brainResume = code === stored?.code && stored ? { code: stored.code, token: stored.token, seat: stored.player }
      : [card, hangman].find(session => code && code === session?.code)
    if (brainResume && code === stored?.code) roomClient.end('')
    void startGame(findGame(BRAIN_BRAWL)!, { code, join: true, brainResume }, update)
    return
  }
  if (actual === COLOR_CLASH || !actual && code && code === card?.code) {
    const migrating = storedSession()
    const cardResume = migrating && migrating.code === code
      ? { code, token: migrating.token, seat: migrating.player } : [brain, hangman].find(session => code && code === session?.code)
    if (migrating && migrating.code === code) roomClient.end('')
    void startGame(findGame(COLOR_CLASH)!, { code, join: true, cardResume }, update)
    return
  }
  const saved = storedSession()
  if (saved && code && code !== saved.code) {
    void confirmRoute(
      'Sudah punya room',
      'Kursimu di room ' + saved.code + ' masih bisa dipulihkan.',
      'Keluar dan gabung',
      'Tetap di room ini',
    ).then(leave => {
      if (leave) void startGame(fallback, { code, join: true, replace: saved }, update)
      else void startGame(fallback, { resume: saved, code: saved.code }, update)
    })
  } else void startGame(fallback, { code, join: true, resume: code && code === saved?.code ? saved : undefined }, update)
}

function addCard(game: CatalogGame) {
  const card = document.createElement('article')
  card.className = 'game-card'
  card.dataset.category = game.categories.split(' · ')[0]
  card.setAttribute('aria-labelledby', game.id + '-title')
  const cover = document.createElement('div')
  cover.className = 'game-cover ' + game.coverClass
  cover.setAttribute('aria-hidden', 'true')
  const content = document.createElement('div')
  content.className = 'game-card-content'
  const category = document.createElement('p')
  category.className = 'game-category'
  category.textContent = game.categories
  const title = document.createElement('h2')
  title.id = game.id + '-title'
  title.textContent = game.title
  const description = document.createElement('p')
  description.className = 'game-description'
  description.textContent = game.description
  const modes = document.createElement('p')
  modes.className = 'game-modes'
  modes.textContent = game.modes.join(' · ')
  const buttons = document.createElement('div')
  buttons.className = 'game-card-actions'
  const play = document.createElement('button')
  play.className = 'arcade-button'
  play.type = 'button'
  play.textContent = 'Mainkan'
  play.setAttribute('aria-label', 'Mainkan ' + game.title)
  play.addEventListener('click', () => void startGame(game))
  const help = document.createElement('button')
  help.className = 'arcade-button secondary'
  help.type = 'button'
  help.textContent = 'Panduan'
  help.setAttribute('aria-label', 'Panduan ' + game.title)
  help.setAttribute('aria-haspopup', 'dialog')
  help.addEventListener('click', () => void showGameGuide(game))
  buttons.append(play, help)
  content.append(category, title, description, modes, buttons)
  card.append(cover, content)
  get('game-cards').append(card)
}

function readRoute() {
  const query = new URLSearchParams(location.search)
  if (query.has('room')) {
    void launchRoom(query.get('room')?.trim().toUpperCase(), false, findGame(query.get('game'))?.id)
    return
  }
  if (!query.has('game')) return
  const game = findGame(query.get('game'))
  if (game) void startGame(game, {}, false)
  else {
    notice('Game ini belum tersedia. Pilih game dari katalog.')
    get('catalog-title').focus()
  }
}

games.forEach(addCard)
if (games.length >= 4) {
  const list = get('game-cards')
  const filter = document.createElement('label')
  filter.className = 'catalog-filter'
  filter.textContent = 'Kategori'
  const input = document.createElement('select')
  input.add(new Option('Semua', ''))
  const categories = new Set(games.map(game => game.categories.split(' · ')[0]))
  for (const item of categories) input.add(new Option(item, item))
  input.onchange = () => {
    for (const card of Array.from(list.querySelectorAll<HTMLElement>('.game-card'))) {
      card.hidden = Boolean(input.value && input.value !== card.dataset.category)
    }
  }
  filter.append(input)
  list.before(filter)
}
syncCatalog()
const joinDialog = get<HTMLDialogElement>('join-dialog')
get('join-code').addEventListener('click', () => {
  get('catalog-code-error').hidden = true
  joinDialog.returnValue = 'cancel'
  joinDialog.showModal()
})
get<HTMLFormElement>('catalog-join-form').addEventListener('submit', event => {
  if (event.submitter?.getAttribute('value') !== 'join') return
  const input = get<HTMLInputElement>('catalog-code')
  const code = input.value.trim().toUpperCase()
  input.value = code
  get('catalog-code-error').hidden = ROOM_CODE.test(code)
  if (!ROOM_CODE.test(code)) {
    event.preventDefault()
    input.focus()
  }
})
joinDialog.addEventListener('close', () => {
  if (joinDialog.returnValue === 'join') void launchRoom(get<HTMLInputElement>('catalog-code').value)
})
resumeButton.addEventListener('click', () => {
  const saved = storedSession()
  const color = savedCardSession()
  const brain = savedBrainSession()
  const hangman = savedHangmanSession()
  if (hangman) void launchRoom(hangman.code, true, HANGMAN)
  else if (brain) void launchRoom(brain.code, true, BRAIN_BRAWL)
  else if (color) void launchRoom(color.code, true, COLOR_CLASH)
  else if (saved) void launchRoom(saved.code)
  else syncCatalog()
})
get('arcade-brand').addEventListener('click', event => {
  event.preventDefault()
  void showCatalog()
})
get('platform-help').addEventListener('click', () => get<HTMLDialogElement>('help-dialog').showModal())
soundButton.addEventListener('click', () => { saveSound(!soundEnabled()); syncCatalog() })
get('platform-profile').addEventListener('click', () => {
  for (const player of [1, 2] as const) get<HTMLInputElement>('player-name-' + player).value = initialName(player)
  profileDialog.showModal()
})
get<HTMLFormElement>('profile-form').addEventListener('submit', event => {
  if (event.submitter?.getAttribute('value') !== 'save') return
  const saved = [1, 2].map(player =>
    saveDisplayName(player as 1 | 2, get<HTMLInputElement>('player-name-' + player).value))
  notice(saved.every(Boolean) ? 'Profil tersimpan.' : 'Nama dipakai untuk sesi ini. Penyimpanan perangkat tidak tersedia.')
})
window.addEventListener('popstate', () => {
  const dialog = Array.from(document.querySelectorAll<HTMLDialogElement>('dialog[open]')).pop()
  if (dialog) {
    dialog.close()
    if (activeUrl) history.pushState(null, '', activeUrl)
    return
  }
  if (active && activeUrl) {
    history.pushState(null, '', activeUrl)
    void showCatalog()
  } else {
    navigation += 1
    notice()
    readRoute()
  }
})
readRoute()
