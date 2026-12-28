import { APRONS, MAPS, MODES, playerName, type Profile } from '../sim/catalog'
import { servedCount } from '../sim/expansion'
import { result } from '../sim/match'
import type { MatchState } from '../sim/model'
import { HZ } from '../sim/rules'
import type { Series } from '../sim/series'
import { element } from './lobby'

const CARD_FILENAME = 'dapur-ombak-hasil.png'

export function openResultCard(state: MatchState, profiles: Record<1 | 2, Profile>, series: Series) {
  const dialog = element<HTMLDialogElement>('result-card')
  const canvas = element<HTMLCanvasElement>('card-canvas')
  const alias = element<HTMLInputElement>('card-alias')
  const message = element('card-message')
  const outcome = result(state)
  const settings = state.expansion?.settings
  const render = () => {
    canvas.width = 1080
    canvas.height = 1350
    const ctx = canvas.getContext('2d')
    if (!ctx) { message.textContent = 'Pratinjau belum tersedia. Coba buka ulang.'; return }
    const text = (value: string, x: number, y: number, size: number, color = '#f7e5b6', width = 950) => {
      ctx.font = 'bold ' + size + 'px Georgia, serif'
      ctx.textAlign = 'center'
      ctx.fillStyle = color
      ctx.fillText(value, x, y, width)
    }
    ctx.fillStyle = '#142f29'
    ctx.fillRect(0, 0, 1080, 1350)
    ctx.strokeStyle = '#d9ab62'
    ctx.lineWidth = 5
    ctx.strokeRect(42, 42, 996, 1266)
    text('⚓', 540, 160, 80)
    text('Dapur Ombak', 540, 238, 65)
    text(settings ? MODES[settings.mode].name + ' · ' + MAPS[settings.map].name : 'Classic Versus · Pirate Ship', 540, 300, 34)
    const winner = series.winner ?? outcome.winner
    const name = (id: 1 | 2) => playerName(alias.checked ? undefined : profiles[id], id)
    for (const id of [1, 2] as const) {
      const x = id === 1 ? 300 : 780
      const profile = profiles[id]
      ctx.fillStyle = APRONS[profile.apron]
      ctx.beginPath(); ctx.arc(x, 458, 74, 0, 2 * Math.PI); ctx.fill()
      ctx.fillStyle = ['#e8aa7a', '#cd8b67', '#8f593f', '#f4c7a0'][profile.character]
      ctx.beginPath(); ctx.ellipse(x, 458, 32 + profile.character, 34, 0, 0, 2 * Math.PI); ctx.fill()
      ctx.fillStyle = '#312722'
      for (const offset of [-12, 12]) {
        ctx.beginPath(); ctx.arc(x + offset, 455, 3.5, 0, 2 * Math.PI); ctx.fill()
      }
      ctx.strokeStyle = '#63392a'
      ctx.lineWidth = 3
      ctx.beginPath(); ctx.arc(x, 468, 9, 0, Math.PI); ctx.stroke()
      ctx.fillStyle = ['#fff1d2', '#a84b50', '#4d7286', '#543e69'][profile.hat]
      ctx.beginPath(); ctx.roundRect(x - 41, 410, 82, 34, [15, 15, 4, 4]); ctx.fill()
      if (profile.hat === 0) for (const offset of [-24, 0, 24]) {
        ctx.beginPath(); ctx.arc(x + offset, 413, 17, 0, 2 * Math.PI); ctx.fill()
      }
      if (profile.accessory === 1) {
        ctx.fillStyle = '#d87562'
        ctx.fillRect(x - 24, 493, 48, 8)
      } else if (profile.accessory === 2) {
        ctx.strokeStyle = '#312722'
        for (const offset of [-12, 12]) {
          ctx.beginPath(); ctx.arc(x + offset, 455, 10, 0, 2 * Math.PI); ctx.stroke()
        }
      }
      text(name(id), x, 589, 43, '#ffedc9', 400)
      text(String(settings?.mode === 'speed' ? servedCount(state, id) : outcome.scores[id]), x, 680, 75)
    }
    text(outcome.team ? outcome.team.survived ? 'Dapur selamat!' : 'Dapur kewalahan'
      : winner ? name(winner) + ' menang' : 'Seri', 540, 806, 45)
    if (outcome.team) text(outcome.team.hearts + ' hati · ' + (servedCount(state, 1) + servedCount(state, 2)) + ' pelanggan terlayani', 540, 870, 32)
    if (settings?.mode === 'speed') text(Math.ceil((state.expansion?.regulationEnd ?? state.tick) / HZ) + ' detik di ronde reguler', 540, 870, 32)
    if (outcome.deciding) text('Diputuskan lewat Acar kilat', 540, 928, 31)
    if (settings?.bestOf === 3) series.rounds.forEach((round, index) =>
      text('Ronde ' + (index + 1) + '   ·   ' + round.scores[1] + ' – ' + round.scores[2], 540, 1005 + index * 65, 32))
  }
  alias.checked = false
  message.textContent = ''
  alias.onchange = render
  const file = () => new Promise<File>((resolve, reject) => canvas.toBlob(blob => {
    if (blob) resolve(new File([blob], CARD_FILENAME, { type: 'image/png' }))
    else reject(new Error('Kartu belum bisa dibuat'))
  }, 'image/png'))
  element('card-download').onclick = async () => {
    try {
      const link = document.createElement('a')
      link.href = URL.createObjectURL(await file())
      link.download = CARD_FILENAME
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 1500)
    } catch { message.textContent = 'Unduhan belum berhasil. Coba lagi.' }
  }
  element('card-share').onclick = async () => {
    try {
      const image = await file()
      if (navigator.canShare?.({ files: [image] })) await navigator.share({ files: [image] })
      else message.textContent = 'Gunakan Unduh PNG untuk membagikan kartu.'
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) message.textContent = 'Kartu belum bisa dibagikan. Gunakan Unduh PNG.'
    }
  }
  render()
  if (!dialog.open) dialog.showModal()
}
