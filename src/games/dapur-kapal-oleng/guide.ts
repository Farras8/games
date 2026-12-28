import '../../style.css'
import markup from './guide.html?raw'
import { GameGuide } from '../../game/guide'

export function showGuide(host: HTMLElement) {
  const root = document.createElement('div')
  root.className = 'dapur-root dapur-guide-preview'
  root.innerHTML = markup
  host.append(root)
  const dialog = root.querySelector('dialog')!
  root.querySelector('#hide-emotes')?.closest('label')?.remove()
  const listeners = new AbortController()
  new GameGuide(dialog, listeners.signal)
  dialog.addEventListener('close', () => {
    listeners.abort()
    root.remove()
  }, { once: true })
  dialog.showModal()
  return dialog
}
