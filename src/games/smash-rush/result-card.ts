import { MODE_NAMES } from './rules'
import type { SmashState } from './sim'

export async function resultCard(state: SmashState, names: [string, string]) {
  const card = document.createElement('canvas')
  card.width = 900
  card.height = 480
  const context = card.getContext('2d')
  if (!context) throw new Error('Kartu hasil tidak bisa dibuat.')
  const background = context.createLinearGradient(0, 0, 900, 480)
  background.addColorStop(0, '#142436')
  background.addColorStop(1, '#205661')
  context.fillStyle = background
  context.fillRect(0, 0, 900, 480)
  context.strokeStyle = '#94bda2'
  context.strokeRect(30, 30, 840, 420)
  context.fillStyle = '#e4f786'
  context.font = 'bold 28px system-ui'
  context.fillText('DUO ARCADE · SMASH RUSH', 64, 100)
  context.font = 'bold 48px system-ui'
  const title = state.team ? (state.team.won ? 'Target tercapai!' : 'Target belum tercapai')
    : names[(state.winner ?? 1) - 1] + ' menang!'
  context.fillText(title, 64, 181, 772)
  context.fillStyle = '#ffffff'
  context.font = '25px system-ui'
  context.fillText(MODE_NAMES[state.rules.mode] + ' · ' + names.join(' / '), 64, 239, 772)
  const scores = state.team ? state.team.total + '/20 pengembalian' : state.games.map(score => score[1] + '–' + score[2]).join(' · ')
  context.fillText(scores, 64, 294, 772)
  context.fillText(state.team ? 'Rentetan terbaik ' + state.team.best
    : 'Reli terpanjang ' + state.longest + ' kontak · Blok ' + state.stats[1].blocks + '–' + state.stats[2].blocks, 64, 359, 772)
  return new Promise<File>((resolve, reject) => card.toBlob(blob => {
    if (blob) resolve(new File([blob], 'smash-rush.png', { type: 'image/png' }))
    else reject(new Error('Kartu hasil tidak bisa dibuat.'))
  }))
}
