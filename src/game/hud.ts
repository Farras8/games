import { score } from '../sim/kitchen'
import { result } from '../sim/match'
import type { Dish, MatchState, PlayerId } from '../sim/model'
import { DISHES, HZ, ITEMS, MENU, PLAYERS, ROUND_TICKS } from '../sim/rules'
import { waveAt } from '../sim/wave'
import { comboFor, dashEnabled, roundLimit, servedCount } from '../sim/expansion'
import { mapWave } from '../sim/hazards'
import { CHAOS, MAPS, MODES, POWERS, playerName, type Profile } from '../sim/catalog'
import type { Series } from '../sim/series'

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

  constructor(actions: HudActions, signal: AbortSignal) {
    this.ready[1].addEventListener('click', () => actions.ready(1), { signal })
    this.ready[2].addEventListener('click', () => actions.ready(2), { signal })
    this.pause.addEventListener('click', actions.togglePause, { signal })
    this.sound.addEventListener('click', actions.toggleSound, { signal })
    byId('open-guide').addEventListener('click', actions.openGuide, { signal })
    const list = byId('orders')
    const recipes = byId('guide-recipes')
    list.replaceChildren()
    recipes.replaceChildren()
    for (const dish of DISHES) {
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
      recipes.append(ticket.cloneNode(true))
      list.append(ticket)
      this.orders[dish] = { ticket, points }
    }
  }

  showReady(ready: Record<PlayerId, boolean>) {
    for (const player of PLAYERS) {
      const button = this.ready[player]
      button.hidden = false
      button.setAttribute('aria-pressed', String(ready[player]))
      setText(button, ready[player] ? 'Koki ' + player + ' sudah siap ✓' : 'Koki ' + player + ' siap')
    }
    const message = ready[1] ? 'Koki 2, tekan K untuk siap.' : ready[2] ? 'Koki 1, tekan E untuk siap.'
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
    byId('guide-local-controls').hidden = player !== undefined
    byId('guide-online-controls').hidden = player === undefined
    byId('guide-online-room').hidden = player === undefined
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
      series?: Series, profiles?: Record<PlayerId, Profile>, card?: () => void, rules?: () => void, challenge?: string }) {
    const { scores, winner, team, deciding } = online?.outcome ?? result(state)
    const exp = state.expansion
    const series = online?.series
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
    for (const dish of DISHES) {
      const row = body.insertRow()
      const name = document.createElement('th')
      name.scope = 'row'
      name.textContent = MENU[dish].name
      row.append(name)
      for (const player of PLAYERS) row.insertCell().textContent = String(state.chefs[player].served[dish])
    }
    this.pause.disabled = true
    const title = team ? team.survived ? 'Dapur selamat!' : 'Dapur kewalahan'
      : winner ? online?.player ? winner === online.player ? 'Kamu menang!' : 'Kamu kalah!'
        : playerName(online?.profiles?.[winner], winner) + ' menang!' : 'Skor seri!'
    const tally = team ? (scores[1] + scores[2]) + ' poin tim · ' + team.hearts + ' hati · ' + team.missed
      + ' pelanggan pergi · Combo ' + team.bestCombo + ' · Terbaik ' + (series?.bestTeam ?? scores[1] + scores[2])
      : exp?.settings.mode === 'speed' ? servedCount(state, 1) + ' – ' + servedCount(state, 2) + ' pesanan · '
        + Math.ceil((exp.regulationEnd || state.tick) / HZ) + ' dtk' : scores[1] + ' – ' + scores[2] + ' poin'
    const challenge = online?.challenge
    const challengeResult = !challenge ? '' : team
      ? ' · ' + challenge + ' · ' + ((challenge.includes('12') ? servedCount(state, 1) + servedCount(state, 2) >= 12 : exp?.burnt === 0 && team.survived) ? 'Tercapai' : 'Belum tercapai')
      : ' · ' + challenge + (winner ? '' : ' · Batal')
    const description = tally + (deciding ? ' · Pesanan penentu' : '')
      + (exp?.settings.bestOf === 3 && series ? ' · Kemenangan ' + series.wins[1] + '–' + series.wins[2] : '')
      + (series?.complete ? challengeResult : '')
      + (online?.ready ? ' · Menunggu persetujuan lawan' : online?.waiting ? ' · Lawan siap tanding ulang' : '')
    const again = series && !series.complete ? 'Ronde Berikutnya' : team ? 'Coba Lagi' : 'Tanding ulang'
    const actions = online?.closed ? [] : [{ label: online?.ready ? 'Batal' : again, run: rematch }]
    if (online?.card && series?.complete) actions.push({ label: 'Lihat Kartu', run: online.card })
    if (online?.rules && series?.complete && !online.closed) actions.push({ label: 'Ubah Aturan', run: online.rules })
    actions.push({ label: 'Kembali ke awal', run: home })
    this.showDialog(title, description, '★', actions, table)
  }

  render(state: MatchState, status: string, readyScreen: boolean, profiles?: Record<PlayerId, Profile>, series?: Series) {
    const exp = state.expansion
    const mode = exp?.settings.mode
    setText(this.round, mode === 'coop' ? '♥'.repeat(exp?.hearts ?? 0) + '♡'.repeat(3 - (exp?.hearts ?? 0))
      : mode === 'practice' ? 'Latihan' : exp?.settings.bestOf === 3 && series ? series.wins[1] + ' · Ronde ' + (series.rounds.length + (exp.phase === 'done' ? 0 : 1)) + ' · ' + series.wins[2] : 'Ronde ' + state.round)
    const seconds = exp?.phase === 'decider' || exp?.phase === 'decider-countdown'
      ? Math.max(0, Math.ceil((exp.phaseUntil - state.tick) / HZ))
      : mode === 'practice' ? Math.floor(state.tick / HZ) : Math.max(0, Math.ceil((roundLimit(state) - state.tick) / HZ))
    setText(this.timer, String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0'))
    this.timer.classList.toggle('urgent', seconds <= 10)
    for (const player of PLAYERS) {
      setText(this.score[player], mode === 'speed' ? servedCount(state, player) + '/10' : String(score(state, player)))
      setText(byId('score-name-' + player), playerName(profiles?.[player], player))
      const display = byId('combo-' + player)
      const effect = exp?.effects[player]
      const chain = exp && comboFor(exp, player)
      const remaining = chain ? 10 * HZ - state.tick + chain.last : 0
      const buffs = effect ? [dashEnabled(state) && '⚡ ' + (effect.dashReady > state.tick ? Math.ceil((effect.dashReady - state.tick) / HZ) : 'Siap'),
        effect.pan && '🍳', effect.double && '✦', effect.boots > state.tick && '👟 ' + Math.ceil((effect.boots - state.tick) / HZ),
        effect.magnet > state.tick && '🧲 ' + Math.ceil((effect.magnet - state.tick) / HZ),
        effect.shield > state.tick && '🛡 ' + Math.ceil((effect.shield - state.tick) / HZ)].filter(Boolean).join(' ') : ''
      display.hidden = !buffs && (!chain?.count || remaining < 0 || (mode === 'coop' && player === 2))
      setText(display, (chain?.count && remaining >= 0 && (mode !== 'coop' || player === 1) ? 'Combo ' + chain.count + ' · ' + Math.ceil(remaining / HZ) + ' dtk ' : '') + buffs)
      display.style.setProperty('--combo-fill', String(Math.max(0, remaining / (10 * HZ)) * 100) + '%')
      if (readyScreen) continue
      const held = state.chefs[player].held
      setText(this.held[player], held ? ITEMS[held].name : 'Tangan kosong')
    }
    for (const dish of DISHES) {
      const { ticket, points } = this.orders[dish]
      const deciding = exp?.phase === 'decider' || exp?.phase === 'decider-countdown'
      ticket.hidden = Boolean(deciding && dish !== 'pickle')
      const wait = Math.max(0, Math.ceil((state.opensAt[dish] - state.tick + 1) / HZ))
      ticket.classList.toggle('closed', wait > 0 && state.tick > 0)
      const customer = exp?.settings.mode === 'coop' && exp.customers[dish] ? Math.max(0, Math.ceil((exp.customers[dish] - state.tick) / HZ)) : null
      ticket.classList.toggle('urgent-order', customer !== null && customer <= 5)
      const captain = exp?.captain?.dish === dish && exp.captain.until > state.tick ? Math.ceil((exp.captain.until - state.tick) / HZ) : 0
      setText(points, deciding && dish === 'pickle' ? 'Penentu' : wait > 0 && state.tick > 0 ? wait + ' dtk'
        : (captain ? '♛ ' + captain + ' dtk · ×2' : '+' + MENU[dish].points) + (customer !== null ? ' · ' + customer + ' dtk' : ''))
    }
    setText(this.status, mode === 'coop' ? (score(state, 1) + score(state, 2)) + ' poin tim · ' + status : status)
    setText(this.priority, 'Prioritas seri: P' + state.priority)
    const special = byId('event-banner')
    const chaos = exp?.phase === 'regular' && exp.chaos && state.tick < exp.chaos.until ? exp.chaos : null
    const power = exp?.phase === 'regular' && exp.power && state.tick < exp.power.appears ? exp.power : null
    const warning = chaos ? CHAOS[chaos.kind] + (state.tick < chaos.starts ? ' · ' + Math.ceil((chaos.starts - state.tick) / HZ) + ' dtk' : chaos.kind === 'storm' ? chaos.direction > 0 ? ' →' : ' ←' : '') : ''
    const specialText = exp?.phase === 'decider' || exp?.phase === 'decider-countdown' ? 'Pesanan penentu · Acar kilat'
      : [warning, power ? POWERS[power.kind].name + ' segera muncul' : ''].filter(Boolean).join(' · ')
    special.hidden = !specialText
    setText(special, specialText)
    setText(byId('guide-objective'), exp ? MODES[exp.settings.mode].goal : 'Kumpulkan poin sebanyak mungkin dalam 2 menit. Skor tertinggi menang.')
    setText(byId('guide-expansion'), exp ? MAPS[exp.settings.map].hint
      + (dashEnabled(state) ? ' Dash pakai Shift.' : '') + ' Emote cepat pakai R atau O.'
      + (exp.settings.arcade ? ' Pesanan kapten menggandakan nilai dasar hingga 2× sebelum bonus combo.' : '') : '')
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
