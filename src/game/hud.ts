import { score } from '../sim/kitchen'
import { result } from '../sim/match'
import type { Dish, MatchState, PlayerId } from '../sim/model'
import { DISHES, HZ, ITEMS, MENU, PLAYERS, ROUND_TICKS } from '../sim/rules'
import { waveAt } from '../sim/wave'
import { comboFor, dashEnabled, roundLimit, servedCount } from '../sim/expansion'
import { mapWave } from '../sim/hazards'
import { CHAOS, MAPS, POWERS, playerName, type Profile } from '../sim/catalog'
import type { Series } from '../sim/series'
import { GameGuide } from './guide'
import { crackPhase, hasUltimate, isFever, sabotageIcon, voyageMenu } from '../sim/voyage'
import { campaignActive, campaignStatus } from '../sim/voyage-campaign'
import { saveVoyageLevel } from './voyage-log'
import { memoryIcons, PARTY_GAMES, partyPattern, readerFor } from '../sim/party'

type MenuAction = { label: string, run: () => void }

export type HudActions = {
  ready: (player: PlayerId) => void
  togglePause: () => void
  toggleSound: () => void
  openGuide: () => void
}

function byId<T extends HTMLElement = HTMLElement>(id: string) {
  const element = document.getElementById(id)
  if (!element) throw new Error('Missing HUD element: ' + id)
  return element as T
}

function setText(element: HTMLElement, text: string) {
  if (element.textContent !== text) element.textContent = text
}

export class Hud {
  readonly ready = { 1: byId<HTMLButtonElement>('ready-1'), 2: byId<HTMLButtonElement>('ready-2') }
  readonly pause = byId<HTMLButtonElement>('pause')
  readonly sound = byId<HTMLButtonElement>('sound')
  readonly guide = byId<HTMLDialogElement>('play-guide')
  readonly guidebook: GameGuide
  private readonly score = { 1: byId('score-1'), 2: byId('score-2') }
  private readonly held = { 1: byId('held-1'), 2: byId('held-2') }
  private readonly timer = byId('timer')
  private readonly wave = byId('wave')
  private readonly round = byId('round-label')
  private readonly priority = byId('priority')
  private readonly status = byId('match-status')
  private readonly curtain = byId('curtain')
  private readonly dialog = byId('status-dialog')
  private readonly title = this.dialog.querySelector('h2')!
  private readonly mark = this.dialog.querySelector<HTMLElement>('.dialog-mark')!
  private readonly description = byId('status-message')
  private readonly actions = byId('dialog-actions')
  private readonly orders = {} as Record<Dish, { ticket: HTMLElement, points: HTMLElement }>
  private savedCampaign?: MatchState
  private campaignStored = true

  constructor(actions: HudActions, signal: AbortSignal) {
    this.ready[1].addEventListener('click', () => actions.ready(1), { signal })
    this.ready[2].addEventListener('click', () => actions.ready(2), { signal })
    this.pause.addEventListener('click', actions.togglePause, { signal })
    this.sound.addEventListener('click', actions.toggleSound, { signal })
    byId('open-guide').addEventListener('click', actions.openGuide, { signal })
    this.guidebook = new GameGuide(this.guide, signal)
    const list = byId('orders')
    list.replaceChildren()
    for (const dish of Object.keys(MENU) as Dish[]) {
      const ticket = document.createElement('li')
      const icon = document.createElement('span')
      const recipe = document.createElement('div')
      const title = document.createElement('strong')
      const route = document.createElement('small')
      const points = document.createElement('b')
      ticket.className = 'ticket'
      icon.className = 'food-icon'
      icon.setAttribute('aria-hidden', 'true')
      icon.textContent = ITEMS[dish].icon
      title.textContent = MENU[dish].name
      route.textContent = MENU[dish].route
      points.className = 'ticket-points'
      points.textContent = '+' + MENU[dish].points
      recipe.append(title, route)
      ticket.append(icon, recipe, points)
      list.append(ticket)
      this.orders[dish] = { ticket, points }
    }
  }

  showReady(ready: Record<PlayerId, boolean>, touch = false) {
    for (const player of PLAYERS) {
      const button = this.ready[player]
      button.hidden = false
      button.setAttribute('aria-pressed', String(ready[player]))
      setText(button, ready[player] ? 'Koki ' + player + ' sudah siap ✓' : 'Koki ' + player + ' siap')
    }
    const message = touch ? 'Ketuk Siap di sisi masing-masing.'
      : ready[1] ? 'Koki 2, tekan K untuk siap.' : ready[2] ? 'Koki 1, tekan E untuk siap.'
      : 'Tekan E dan K untuk siap.'
    this.showDialog('Siap, Koki?', message, '⚓︎')
    this.pause.disabled = true
  }

  setSound(enabled: boolean) {
    this.sound.setAttribute('aria-pressed', String(enabled))
    setText(this.sound, enabled ? 'Suara aktif' : 'Suara mati')
  }

  setOnline(player?: PlayerId) {
    for (const id of PLAYERS) {
      this.ready[id].hidden = player !== undefined
      byId('online-you-' + id).hidden = player !== id
    }
  }

  previewKeys(isDown: (key: string) => boolean) {
    const keys = { 1: ['KeyW', 'KeyA', 'KeyS', 'KeyD'], 2: ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'] }
    const labels = { 1: ['W', 'A', 'S', 'D'], 2: ['↑', '←', '↓', '→'] }
    for (const player of PLAYERS) {
      const active = keys[player].flatMap((key, index) => isDown(key) ? [labels[player][index]] : [])
      setText(this.held[player], active.length ? active.join(' ') + ' ditekan' : 'Tangan kosong')
    }
  }

  countdown(ticks: number) {
    for (const player of PLAYERS) this.ready[player].hidden = true
    this.showDialog(String(Math.ceil(ticks / HZ)), 'Bersiap di posisimu', '')
    this.pause.disabled = false
  }

  play() {
    if (this.curtain.contains(document.activeElement) || this.pause === document.activeElement) {
      (document.activeElement as HTMLElement).blur()
    }
    this.curtain.hidden = true
    this.actions.replaceChildren()
    this.pause.disabled = false
  }

  showDialog(title: string, description: string, symbol: string, actions: MenuAction[] = [], table?: HTMLTableElement) {
    this.curtain.hidden = false
    this.mark.hidden = !symbol
    setText(this.mark, symbol)
    setText(this.title, title)
    setText(this.description, description)
    this.dialog.querySelector('table')?.remove()
    if (table) this.dialog.insertBefore(table, this.actions)
    this.actions.replaceChildren()
    for (const action of actions) {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = action.label
      button.addEventListener('click', action.run)
      this.actions.append(button)
    }
    this.actions.querySelector('button')?.focus({ preventScroll: true })
  }

  navigate(code: string) {
    const buttons = Array.from(this.actions.querySelectorAll('button'))
    if (!buttons.length) return false
    if (code === 'Enter') {
      if (buttons.includes(document.activeElement as HTMLButtonElement)) return false
      buttons[0].click()
      return true
    }
    const direction = code === 'ArrowDown' || code === 'ArrowRight' ? 1
      : code === 'ArrowUp' || code === 'ArrowLeft' ? -1 : 0
    if (!direction) return false
    const active = buttons.indexOf(document.activeElement as HTMLButtonElement)
    buttons[active < 0 ? 0 : (active + direction + buttons.length) % buttons.length].focus()
    return true
  }

  showResults(state: MatchState, rematch: () => void, home: () => void,
    online?: { player?: PlayerId, ready?: boolean, waiting?: boolean, closed?: boolean, outcome?: ReturnType<typeof result> | null,
      series?: Series, profiles?: Record<PlayerId, Profile>, card?: () => void, rules?: () => void, next?: () => void, challenge?: string,
      catalog?: () => void, changeGame?: () => void, abandon?: MenuAction, matchLocked?: boolean }) {
    const { scores, winner, team, deciding, voyage } = online?.outcome ?? result(state)
    const exp = state.expansion
    const series = online?.series
    if (voyage?.level !== undefined && this.savedCampaign !== state) {
      this.savedCampaign = state
      this.campaignStored = saveVoyageLevel(voyage.level, voyage.stars ?? 0, scores[1] + scores[2])
    }
    const table = document.createElement('table')
    table.className = 'result-table'
    const header = table.createTHead().insertRow()
    for (const text of ['Menu', playerName(online?.profiles?.[1], 1), playerName(online?.profiles?.[2], 2)]) {
      const cell = document.createElement('th')
      cell.textContent = text
      cell.scope = 'col'
      header.append(cell)
    }
    const body = table.createTBody()
    const dishes = state.party ? [] : state.voyage ? [...new Set([...voyageMenu(state), ...(exp?.transactions.map(entry => entry.dish) ?? [])])] : DISHES
    for (const dish of dishes) {
      const row = body.insertRow()
      const name = document.createElement('th')
      name.scope = 'row'
      name.textContent = MENU[dish].name
      row.append(name)
      for (const player of PLAYERS) row.insertCell().textContent = String(state.chefs[player].served[dish] ?? 0)
    }
    if (state.party && series?.partyOrder) {
      header.cells[0].textContent = 'Mini game'
      for (const round of series.rounds) {
        if (!round.game) continue
        const row = body.insertRow()
        row.insertCell().textContent = PARTY_GAMES[round.game].name
        for (const player of PLAYERS) row.insertCell().textContent = String(round.scores[player])
      }
    }
    this.pause.disabled = true
    const title = voyage ? voyage.reached ? 'Target tercapai!' : 'Target belum tercapai'
      : team ? team.survived ? 'Dapur selamat!' : 'Dapur kewalahan'
      : winner ? online?.player ? winner === online.player ? 'Kamu menang!' : 'Kamu kalah!'
        : playerName(online?.profiles?.[winner], winner) + ' menang!' : 'Skor seri!'
    const tally = voyage ? voyage.served + '/' + voyage.target + ' sajian · ' + (scores[1] + scores[2]) + ' poin tim'
      + ' · ' + (exp?.transactions.filter(entry => entry.relay).length ?? 0) + ' estafet'
      : team ? (scores[1] + scores[2]) + ' poin tim · ' + team.hearts + ' hati · ' + team.missed
      + ' pelanggan pergi · Combo ' + team.bestCombo + ' · Terbaik ' + (series?.bestTeam ?? scores[1] + scores[2])
      : exp?.settings.mode === 'speed' ? servedCount(state, 1) + ' – ' + servedCount(state, 2) + ' pesanan · '
        + Math.ceil((exp.regulationEnd || state.tick) / HZ) + ' dtk' : scores[1] + ' – ' + scores[2] + ' poin'
    const challenge = online?.challenge
    const challengeResult = !challenge ? '' : team
      ? ' · ' + challenge + ' · ' + ((challenge.includes('12') ? servedCount(state, 1) + servedCount(state, 2) >= 12 : exp?.burnt === 0 && team.survived) ? 'Tercapai' : 'Belum tercapai')
      : ' · ' + challenge + (winner ? '' : ' · Batal')
    const description = tally + (voyage?.level === undefined ? '' : ' · ' + '★'.repeat(voyage.stars ?? 0) + '☆'.repeat(3 - (voyage.stars ?? 0))
      + (this.campaignStored ? '' : ' · Progres tersimpan untuk sesi ini'))
      + (deciding ? ' · Pesanan penentu' : '')
      + ((exp?.settings.bestOf === 3 || series?.partyOrder) && series ? ' · Kemenangan ' + series.wins[1] + '–' + series.wins[2] : '')
      + (series?.complete ? challengeResult : '')
      + (online?.ready ? ' · Menunggu persetujuan lawan' : online?.waiting ? ' · Lawan siap tanding ulang' : '')
    const again = series && !series.complete ? 'Ronde Berikutnya' : team || voyage ? 'Coba Lagi' : 'Tanding ulang'
    const actions = online?.closed || online?.matchLocked ? [] : [{ label: online?.ready ? 'Batal' : again, run: rematch }]
    if (online?.next && !online.closed) actions.unshift({ label: 'Level Berikutnya', run: online.next })
    if (online?.card && series?.complete) actions.push({ label: 'Lihat Kartu', run: online.card })
    if (online?.rules && series?.complete && !online.closed) actions.push({ label: 'Ubah Aturan', run: online.rules })
    actions.push({ label: 'Kembali ke awal', run: home })
    if (online?.catalog) actions.push({ label: 'Katalog', run: online.catalog })
    if (online?.changeGame) actions.push({ label: 'Ganti game', run: online.changeGame })
    if (online?.abandon) actions.push(online.abandon)
    this.showDialog(title, description, '★', actions, state.party && !series?.partyOrder ? undefined : table)
  }

  render(state: MatchState, status: string, readyScreen: boolean, profiles?: Record<PlayerId, Profile>, series?: Series, localSeat?: PlayerId) {
    const exp = state.expansion
    const mode = exp?.settings.mode
    const fever = isFever(state)
    this.round.classList.toggle('fever', fever)
    setText(this.round, state.party ? PARTY_GAMES[state.party.tieBreak ? 'chop' : state.party.game].name
      : campaignActive(state) ? campaignStatus(state) : mode === 'duet' ? (fever ? 'Fever · ' : '') + (servedCount(state, 1) + servedCount(state, 2)) + '/6 sajian'
      : mode === 'coop' ? '♥'.repeat(exp?.hearts ?? 0) + '♡'.repeat(3 - (exp?.hearts ?? 0))
      : mode === 'practice' ? 'Latihan' : exp?.settings.bestOf === 3 && series ? series.wins[1] + ' · Ronde ' + (series.rounds.length + (exp.phase === 'done' ? 0 : 1)) + ' · ' + series.wins[2] : 'Ronde ' + state.round)
    const seconds = exp?.phase === 'decider' || exp?.phase === 'decider-countdown'
      ? Math.max(0, Math.ceil((exp.phaseUntil - state.tick) / HZ))
      : mode === 'practice' ? Math.floor(state.tick / HZ) : Math.max(0, Math.ceil((roundLimit(state) - state.tick) / HZ))
    setText(this.timer, String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0'))
    this.timer.classList.toggle('urgent', seconds <= 10)
    for (const player of PLAYERS) {
      setText(this.score[player], state.party ? String(state.party.score[player])
        : mode === 'speed' ? servedCount(state, player) + '/10' : String(score(state, player)))
      setText(byId('score-name-' + player), playerName(profiles?.[player], player))
      const display = byId('combo-' + player)
      const effect = exp?.effects[player]
      const special = state.voyage?.effects[player]
      const chain = exp && comboFor(exp, player)
      const remaining = chain ? 10 * HZ - state.tick + chain.last : 0
      const buffs = effect ? [dashEnabled(state) && '⚡ ' + (effect.dashReady > state.tick ? Math.ceil((effect.dashReady - state.tick) / HZ) : 'Siap'),
        effect.pan && '🍳', effect.double && '✦', effect.boots > state.tick && '👟 ' + Math.ceil((effect.boots - state.tick) / HZ),
        effect.magnet > state.tick && '🧲 ' + Math.ceil((effect.magnet - state.tick) / HZ),
        effect.shield > state.tick && '🛡 ' + Math.ceil((effect.shield - state.tick) / HZ),
        hasUltimate(state) && '★ ' + (special?.meter ?? 0) + '%',
        special?.box && sabotageIcon(special.box)].filter(Boolean).join(' ') : ''
      display.hidden = !buffs && (!chain?.count || remaining < 0 || (mode === 'coop' && player === 2))
      setText(display, (chain?.count && remaining >= 0 && (mode !== 'coop' || player === 1) ? 'Combo ' + chain.count + ' · ' + Math.ceil(remaining / HZ) + ' dtk ' : '') + buffs)
      display.style.setProperty('--combo-fill', String(Math.max(0, remaining / (10 * HZ)) * 100) + '%')
      if (readyScreen) continue
      const held = state.chefs[player].held
      setText(this.held[player], held ? ITEMS[held].name : 'Tangan kosong')
    }
    const menu = voyageMenu(state)
    byId('orders').parentElement!.hidden = Boolean(state.party)
    for (const dish of Object.keys(MENU) as Dish[]) {
      const { ticket, points } = this.orders[dish]
      const deciding = exp?.phase === 'decider' || exp?.phase === 'decider-countdown'
      ticket.hidden = !menu.includes(dish) || Boolean(deciding && dish !== 'pickle')
      const wait = Math.max(0, Math.ceil(((state.opensAt[dish] ?? 0) - state.tick) / HZ))
      ticket.classList.toggle('closed', wait > 0 && state.tick > 0)
      const deadline = exp?.customers[dish]
      const customer = exp?.settings.mode === 'coop' && deadline ? Math.max(0, Math.ceil((deadline - state.tick) / HZ)) : null
      ticket.classList.toggle('urgent-order', customer !== null && customer <= 5)
      const captain = exp?.captain?.dish === dish && exp.captain.until > state.tick ? Math.ceil((exp.captain.until - state.tick) / HZ) : 0
      setText(points, deciding && dish === 'pickle' ? 'Penentu' : wait > 0 && state.tick > 0 ? wait + ' dtk'
        : (captain ? '♛ ' + captain + ' dtk · ×2' : '+' + MENU[dish].points * (fever ? 1.5 : 1))
          + (customer !== null ? ' · ' + customer + ' dtk' : ''))
    }
    setText(this.status, state.party ? PARTY_GAMES[state.party.tieBreak ? 'chop' : state.party.game].goal
      : mode === 'coop' ? (score(state, 1) + score(state, 2)) + ' poin tim · ' + status : status)
    setText(this.priority, 'Prioritas seri: P' + state.priority)
    const special = byId('event-banner')
    const chaos = exp?.phase === 'regular' && exp.chaos && state.tick < exp.chaos.until ? exp.chaos : null
    const power = exp?.phase === 'regular' && exp.power && state.tick < exp.power.appears ? exp.power : null
    const warning = chaos ? CHAOS[chaos.kind] + (state.tick < chaos.starts ? ' · ' + Math.ceil((chaos.starts - state.tick) / HZ) + ' dtk' : chaos.kind === 'storm' ? chaos.direction > 0 ? ' →' : ' ←' : '') : ''
    const crack = crackPhase(state)
    const threat = state.voyage?.threat
    const crate = state.voyage?.crate
    const hazard = state.voyage?.hazard
    const carry = state.voyage?.carry
    const hazardNames = { fire: 'Kompor terbakar', flood: 'Ombak besar', cannon: 'Meriam', tentacle: 'Tentakel', holes: 'Dek berlubang' }
    const party = state.party
    let partyNotice = ''
    if (party && !party.tieBreak) {
      if (party.game === 'potato') partyNotice = 'Kentang · ' + Math.max(1, Math.ceil((9 * HZ - state.tick % (9 * HZ)) / HZ)) + ' dtk'
      else if (party.game === 'memory') partyNotice = state.tick % (10 * HZ) < 2 * HZ
        ? partyPattern(state).map(id => memoryIcons[id]).join(' ') : 'P1 · ' + party.index[1] + ' / P2 · ' + party.index[2]
      else if (party.game === 'blind') {
        const reader = readerFor(state)
        partyNotice = localSeat === reader || (!localSeat && state.tick % (5 * HZ) < 2 * HZ)
          ? 'Resep P' + reader + ' · ' + partyPattern(state).map(id => memoryIcons[id]).join(' ')
          : 'P' + reader + ' pandu · Hidangan ' + (party.score[1] + party.score[2]) + '/3'
      } else if (party.game === 'thief' || party.game === 'treasure') partyNotice = 'Bawaan · P1 ' + party.stock[1] + ' · P2 ' + party.stock[2]
      else if (party.game === 'lava' || party.game === 'standing') partyNotice = 'Zona berubah · ' + Math.ceil((5 * HZ - state.tick % (5 * HZ)) / HZ) + ' dtk'
    }
    const specialText = exp?.phase === 'decider' || exp?.phase === 'decider-countdown' ? 'Pesanan penentu · Acar kilat'
      : partyNotice ? partyNotice
      : crack ? crack === 'warning' ? 'Dek akan terbelah!' : 'Dek terbelah · Oper bahan'
        : hazard ? hazardNames[hazard.kind] + (state.tick < hazard.starts ? ' · segera' : '')
        : carry?.moving ? 'Bawa peti searah ke tanda hijau'
        : threat ? threat.kind + ' segera aktif'
        : crate && crate.appears > state.tick ? 'Peti sabotase segera muncul'
        : [warning, power ? POWERS[power.kind].name + ' segera muncul' : ''].filter(Boolean).join(' · ')
    special.hidden = !specialText
    setText(special, specialText)
    this.guidebook.setSettings(exp?.settings)
    const wave = state.tick > 0 ? exp ? mapWave(state, state.tick - 1) : waveAt(state.round, state.tick - 1) : null
    this.wave.hidden = !wave
    if (!wave) return
    this.wave.classList.toggle('tilt', wave.phase === 'tilt')
    const vertical = exp?.settings.map === 'space' && wave.index % 2 === 1
    const arrow = vertical ? wave.direction > 0 ? 'Bawah ↓' : 'Atas ↑' : wave.direction > 0 ? 'Kanan →' : '← Kiri'
    const secondsToWave = Math.ceil((wave.tick - (state.tick - 1)) / HZ)
    setText(this.wave, wave.phase === 'warning'
      ? arrow + ' · ' + MENU[wave.dish].name + ' · ' + secondsToWave + ' dtk'
      : (exp && exp.settings.map !== 'pirate' ? MAPS[exp.settings.map].name : 'Kapal oleng') + ' · ' + arrow)
  }
}
