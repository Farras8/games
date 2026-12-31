import type { Snapshot } from './engine'

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') {
  const node = document.createElement(tag)
  node.textContent = text
  if (className) node.className = className
  return node
}
export function button(label: string, activate: () => void, primary = false, disabled = false) {
  const node = element('button', label, 'hm-button' + (primary ? ' hm-primary' : ''))
  node.type = 'button'
  node.disabled = disabled
  node.onclick = activate
  return node
}
export function group(...nodes: Node[]) {
  const div = element('div', '', 'hm-actions')
  div.append(...nodes)
  return div
}

export function drawing(lives: number, maximum: number, won = false, accessory = '') {
  const wrap = element('div', '', 'hm-drawing')
  const count = won ? 6 : Math.floor(6 * (maximum - lives) / maximum)
  const parts = [
    '<circle cx="101" cy="46" r="12"/>', '<path d="M101 58v28"/>',
    '<path d="m101 65-15 12"/>', '<path d="m101 65 15 12"/>',
    '<path d="m101 86-13 19"/>', '<path d="m101 86 13 19"/>',
  ]
  const faces = count ? (lives === 0 && !won
    ? '<path class="hm-face" d="m95 43 3 3m0-3-3 3m9-3 3 3m0-3-3 3m-9 6q3-3 6 0"/>'
    : '<path class="hm-face" d="M96 44h.1m9 0h.1m-8 7q4 4 8 0"/>') : ''
  const extra = count && accessory === 'hat' ? '<path class="hm-accessory" d="M84 37h33m-26 0 2-13h15l3 13"/>'
    : count && accessory === 'crown' ? '<path class="hm-accessory" d="m88 36-2-13 9 6 6-9 6 9 9-6-2 13z"/>' : ''
  wrap.innerHTML = `<svg viewBox="0 0 156 115" aria-hidden="true" class="${won ? 'hm-won' : ''}">
    <path class="hm-frame" d="M14 108h125M39 108V12h62v20M39 32l20-20"/>
    <g class="hm-stick">${parts.slice(0, count).join('')}${faces}${extra}</g>
    <path class="hm-spark" d="M126 35v13m-7-7h14M62 58v10m-5-5h10"/>
  </svg>`
  return wrap
}

export function resultCard(snapshot: Snapshot, names: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 900
  canvas.height = 584
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.fillStyle = '#112c26'
  ctx.fillRect(0, 0, 900, 584)
  ctx.strokeStyle = '#ebcc7e'
  ctx.lineWidth = 4
  ctx.strokeRect(28, 28, 844, 528)
  ctx.fillStyle = '#ebcc7e'
  ctx.font = 'bold 78px Georgia'
  ctx.fillText('Hangman', 65, 125)
  ctx.font = '22px monospace'
  ctx.fillText('DUO ARCADE  /  HASIL PERTANDINGAN', 68, 176)
  ctx.fillStyle = '#f3f1db'
  ctx.font = 'bold 41px system-ui'
  ctx.fillText(names, 65, 254, 760)
  ctx.font = '27px system-ui'
  for (const [index, player] of snapshot.players.entries()) {
    ctx.fillText(player.name + '  ·  ' + player.score + ' poin', 68, 330 + index * 48, 760)
  }
  canvas.toBlob(blob => {
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'hangman-hasil.png'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }, 'image/png')
}
