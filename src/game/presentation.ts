import Phaser from 'phaser'
import { COLUMNS, HATCH, ROWS, STATIONS } from '../sim/arena'
import { chooseTarget } from '../sim/interaction'
import type { Item, MatchEvent, MatchState, PlayerId, Position } from '../sim/model'
import { CHOP_TICKS, COOK_TICKS, EMOTE_VISIBLE_TICKS, HZ, ITEMS, MENU, PLAYERS } from '../sim/rules'
import { waveAt } from '../sim/wave'
import { APRONS, EMOTES, MAPS, POWERS, type Profile } from '../sim/catalog'
import { beachRows, heatAreas, mapWave } from '../sim/hazards'
import { ASSEMBLY, crackPhase, flightPosition, isVoyage, perfectCook, sabotageIcon, stationsFor, throwDestination, voyageMenu } from '../sim/voyage'
import { partyTargets, partyZone } from '../sim/party'
import type { Direction } from '../shared/protocol'

export const WIDTH = 1092
export const HEIGHT = 660
const TILE = 64
const LEFT = (WIDTH - COLUMNS * TILE) / 2
const TOP = (HEIGHT - ROWS * TILE) / 2
const COLORS = { 1: 0x8be0d2, 2: 0xffab86 }
const INK = 0x29251d

function pixels(position: Position) {
  return { x: LEFT + position.x * TILE, y: TOP + position.y * TILE }
}

export class Presentation {
  private deck!: Phaser.GameObjects.Image
  private readonly deckLabels: Phaser.GameObjects.Text[] = []
  private readonly isoDeck: Phaser.GameObjects.Graphics
  private readonly isoStations = new Map<string, { body: Phaser.GameObjects.Graphics, label: Phaser.GameObjects.Text }>()
  private readonly flights = new Map<number, Phaser.GameObjects.Container>()
  private readonly partyMarkers: Phaser.GameObjects.Text[] = []
  private iso = false
  private readonly emotes: Record<PlayerId, Phaser.GameObjects.Text>
  private readonly power: Phaser.GameObjects.Text
  private readonly appearance = { 1: '', 2: '' }
  private readonly wardrobe: Partial<Record<PlayerId, Profile>> = {}
  hideOpponentEmotes = false
  private readonly effects: Phaser.GameObjects.Graphics
  private readonly emphasis: Phaser.GameObjects.Graphics
  private readonly sprites: Record<PlayerId, Phaser.GameObjects.Container>
  private readonly held: Record<PlayerId, Phaser.GameObjects.Container>
  private readonly prompts: Record<PlayerId, Phaser.GameObjects.Text>
  private readonly messages: Record<PlayerId, { label: Phaser.GameObjects.Text, until: number }>
  private readonly stove: Phaser.GameObjects.Text
  private readonly fire: Phaser.GameObjects.Text
  private readonly floor = new Map<number, Phaser.GameObjects.Container>()

  constructor(private readonly scene: Phaser.Scene) {
    this.drawDeck()
    this.isoDeck = scene.add.graphics().setDepth(-1)
    this.drawIsoDeck()
    this.isoDeck.setVisible(false)
    this.effects = scene.add.graphics().setDepth(1)
    this.emphasis = scene.add.graphics().setDepth(2)
    this.sprites = { 1: this.chef(1), 2: this.chef(2) }
    const emoteLabel = () => this.label(32).setFontFamily('Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji, sans-serif')
      .setFontStyle('normal').setDepth(10).setVisible(false)
    this.emotes = { 1: emoteLabel(), 2: emoteLabel() }
    this.power = this.label(26)
    this.held = { 1: this.itemBadge(null, 13), 2: this.itemBadge(null, 13) }
    this.prompts = { 1: this.label(15), 2: this.label(15) }
    this.prompts[1].setColor('#a9f4e6')
    this.prompts[2].setColor('#ffd0b3')
    this.messages = { 1: { label: this.label(17), until: 0 }, 2: { label: this.label(17), until: 0 } }
    const center = pixels({ x: 7.5, y: 4.5 })
    this.stove = this.label(15).setPosition(center.x, center.y - 43)
    this.fire = scene.add.text(center.x, center.y - 5, '♨', {
      fontFamily: 'Segoe UI Symbol, sans-serif', fontSize: '28px', color: '#ffd470',
    }).setOrigin(0.5).setDepth(4)
  }

  private label(size: number) {
    return this.scene.add.text(0, 0, '', {
      fontFamily: 'Trebuchet MS, sans-serif', fontSize: size + 'px', fontStyle: 'bold',
      color: '#fff3cf', backgroundColor: '#20362e', padding: { x: 6, y: 3 },
    }).setOrigin(0.5).setDepth(8)
  }

  private drawDeck() {
    const graphics = this.scene.add.graphics()
    graphics.fillStyle(0x10555c).fillRect(0, 0, WIDTH, HEIGHT)
    for (let row = 0; row < 25; row += 1) {
      for (let col = 0; col < 19; col += 1) {
        const x = col * 61 + (row % 2) * 29
        const y = row * 27 + 8
        graphics.lineStyle(2, 0x81cdb6, row % 3 === 0 ? 0.2 : 0.12)
        graphics.beginPath().moveTo(x, y).lineTo(x + 8, y - 3).lineTo(x + 25, y - 3).lineTo(x + 34, y).strokePath()
      }
    }
    graphics.fillStyle(0x092b2d, 0.65).fillRoundedRect(LEFT - 21, TOP - 9, TILE * COLUMNS + 42, TILE * ROWS + 31, 34)
    graphics.fillStyle(0x5c3b28).fillRoundedRect(LEFT - 17, TOP - 17, TILE * COLUMNS + 34, TILE * ROWS + 34, 32)
    graphics.lineStyle(5, 0xdaa56a).strokeRoundedRect(LEFT - 13, TOP - 13, TILE * COLUMNS + 26, TILE * ROWS + 26, 27)
    const wood = [0xc98d54, 0xd79b5b, 0xdba264, 0xcd9057, 0xe0aa6c]
    for (let y = 0; y < ROWS * 2; y += 1) {
      for (let x = 0; x < COLUMNS; x += 1) {
        const px = LEFT + x * TILE
        const py = TOP + y * (TILE / 2)
        graphics.fillStyle(wood[(x * 17 + y * 31 + x * y) % wood.length]).fillRect(px, py, TILE, TILE / 2)
        graphics.fillStyle(0x754a33, 0.26).fillRect(px, py + TILE / 2 - 1, TILE, 1)
        graphics.fillStyle(0xffd58f, 0.3).fillRect(px + 1, py, TILE - 2, 2)
        const grain = 9 + (x * 3 + y * 7) % 12
        graphics.lineStyle(1, 0x7b4a31, 0.25)
          .lineBetween(px + grain, py + 18, px + grain + 24, py + 16)
        graphics.fillStyle(0x714a35, 0.37).fillCircle(px + 4, py + 16, 1.4)
      }
    }
    graphics.lineStyle(2, 0x755037, 0.52).strokeRect(LEFT, TOP, COLUMNS * TILE, ROWS * TILE)
    this.drawHatch(graphics)
    for (const station of STATIONS) {
      const { x, y } = pixels(station.position)
      if (station.kind === 'serve' || station.kind === 'trash') {
        if (station.position.x === HATCH.x) this.drawCounter(graphics, x, y, station.kind)
        continue
      }
      const stove = station.kind === 'stove'
      const board = station.kind === 'board'
      graphics.fillStyle(0x684029, 0.45).fillRoundedRect(x - 31, y - 24, 62, 60, 10)
      graphics.fillStyle(INK).fillRoundedRect(x - 30, y - 28, 60, 60, 9)
      graphics.fillStyle(stove ? 0x52615a : board ? 0xbe733d : 0xa3693e).fillRoundedRect(x - 27, y - 26, 54, 53, 7)
      graphics.fillStyle(stove ? 0x374942 : board ? 0xffd093 : 0xd9ad6f).fillRoundedRect(x - 23, y - 21, 46, 41, 6)
      if (stove) {
        graphics.fillStyle(0x25352d).fillCircle(x, y - 3, 17)
        graphics.lineStyle(3, 0x84968b).strokeCircle(x, y - 3, 13).strokeCircle(x, y - 3, 7)
        graphics.fillStyle(0xd39859).fillCircle(x + 17, y + 16, 3)
      } else if (board) {
        graphics.lineStyle(2, 0xc18750).strokeRoundedRect(x - 20, y - 18, 40, 34, 5)
        graphics.fillStyle(0x524136).fillRoundedRect(x - 15, y + 2, 17, 7, 2)
        graphics.fillStyle(0xf1f0db).fillRoundedRect(x - 4, y - 6, 21, 10, 2)
      } else if (station.kind === 'rack') {
        graphics.lineStyle(2, 0x915a35).lineBetween(x - 23, y + 16, x + 23, y + 16)
        this.deckLabels.push(this.scene.add.text(x, y - 3, ITEMS[station.ingredient].icon, { fontSize: '28px' }).setOrigin(0.5))
      }
    }
    if (!this.scene.textures.exists('kitchen-deck')) graphics.generateTexture('kitchen-deck', WIDTH, HEIGHT)
    graphics.destroy()
    this.deck = this.scene.add.image(0, 0, 'kitchen-deck').setOrigin(0).setDepth(-1)
  }

  private drawCounter(graphics: Phaser.GameObjects.Graphics, x: number, y: number, kind: 'serve' | 'trash') {
    const serve = kind === 'serve'
    graphics.fillStyle(0x71462d, 0.5).fillRoundedRect(x - 94, y - 22, 188, 56, 9)
    graphics.fillStyle(0x2e2a20).fillRoundedRect(x - 93, y - 28, 186, 56, 10)
    graphics.fillStyle(serve ? 0x326c59 : 0x5d655a).fillRoundedRect(x - 89, y - 25, 178, 46, 7)
    graphics.lineStyle(2, serve ? 0x96ae75 : 0xa6a48a).strokeRoundedRect(x - 85, y - 21, 170, 37, 5)
    this.deckLabels.push(this.scene.add.text(x, y - 1, serve ? 'LOKET SAJI' : 'TONG SAMPAH', {
      fontFamily: 'Trebuchet MS, sans-serif', fontSize: '18px', color: '#fff1cc', fontStyle: 'bold',
    }).setOrigin(0.5))
  }

  private project(position: Position) {
    return this.iso ? this.isoPoint(position.x, position.y) : pixels(position)
  }

  private isoPoint(x: number, y: number) {
    return { x: 430 + (x - y) * 38, y: 110 + (x + y) * 19 }
  }

  private tile(graphics: Phaser.GameObjects.Graphics, x: number, y: number, color: number, alpha = 1) {
    graphics.fillStyle(color, alpha).fillPoints([
      this.isoPoint(x, y), this.isoPoint(x + 1, y), this.isoPoint(x + 1, y + 1), this.isoPoint(x, y + 1),
    ], true)
  }

  private drawIsoDeck() {
    const deck = this.isoDeck
    deck.fillStyle(0x0e5158).fillRect(0, 0, WIDTH, HEIGHT)
    for (let row = 0; row < 23; row++) {
      for (let column = 0; column < 21; column++) {
        const x = column * 55 + (row % 2) * 24
        const y = row * 29
        deck.lineStyle(2, 0x9bcab8, 0.18).lineBetween(x, y, x + 20, y + 2)
      }
    }
    const near = this.isoPoint(COLUMNS, ROWS)
    for (const far of [this.isoPoint(COLUMNS, 0), this.isoPoint(0, ROWS)]) {
      deck.fillStyle(0x6e4630).fillPoints([near, far, { ...far, y: far.y + 24 }, { ...near, y: near.y + 24 }], true)
    }
    const colors = [0xc58855, 0xd3955c, 0xdaa46b, 0xd89b63]
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLUMNS; x++) {
        this.tile(deck, x, y, colors[(x * 19 + y * 11 + x * y) % colors.length])
        const start = this.isoPoint(x, y)
        const end = this.isoPoint(x + 1, y)
        deck.lineStyle(1, 0x704d35, 0.46).lineBetween(start.x, start.y, end.x, end.y)
      }
    }
  }

  private renderIso(state: MatchState) {
    this.deck.setVisible(!this.iso)
    this.isoDeck.setVisible(this.iso)
    for (const label of this.deckLabels) label.setVisible(!this.iso)
    if (!this.iso) {
      for (const { body, label } of this.isoStations.values()) {
        body.setVisible(false)
        label.setVisible(false)
      }
      return
    }
    const stations = stationsFor(state)
    for (const [key, { body, label }] of this.isoStations) {
      if (!stations.some(station => station.id === key)) {
        body.setVisible(false)
        label.setVisible(false)
      }
    }
    for (const station of stations) {
      let layer = this.isoStations.get(station.id)
      if (!layer) {
        const { x, y } = this.project(station.position)
        const body = this.scene.add.graphics().setDepth(y / HEIGHT + 3)
        const label = this.label(17).setDepth(body.depth + 0.001).setPosition(x, y - 25)
        body.fillStyle(0x302a22, .28).fillEllipse(x, y + 6, 70, 36)
        body.fillStyle(0x5a3d2c).fillPoints([
          { x: x - 33, y: y - 20 }, { x, y: y - 4 }, { x: x + 33, y: y - 20 },
          { x: x + 33, y: y - 1 }, { x, y: y + 16 }, { x: x - 33, y: y - 1 },
        ], true)
        body.fillStyle(station.kind === 'serve' ? 0x508773 : station.kind === 'stove' ? 0x394d46 : 0xe4b47c)
          .fillPoints([{ x, y: y - 37 }, { x: x + 33, y: y - 20 }, { x, y: y - 4 }, { x: x - 33, y: y - 20 }], true)
        this.isoStations.set(station.id, layer = { body, label })
      }
      layer.body.setVisible(true)
      layer.label.setVisible(true)
      const assembly = state.voyage?.assembly[station.id]
      const name = station.kind === 'rack' ? ITEMS[station.ingredient].icon
        : station.kind === 'stove' ? '♨' : station.kind === 'board' ? 'Potong' : station.kind === 'serve' ? 'Saji'
          : station.kind === 'trash' ? 'Buang' : assembly ? ASSEMBLY[assembly.dish]!.parts.map(item =>
            assembly.parts.some(part => part.item === item) ? '✓' + ITEMS[item].icon : ITEMS[item].icon).join(' ') : 'Susun'
      layer.label.setText(name)
      layer.label.setAlpha(station.id.startsWith('voyage-') && !voyageMenu(state).includes('burger') ? .4 : 1)
    }
  }

  private drawHatch(graphics: Phaser.GameObjects.Graphics) {
    const { x, y } = pixels(HATCH)
    graphics.fillStyle(0xb47b4e).fillRoundedRect(x - 28, y - 25, 56, 50, 5)
    graphics.lineStyle(3, 0x8b5c41).strokeRoundedRect(x - 28, y - 25, 56, 50, 5)
    graphics.lineStyle(2, 0x7e563c).lineBetween(x - 23, y, x + 23, y)
    graphics.strokeCircle(x, y + 8, 5)
  }

  private chef(player: PlayerId) {
    const art = this.scene.add.graphics()
    this.paintChef(art, player)
    const tag = this.scene.add.text(0, 24, (player === 1 ? '●' : '◆') + ' P' + player, {
      fontFamily: 'Trebuchet MS, sans-serif', fontStyle: 'bold', fontSize: '14px',
      color: player === 1 ? '#a9f4e6' : '#ffd0b3', backgroundColor: '#23372d', padding: { x: 4, y: 2 },
    }).setOrigin(0.5)
    return this.scene.add.container(0, 0, [art, tag]).setDepth(5)
  }

  private paintChef(art: Phaser.GameObjects.Graphics, player: PlayerId, profile?: Profile) {
    art.clear()
    art.fillStyle(0x493325, 0.34).fillEllipse(0, 11, 52, 26)
    art.fillStyle(INK).fillRoundedRect(-16, 6, 13, 12, 5).fillRoundedRect(3, 6, 13, 12, 5)
    art.fillCircle(0, -2, 22)
    const apron = profile ? Number.parseInt(APRONS[profile.apron].slice(1), 16) : COLORS[player]
    art.fillStyle(apron).fillCircle(0, -2, 19)
    art.fillStyle(0xefe5c7).fillRoundedRect(-11, -4, 22, 17, 5)
    art.fillStyle(0x453328).fillCircle(0, -13, 15)
    const character = profile?.character ?? player - 1
    art.fillStyle([0xe8aa7a, 0xcd8b67, 0x8f593f, 0xf4c7a0][character]).fillEllipse(0, -11, character === 2 ? 27 : 24, character === 3 ? 27 : 24)
    art.fillStyle(0x453328).fillCircle(-4, -9, 1.4).fillCircle(4, -9, 1.4)
    art.lineStyle(1.5, 0x784733).lineBetween(-3, -4, 3, -4)
    art.fillStyle(0x5b4e3e).fillRoundedRect(-12, -26, 24, 13, 3).fillCircle(-8, -27, 8).fillCircle(2, -30, 9).fillCircle(10, -25, 7)
    art.fillStyle(0xfff2d8).fillRoundedRect(-11, -25, 22, 10, 3).fillCircle(-8, -27, 6).fillCircle(2, -30, 7).fillCircle(10, -25, 5)
    art.lineStyle(2, 0xd5c09e).lineBetween(-10, -17, 10, -17)
    if (profile?.hat) {
      art.fillStyle([0, 0xa84b50, 0x4d7286, 0x543e69][profile.hat]).fillRoundedRect(-16, -30, 32, 15, 4)
      art.fillStyle(0xffcf82).fillRect(-12, -21, 24, 3)
    }
    if (profile?.accessory === 1) art.fillStyle(0xd87562).fillRoundedRect(-10, 0, 20, 5, 2)
    if (profile?.accessory === 2) art.lineStyle(2, INK).strokeCircle(-5, -9, 4).strokeCircle(5, -9, 4)
  }

  setProfiles(profiles?: Record<PlayerId, Profile>) {
    for (const player of PLAYERS) {
      const profile = profiles?.[player]
      const key = JSON.stringify(profile) ?? ''
      if (key === this.appearance[player]) continue
      this.appearance[player] = key
      this.wardrobe[player] = profile
      this.paintChef(this.sprites[player].getAt<Phaser.GameObjects.Graphics>(0), player, profile)
    }
  }

  private itemBadge(item: Item | null, radius: number) {
    const disk = this.scene.add.circle(0, 0, radius, 0xffedc2).setStrokeStyle(2, 0x5e3d27)
    const icon = this.scene.add.text(0, 0, item ? ITEMS[item].icon : '', { fontSize: radius * 1.35 + 'px' }).setOrigin(0.5)
    return this.scene.add.container(0, 0, [disk, icon]).setDepth(6)
  }

  reset() {
    for (const message of Object.values(this.messages)) {
      message.until = 0
      message.label.setVisible(false)
    }
    for (const emote of Object.values(this.emotes)) emote.setVisible(false)
  }

  receive(events: ReadonlyArray<MatchEvent>, tick: number) {
    for (const event of events) {
      if (event.kind === 'special' && event.player) {
        const message = this.messages[event.player]
        message.label.setText(event.message).setColor('#ffdf84')
        message.until = tick + HZ
        continue
      }
      if (event.kind !== 'rejected' && event.kind !== 'served' && event.kind !== 'burnt') continue
      const message = this.messages[event.player]
      message.label.setText(event.kind === 'served' ? '+' + (event.points ?? MENU[event.dish].points)
        + (event.multiplier === 2 ? ' · ×2' : '') + (event.combo ? ' · Combo +' + event.combo : '')
        : event.kind === 'burnt' ? 'Masakan hangus!' : event.message)
      message.label.setColor(event.kind === 'served' ? '#ffdf84' : '#ffd1b5')
      message.until = tick + Math.round(HZ * 0.8)
    }
  }

  render(state: MatchState, interactive: boolean, onlinePlayer?: PlayerId, touch = false, aim?: Partial<Record<PlayerId, Direction>>) {
    this.iso = isVoyage(state)
    this.renderIso(state)
    this.emphasis.clear()
    this.drawWave(state)
    this.drawHazards(state)
    this.drawFloorItems(state)
    this.drawFlights(state)
    this.drawParty(state)
    this.drawStove(state)
    const separation = Phaser.Math.Distance.BetweenPoints(state.chefs[1].position, state.chefs[2].position)
    const offset = Math.max(0, 17 - separation * 40)
    for (const player of PLAYERS) {
      const chef = state.chefs[player]
      const shown = state.expansion?.settings.mode !== 'practice' || player === 1
      const fallen = state.voyage?.falls[player]
      this.sprites[player].setVisible(shown && !fallen)
      const feet = this.project(chef.position)
      const x = feet.x + offset * (player === 1 ? -1 : 1)
      const y = feet.y
      if (fallen) this.emphasis.lineStyle(4, COLORS[player], 1).strokeCircle(x, y, 21)
      const art = this.sprites[player].getAt<Phaser.GameObjects.Graphics>(0)
      this.sprites[player].getAt<Phaser.GameObjects.Text>(1)
        .setText((player === 1 ? '● P1' : '◆ P2') + (this.wardrobe[player]?.name ? ' · ' + this.wardrobe[player]?.name : '')
          + (onlinePlayer === player ? ' · Kamu' : ''))
      const effect = state.expansion?.effects[player]
      const emote = effect?.emote
      const emoteLabel = this.emotes[player]
      const showEmote = shown && emote && state.tick - emote.at < EMOTE_VISIBLE_TICKS
        && !(onlinePlayer && onlinePlayer !== player && this.hideOpponentEmotes)
      emoteLabel.setVisible(Boolean(showEmote))
      if (showEmote) {
        emoteLabel.setText(EMOTES[emote.id]).setPosition(
          Phaser.Math.Clamp(x + (player === 1 ? -33 : 33), 30, WIDTH - 30),
          Math.max(27, y - 69 - (separation < 1.8 && player === 2 ? 14 : 0)),
        )
      }
      if (effect && (effect.boots > state.tick || effect.shield > state.tick || effect.dash)) {
        this.emphasis.lineStyle(4, effect.shield > state.tick ? 0xe3cb73 : 0xbaf5df, 0.8).strokeEllipse(x, y + 5, 52, 38)
      }
      const moved = this.sprites[player].x !== x || this.sprites[player].y !== y
      art.y = chef.chopping ? Math.sin(state.tick * 0.6) * 2 : interactive && moved ? Math.sin(state.tick * 0.45) * 2 : 0
      this.sprites[player].setPosition(x, y)
      this.sprites[player].setDepth(this.iso ? 3 + (y + 1) / HEIGHT : 5)
      this.held[player].setVisible(Boolean(chef.held)).setPosition(x + (player === 1 ? -20 : 20), y - 20)
      if (chef.held) this.held[player].getAt<Phaser.GameObjects.Text>(1).setText(ITEMS[chef.held].icon)
      const ownControls = shown && interactive && (onlinePlayer === undefined || onlinePlayer === player)
      const direction = aim?.[player]
      if (ownControls && this.iso && chef.held && direction && (direction.horizontal || direction.vertical)) {
        const end = this.project(throwDestination(state, player, direction.horizontal + direction.vertical * 2,
          -direction.horizontal + direction.vertical * 2))
        for (let marker = 1; marker < 8; marker++) {
          const length = marker / 8
          this.emphasis.fillStyle(COLORS[player], .8).fillCircle(feet.x + (end.x - feet.x) * length,
            feet.y + (end.y - feet.y) * length - Math.sin(Math.PI * length) * 42, 3)
        }
        this.emphasis.lineStyle(2, COLORS[player]).strokeEllipse(end.x, end.y, 26, 14)
      }
      const target = ownControls ? chooseTarget(state, player) : null
      this.prompts[player].setVisible(!touch && (Boolean(target) || Boolean(chef.chopping && ownControls)))
      const promptOffset = separation < 1.8 && player === 2 ? 64 : 44
      this.prompts[player].setPosition(Phaser.Math.Clamp(x, 92, WIDTH - 92), y + promptOffset)
      if (chef.chopping && ownControls) {
        this.prompts[player].setText('Memotong…')
        this.progress(x, y - 43, 35, 1 - (chef.chopping.finishAt - state.tick) / CHOP_TICKS, COLORS[player])
      } else if (target) {
        const at = this.project(target.position)
        const actionable = 'action' in target
        this.prompts[player].setText((actionable ? (onlinePlayer ? 'E / K' : player === 1 ? 'E' : 'K') + ' · ' : '') + target.label)
        const radius = player === 1 ? 30 : 26
        this.emphasis.lineStyle(3, COLORS[player], actionable ? 0.98 : 0.45)
          .strokeRoundedRect(at.x - radius, at.y - radius, radius * 2, radius * 2, 8)
      }
      const party = state.party
      const prep = state.voyage?.prep[player]
        ?? (party && (party.game === 'chop' || party.tieBreak) ? { starts: party.timing[player] } : undefined)
      if (shown && this.iso && prep) {
        const width = 65
        const left = x - width / 2
        const top = y - 52
        const fraction = Phaser.Math.Clamp((state.tick - prep.starts) / 72, 0, 1)
        const relaxed = state.expansion?.settings.relaxed
        const start = (relaxed ? 21 : 27) / 72
        const end = (relaxed ? 51 : 45) / 72
        this.emphasis.fillStyle(0x493334).fillRoundedRect(left, top, width, 9, 2)
        this.emphasis.fillStyle(0xe5b167).fillRect(left + width / 6, top, width * (relaxed ? 54 : 48) / 72, 9)
        this.emphasis.fillStyle(0x78ddb4).fillRect(left + width * start, top, width * (end - start), 9)
        this.emphasis.fillStyle(0xffffff).fillRect(left + width * fraction, top - 2, 3, 13)
      }
      const message = this.messages[player]
      const messageOffset = separation < 1.8 && player === 2 ? 74 : 51
      message.label.setVisible(interactive && state.tick < message.until)
        .setPosition(Phaser.Math.Clamp(x, 108, WIDTH - 108), y - messageOffset)
    }
  }

  private progress(x: number, y: number, width: number, amount: number, color: number) {
    this.emphasis.fillStyle(0x26372c).fillRoundedRect(x - width / 2, y, width, 7, 3)
    const filled = width * Phaser.Math.Clamp(amount, 0, 1)
    if (filled >= 2) this.emphasis.fillStyle(color).fillRoundedRect(x - width / 2, y, filled, 7, 3)
  }

  private drawStove(state: MatchState) {
    const stove = state.stove
    const occupied = stove.kind === 'occupied'
    this.stove.setVisible(occupied)
    this.fire.setVisible(occupied)
    if (!occupied) return
    const ready = state.tick >= stove.readyAt
    const color = COLORS[stove.owner]
    const remaining = Math.ceil((stove.burnAt - state.tick) / HZ)
    this.stove.setColor(stove.owner === 1 ? '#a9f4e6' : '#ffd0b3')
      .setText(perfectCook(state) ? '★ Angkat sekarang' : 'P' + stove.owner + (ready ? ' · Angkat ' + Math.max(1, remaining) + ' dtk' : ' · Memasak'))
    const center = this.project({ x: 7.5, y: 4.5 })
    this.stove.setPosition(center.x, center.y - 49)
    this.fire.setPosition(center.x, center.y - 12)
    this.fire.setText(ready ? ITEMS[stove.dish].icon : '♨')
      .setAlpha(ready && remaining <= 1 && Math.floor(state.tick / 15) % 2 ? 0.6 : 1)
    this.progress(center.x, center.y + 17, 38, ready
      ? (stove.burnAt - state.tick) / COOK_TICKS : 1 - (stove.readyAt - state.tick) / COOK_TICKS, color)
  }

  private drawFloorItems(state: MatchState) {
    const active = new Set<number>()
    for (const item of state.floor) {
      active.add(item.id)
      const sprite = this.floor.get(item.id) ?? this.itemBadge(item.item, 17).setDepth(3)
      this.floor.set(item.id, sprite)
      const { x, y } = this.project(item.position)
      sprite.setPosition(x, y).setAlpha(Phaser.Math.Clamp((item.expiresAt - state.tick) / HZ, 0.24, 1))
    }
    for (const [id, sprite] of this.floor) {
      if (active.has(id)) continue
      sprite.destroy()
      this.floor.delete(id)
    }
  }

  private drawFlights(state: MatchState) {
    const active = new Set<number>()
    for (const flight of state.voyage?.flights ?? []) {
      const fraction = Phaser.Math.Clamp((state.tick - flight.start) / (flight.end - flight.start), 0, 1)
      const sprite = this.flights.get(flight.id) ?? this.itemBadge(flight.item, 18).setDepth(7)
      this.flights.set(flight.id, sprite)
      active.add(flight.id)
      const spot = this.project(flightPosition(flight, state.tick))
      this.emphasis.fillStyle(0x132922, .5).fillEllipse(spot.x, spot.y, 24, 13)
      sprite.setPosition(spot.x, spot.y - 13 - Math.sin(fraction * Math.PI) * 55)
    }
    for (const [id, sprite] of this.flights) {
      if (!active.has(id)) {
        sprite.destroy()
        this.flights.delete(id)
      }
    }
  }

  private drawParty(state: MatchState) {
    const targets = partyTargets(state)
    for (let index = 0; index < targets.length; index++) {
      const target = targets[index]
      const { x, y } = this.project(target.position)
      const label = this.partyMarkers[index] ??= this.label(26).setDepth(7)
      label.setVisible(true).setPosition(x, y - 14).setText(target.icon)
    }
    for (let index = targets.length; index < this.partyMarkers.length; index++) this.partyMarkers[index].setVisible(false)
    const party = state.party
    if (party && !party.tieBreak && (party.game === 'standing' || party.game === 'lava')) {
      const center = this.project(partyZone(state))
      const radius = party.game === 'standing' ? Math.max(1.8, 4.9 - state.tick / (20 * HZ)) : 2.7
      this.effects.fillStyle(0x91e0aa, .44).fillEllipse(center.x, center.y, 108 * radius, 54 * radius)
      this.effects.lineStyle(3, 0xa4e0b4).strokeEllipse(center.x, center.y, 108 * radius, 54 * radius)
    }
  }

  private drawWave(state: MatchState) {
    this.effects.clear()
    const wave = state.tick > 0 ? state.expansion ? mapWave(state, state.tick - 1) : waveAt(state.round, state.tick - 1) : null
    if (!wave) return
    if (this.iso) {
      const start = this.project({ x: wave.direction === 1 ? 5 : 10, y: HATCH.y })
      const end = this.project({ x: wave.direction === 1 ? 10 : 5, y: HATCH.y })
      this.effects.lineStyle(14, wave.phase === 'tilt' ? 0x80d9cb : 0xf8ca64, .5).lineBetween(start.x, start.y, end.x, end.y)
      return
    }
    const { x, y } = pixels(HATCH)
    const { direction } = wave
    const width = TILE * 7
    this.effects.fillStyle(wave.phase === 'tilt' ? 0x72d3bd : 0xffdf83, 0.53)
      .fillRoundedRect(direction === 1 ? x - 15 : x + 15 - width, y - 15, width, 30, 15)
    for (let i = 1; i <= 6; i += 1) {
      const at = x + direction * (i * 60 + ((state.tick % 20) - 10))
      this.effects.lineStyle(4, wave.phase === 'tilt' ? 0x275c59 : 0x87522f, 0.86)
        .lineBetween(at - direction * 10, y - 8, at, y)
        .lineBetween(at, y, at - direction * 10, y + 8)
    }
    if (wave.phase === 'tilt') {
      for (let i = 0; i < 15; i += 1) {
        const drift = (i * 83 + direction * state.tick * 4 + WIDTH * 10) % WIDTH
        this.effects.lineStyle(2, 0xb1efda, 0.67)
          .lineBetween(drift, 15 + i % 3 * 7, drift + 10, 15 + i % 3 * 7)
          .lineBetween(drift, HEIGHT - 17 - i % 3 * 5, drift + 13, HEIGHT - 17 - i % 3 * 5)
      }
    }
  }

  private drawHazards(state: MatchState) {
    const exp = state.expansion
    const map = exp?.settings.map ?? 'pirate'
    const wave = mapWave(state)
    const active = wave?.phase === 'tilt'
    this.deck.setTint(map === 'pirate' ? 0xffffff : MAPS[map].color + (map === 'frozen' ? 0x191919 : 0x111111))
    const crate = state.voyage?.crate
    this.power.setVisible(Boolean((exp?.power || crate) && exp?.phase === 'regular'))
    if (!exp || exp.phase !== 'regular') return
    if (this.iso) {
      const crack = crackPhase(state)
      if (crack) for (let row = 2; row < 7; row++) this.tile(this.effects, 7, row, crack === 'active' ? 0x0d4c53 : 0xf3b44d, .9)
      if (exp.power) {
        const at = this.project(exp.power.position)
        this.power.setPosition(at.x, at.y).setText(state.tick < exp.power.appears ? '✧' : POWERS[exp.power.kind].icon)
      } else if (crate) {
        const at = this.project(crate.position)
        this.power.setPosition(at.x, at.y).setText(state.tick < crate.appears ? '✧' : sabotageIcon(crate.kind))
      }
      const trap = state.voyage?.trap
      if (trap) {
        const at = this.project(trap.position)
        this.effects.lineStyle(3, 0xffdc81).strokeEllipse(at.x, at.y, 38, 25)
      }
      if (map === 'ghost' && active) {
        this.effects.fillStyle(0x30243c, .5).fillPoints([
          this.isoPoint(0, 0), this.isoPoint(COLUMNS, 0), this.isoPoint(COLUMNS, ROWS), this.isoPoint(0, ROWS),
        ], true)
      }
      const hazard = state.voyage?.hazard
      if (hazard) {
        const at = this.project(hazard.at)
        const warning = state.tick < hazard.starts
        const wide = hazard.kind === 'flood' ? 220 : 107
        this.effects.fillStyle(warning ? 0xfbc761 : hazard.kind === 'holes' ? 0x0e5158 : 0xb75038, .72)
          .fillEllipse(at.x, at.y, wide, wide / 2)
        this.effects.lineStyle(3, warning ? 0xffdf99 : 0xffad84).strokeEllipse(at.x, at.y, wide, wide / 2)
      }
      const carry = state.voyage?.carry
      if (carry && !carry.delivered) {
        const at = this.project(carry.at)
        const target = this.project(carry.destination)
        this.effects.lineStyle(4, 0x95f5b1).strokeEllipse(target.x, target.y, 64, 31)
        this.emphasis.fillStyle(0x6d482b).fillRoundedRect(at.x - 20, at.y - 23, 40, 31, 5)
        this.emphasis.lineStyle(3, 0xffd885).strokeRect(at.x - 18, at.y - 21, 36, 25)
      }
      return
    }
    if (map === 'frozen') {
      this.effects.fillStyle(0xb6effd, 0.33)
      if (active) this.effects.fillRect(LEFT, TOP, COLUMNS * TILE, ROWS * TILE)
      else for (const row of [2, 5]) this.effects.fillRect(LEFT, TOP + row * TILE, COLUMNS * TILE, TILE)
    }
    if (map === 'ghost' && active) this.effects.fillStyle(0x1b122d, 0.48).fillRect(LEFT, TOP, COLUMNS * TILE, ROWS * TILE)
    if (map === 'beach' && wave) {
      const [low, high] = beachRows(state, wave.index)
      this.effects.fillStyle(0x79dbc6, active ? 0.37 : 0.16).fillRect(LEFT, TOP + low * TILE, COLUMNS * TILE, (high - low) * TILE)
      this.effects.lineStyle(2, 0xc3efda).strokeRect(LEFT, TOP + low * TILE, COLUMNS * TILE, (high - low) * TILE)
    }
    if (map === 'space' && wave && wave.index % 2) {
      const { x, y } = pixels(HATCH)
      this.effects.lineStyle(5, 0x8adcfd, 0.8).lineBetween(x, y - 75, x, y + 75)
    }
    if (map === 'volcano' && wave) for (const center of heatAreas(wave.index)) {
      const { x, y } = pixels(center)
      this.effects.fillStyle(0xfe784f, active ? 0.55 : 0.23).fillRect(x - TILE, y - TILE, 2 * TILE, 2 * TILE)
      this.effects.lineStyle(4, 0xffb378).lineBetween(x - TILE, y - TILE, x + TILE, y + TILE)
        .lineBetween(x + TILE, y - TILE, x - TILE, y + TILE)
    }
    if (exp.ice && exp.ice.until > state.tick) {
      const { x, y } = pixels(exp.ice.position)
      this.effects.fillStyle(0x9bdff2, state.tick < exp.ice.starts ? 0.18 : 0.42)
        .fillRect(x - 1.5 * TILE, y - 1.5 * TILE, 3 * TILE, 3 * TILE)
    }
    if (exp.power) {
      const { x, y } = pixels(exp.power.position)
      this.power.setPosition(x, y).setText(state.tick < exp.power.appears ? '✧' : POWERS[exp.power.kind].icon)
        .setColor('#ffe099')
      this.effects.lineStyle(3, 0xffdc81).strokeCircle(x, y, 25)
    }
  }
}
