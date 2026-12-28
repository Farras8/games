import { ATHLETES, BASELINE, NET, PRACTICE_SMASH_POSITION, hotZone, type SmashState } from './sim'
import { EMOTES, type Arena } from './rules'

const W = 960
const H = 446
const floor = 351
const sx = (value: number) => W / 2 + value * 65
const sy = (value: number) => floor - value * 69
const jersey = ['#e4fa80', '#fd967d', '#ffd36a']
const skin = ['#eab17d', '#be805e']
const palettes: Record<Arena, [string, string, string, string]> = {
  indoor: ['#14233e', '#244f66', '#164659', '#2e8b7d'],
  sunset: ['#442654', '#d67858', '#814b48', '#bd8154'],
  frozen: ['#15294b', '#6dabc8', '#214b6a', '#447c99'],
  sakura: ['#462747', '#ad647f', '#573c5d', '#6d7975'],
  neon: ['#171b49', '#49327d', '#2b2457', '#32546b'],
  volcano: ['#301d2e', '#8d3c32', '#422c3b', '#76513f'],
}
type Options = { timingCue: boolean, reducedMotion: boolean, mutePlayer?: 1 | 2,
  target?: 'near' | 'far' | 'smash' }

export class Court {
  private readonly ctx: CanvasRenderingContext2D
  private readonly backdrop = document.createElement('canvas')
  private visual?: { hit: number, tick: number, rally: number, x: number, y: number }
  private arena?: Arena

  constructor(canvas: HTMLCanvasElement) {
    canvas.width = this.backdrop.width = W
    canvas.height = this.backdrop.height = H
    this.ctx = canvas.getContext('2d')!
  }

  draw(state: SmashState, outfits: Record<1 | 2, number>, options: Options) {
    const ctx = this.ctx
    if (this.arena !== state.rules.arena) {
      this.arena = state.rules.arena
      this.paintCourt(this.backdrop.getContext('2d')!, this.arena)
    }
    ctx.drawImage(this.backdrop, 0, 0)
    if (state.rules.mode === 'chaos' && state.rules.hazards && state.rules.arena === 'volcano') {
      ctx.fillStyle = '#ffad5f7a'
      for (const id of [-1, 1]) {
        const x = sx(id * hotZone(state) - .5)
        ctx.fillRect(x, floor - 4, 65, 18)
        ctx.strokeStyle = '#ffd19a'
        for (let stripe = 6; stripe < 60; stripe += 10) {
          ctx.beginPath(); ctx.moveTo(x + stripe, floor + 10); ctx.lineTo(x + stripe + 5, floor); ctx.stroke()
        }
      }
    }
    if (options.target) {
      const [min, max] = options.target === 'smash' ? [PRACTICE_SMASH_POSITION - .35, PRACTICE_SMASH_POSITION + .35]
        : options.target === 'near' ? [1.8, 2.9] : [4, 5.1]
      ctx.fillStyle = '#dcfc98b3'
      ctx.fillRect(sx(min), floor + 2, sx(max) - sx(min), 8)
    }
    this.net()
    for (const id of ATHLETES) {
      const player = state.players[id]
      const color = outfits[id] >= 2 ? 2 : (id - 1 + outfits[id]) % 2
      const x = sx(player.x)
      const y = sy(player.y)
      const face = id === 1 ? 1 : -1
      const stride = Math.sin(state.tick * .24) * Math.min(6, Math.abs(player.vx) * 1.1)
      const cue = state.feedbackByPlayer[id]
      const active = cue && state.tick - cue.at < 10 && state.last?.player === id
      ctx.fillStyle = '#051d29a8'
      ctx.beginPath()
      ctx.ellipse(x, floor + 3, 24, 5, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(face, 1)
      if (player.diveAge) { ctx.translate(0, -13); ctx.rotate(.9); ctx.translate(0, 16) }
      ctx.strokeStyle = '#20354c'
      ctx.lineWidth = 9
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(-7, -17); ctx.lineTo(-10 + stride, -4)
      ctx.moveTo(7, -17); ctx.lineTo(10 - stride, -4)
      ctx.stroke()
      ctx.fillStyle = '#eff2de'
      ctx.fillRect(-15 + stride, -6, 12, 6)
      ctx.fillRect(5 - stride, -6, 12, 6)
      ctx.fillStyle = jersey[color]
      ctx.beginPath()
      ctx.roundRect(-15, -43, 30, 25, 8)
      ctx.fill()
      ctx.fillStyle = skin[color]
      ctx.beginPath()
      ctx.ellipse(2, -51, 16, 15, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#202a42'
      ctx.beginPath()
      ctx.ellipse(0, -59, 16, 9, -.1, Math.PI, Math.PI * 2)
      ctx.lineTo(11, -57)
      ctx.lineTo(-14, -54)
      ctx.fill()
      ctx.fillRect(9, -54, 3, 4)
      ctx.fillStyle = jersey[color]
      ctx.fillRect(-13, -61, 29, 4)
      ctx.strokeStyle = skin[color]
      ctx.lineWidth = 6
      ctx.beginPath()
      ctx.moveTo(11, -35); ctx.lineTo(21, active ? -48 : -29); ctx.stroke()
      ctx.translate(21, active ? -48 : -29)
      ctx.rotate(active ? -1.02 : .35)
      if (active && outfits[id] === 3) {
        ctx.strokeStyle = '#ffe279'
        ctx.lineWidth = 4
        ctx.beginPath()
        ctx.arc(0, -20, 31, -2.4, options.reducedMotion ? -1.75 : -.45)
        ctx.stroke()
      }
      ctx.strokeStyle = outfits[id] === 3 ? '#ffe279' : '#f1efcc'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(0, 0); ctx.lineTo(0, -22)
      ctx.ellipse(0, -32, 7, 11, 0, Math.PI / 2, Math.PI * 5 / 2)
      ctx.stroke()
      ctx.restore()
      if (state.rules.mode === 'chaos') {
        const status = player.armedAt !== null ? '◆ Jurus' : '◆ ' + player.meter + '%'
        this.label(status, x, y + 33, player.meter === 100 ? '#f9e297' : '#e1edf2', 19)
      }
      if (player.emote && state.tick - player.emote.at < 90 && options.mutePlayer !== id && state.phase !== 'point') {
        this.label(EMOTES[player.emote.index], x, y - 90, '#ffffff', 29)
      }
      const offset = Math.abs(state.shuttle.x - player.x)
      const height = state.shuttle.y - player.y
      if (options.timingCue && !player.recovery && !player.diveAge
        && state.phase === 'rally' && state.last?.player !== id && state.shuttle.x * face < 0
        && offset <= 1.2 && height >= .3 && height <= 2.15) {
        ctx.save()
        if (offset > .95) ctx.setLineDash([4, 4])
        ctx.strokeStyle = offset <= .30 ? '#e6fa89' : '#f1f9dd88'
        ctx.lineWidth = offset <= .30 ? 3 : 1.5
        ctx.beginPath()
        ctx.arc(x + face * 22, y - 58, 11 + offset * 8, 0, Math.PI * 2)
        ctx.stroke()
        if (offset <= .30) this.label('★', x + face * 22, y - 59, '#e6fa89', 19)
        ctx.restore()
      }
    }
    this.shuttle(state, options.reducedMotion)
  }

  private label(value: string, x: number, y: number, color: string, size: number) {
    const ctx = this.ctx
    ctx.save()
    ctx.font = 'bold ' + size + 'px system-ui, "Segoe UI Emoji", "Apple Color Emoji", sans-serif'
    ctx.textAlign = 'center'
    ctx.lineWidth = 4
    ctx.strokeStyle = '#142338'
    ctx.fillStyle = color
    const clampedX = Math.max(48, Math.min(W - 48, x))
    ctx.strokeText(value, clampedX, Math.max(27, y))
    ctx.fillText(value, clampedX, Math.max(27, y))
    ctx.restore()
  }

  private shuttle(state: SmashState, reducedMotion: boolean) {
    const ctx = this.ctx
    const target = state.shuttle
    const sample = this.visual
    const continuous = sample?.rally === state.rally && sample.hit === state.hits
      && Math.abs(sample.tick - state.tick) < 15 && state.phase === 'rally'
    const x = continuous ? sample.x + (target.x - sample.x) * .58 : target.x
    const y = continuous ? sample.y + (target.y - sample.y) * .58 : target.y
    this.visual = { x, y, tick: state.tick, hit: state.hits, rally: state.rally }
    if (state.point) {
      ctx.strokeStyle = '#fcde86'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.ellipse(sx(state.point.x), floor + 1, 15, 4, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.fillStyle = '#08192870'
    ctx.beginPath()
    ctx.ellipse(sx(x), floor + 4, 7, 3, 0, 0, 6.3)
    ctx.fill()
    ctx.save()
    const top = Math.max(18, sy(y))
    const flight = state.flight
    if (state.phase === 'rally' && flight) {
      const shot = state.last?.shot
      const shotColor = flight.effect === 'ice' ? '#a9e9ff' : flight.effect === 'fire' ? '#ffb16d'
        : shot === 'smash' ? '#ffcf88' : shot === 'drop' || shot === 'block' ? '#f3b1ed' : '#b2e6db'
      const direction = Math.sign(flight.target - flight.x)
      ctx.strokeStyle = shotColor
      const trail = reducedMotion ? 12 : shot === 'smash' ? 38 : 23
      ctx.lineWidth = shot === 'smash' ? 3 : 2
      ctx.beginPath()
      ctx.moveTo(sx(x), top)
      ctx.quadraticCurveTo(sx(x) - direction * trail * .6, top - 11, sx(x) - direction * trail, top + (shot === 'lob' ? 7 : -13))
      ctx.stroke()
      if (!reducedMotion && flight.effect === 'ghost' && state.tick - flight.start < 21) {
        ctx.fillStyle = '#c9c6f081'
        ctx.beginPath(); ctx.ellipse(sx(x) - direction * 15, top + 19, 6, 9, .4, 0, Math.PI * 2); ctx.fill()
      }
      if (flight.effect === 'tornado') this.label('≈', sx(x) - direction * trail, top - 9, '#c1cafa', 18)
    }
    ctx.translate(sx(x), top)
    ctx.rotate(state.last?.player === 2 ? 1.2 : -1.2)
    ctx.fillStyle = '#eeeccf'
    ctx.beginPath()
    ctx.moveTo(-4, 1); ctx.lineTo(-8, -14); ctx.lineTo(7, -13); ctx.lineTo(4, 1)
    ctx.fill()
    ctx.fillStyle = '#fdffed'
    ctx.beginPath()
    ctx.ellipse(0, 1, 5, 4, 0, 0, 6.3)
    ctx.fill()
    ctx.restore()
    if (sy(y) < 18) {
      ctx.fillStyle = '#f3fd96'
      ctx.fillRect(sx(x) - 9, 3, 18, 3)
    }
  }

  private net() {
    const ctx = this.ctx
    const x = sx(0)
    ctx.fillStyle = '#0e253cdc'
    ctx.fillRect(x - 5, sy(NET), 10, sy(0) - sy(NET))
    ctx.strokeStyle = '#a5c5c6'
    ctx.lineWidth = 1
    for (let y = sy(NET) + 5; y < floor; y += 5) {
      ctx.beginPath(); ctx.moveTo(x - 5, y); ctx.lineTo(x + 5, y); ctx.stroke()
    }
    ctx.fillStyle = '#f1efd9'
    ctx.fillRect(x - 8, sy(NET) - 2, 16, 4)
  }

  private paintCourt(ctx: CanvasRenderingContext2D, arena: Arena) {
    const [top, horizon, surround, surface] = palettes[arena]
    const sky = ctx.createLinearGradient(0, 0, 0, floor)
    sky.addColorStop(0, top)
    sky.addColorStop(.63, horizon)
    sky.addColorStop(1, '#142237')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, W, H)
    for (let col = 0; col < 20; col += 1) {
      const x = col * 52 - 16
      ctx.fillStyle = col % 2 ? '#1b364c' : '#243e55'
      ctx.fillRect(x, 129 + col % 3 * 8, 42, 106)
      for (let row = 0; row < 3; row += 1) {
        ctx.fillStyle = '#4c718886'
        ctx.fillRect(x + 4, 164 + row * 16, 34, 4)
      }
    }
    for (const x of [W * .19, W * .5, W * .81]) {
      const glow = ctx.createRadialGradient(x, 44, 3, x, 44, 160)
      glow.addColorStop(0, '#cbead773')
      glow.addColorStop(1, '#cbead700')
      ctx.fillStyle = glow
      ctx.fillRect(x - 160, 0, 320, 205)
      ctx.fillStyle = '#ebf9e1'
      ctx.fillRect(x - 32, 40, 64, 4)
    }
    if (arena === 'sunset') {
      ctx.fillStyle = '#ffcf96'
      ctx.beginPath(); ctx.arc(W * .73, 94, 39, 0, Math.PI * 2); ctx.fill()
    }
    if (arena === 'neon' || arena === 'sakura' || arena === 'volcano') {
      const accent = arena === 'neon' ? '#b9a4ef' : arena === 'sakura' ? '#e6aabd' : '#f4a978'
      ctx.fillStyle = accent
      for (let i = 0; i < 16; i += 1) ctx.fillRect(16 + i * 61, 122 + (i * 39) % 49, 18, 3)
    }
    ctx.fillStyle = surround
    ctx.fillRect(0, floor - 27, W, H - floor + 27)
    ctx.fillStyle = surface
    ctx.beginPath()
    ctx.moveTo(sx(-BASELINE) + 36, floor - 24)
    ctx.lineTo(sx(BASELINE) - 36, floor - 24)
    ctx.lineTo(sx(BASELINE) + 24, floor + 59)
    ctx.lineTo(sx(-BASELINE) - 24, floor + 59)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = '#d6efbd'
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.beginPath(); ctx.moveTo(sx(-BASELINE), floor); ctx.lineTo(sx(BASELINE), floor); ctx.stroke()
    ctx.fillStyle = '#d6efbd'
    for (const x of [-BASELINE, -2, 2, BASELINE]) ctx.fillRect(sx(x) - 1, floor - 7, 2, 15)
  }
}
