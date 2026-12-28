import { ATHLETES, BASELINE, NET, type SmashState } from './sim'

const W = 960
const H = 446
const floor = 351
const sx = (value: number) => W / 2 + value * 65
const sy = (value: number) => floor - value * 69
const jersey = ['#e4fa80', '#fd967d']
const skin = ['#eab17d', '#be805e']

export class Court {
  private readonly ctx: CanvasRenderingContext2D
  private readonly backdrop = document.createElement('canvas')
  private visual?: { hit: number, tick: number, rally: number, x: number, y: number }

  constructor(canvas: HTMLCanvasElement) {
    canvas.width = this.backdrop.width = W
    canvas.height = this.backdrop.height = H
    this.ctx = canvas.getContext('2d')!
    this.paintCourt(this.backdrop.getContext('2d')!)
  }

  draw(state: SmashState, outfits: Record<1 | 2, number>) {
    const ctx = this.ctx
    ctx.drawImage(this.backdrop, 0, 0)
    this.net()
    for (const id of ATHLETES) {
      const player = state.players[id]
      const color = (id - 1 + outfits[id]) % 2
      const x = sx(player.x)
      const y = sy(player.y)
      const face = id === 1 ? 1 : -1
      const stride = Math.sin(state.tick * .24) * Math.min(6, Math.abs(player.vx) * 1.1)
      const active = state.feedback?.player === id && state.tick - state.feedback.at < 10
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
      ctx.strokeStyle = '#f1efcc'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(0, 0); ctx.lineTo(0, -22)
      ctx.ellipse(0, -32, 7, 11, 0, Math.PI / 2, Math.PI * 5 / 2)
      ctx.stroke()
      ctx.restore()
      const offset = Math.abs(state.shuttle.x - player.x)
      const height = state.shuttle.y - player.y
      if (state.phase === 'rally' && state.last?.player !== id && state.shuttle.x * face < 0
        && offset <= 1.2 && height >= .3 && height <= 2.15) {
        ctx.strokeStyle = offset <= .30 ? '#e6fa89' : '#f1f9dd88'
        ctx.lineWidth = offset <= .30 ? 3 : 1.5
        ctx.beginPath()
        ctx.arc(x + face * 22, y - 58, 11 + offset * 8, 0, Math.PI * 2)
        ctx.stroke()
      }
    }
    this.shuttle(state)
  }

  private shuttle(state: SmashState) {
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

  private paintCourt(ctx: CanvasRenderingContext2D) {
    const sky = ctx.createLinearGradient(0, 0, 0, floor)
    sky.addColorStop(0, '#14233e')
    sky.addColorStop(.63, '#244f66')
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
    ctx.fillStyle = '#164659'
    ctx.fillRect(0, floor - 27, W, H - floor + 27)
    ctx.fillStyle = '#2e8b7d'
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
