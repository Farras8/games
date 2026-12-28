import Phaser from 'phaser'
import '../../style.css'
import shell from './shell.html?raw'
import guide from './guide.html?raw'
import { GameScene } from '../../game/GameScene'
import { HEIGHT, WIDTH } from '../../game/presentation'
import type { GameEntry, GameView } from '../../platform/games'

export function mount(host: HTMLElement, entry: GameEntry, home: () => void): GameView {
  const root = document.createElement('div')
  root.className = 'dapur-root'
  root.innerHTML = shell + guide
  host.append(root)
  const scene = new GameScene(entry, home)
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: root.querySelector<HTMLElement>('#arena')!,
    width: WIDTH,
    height: HEIGHT,
    backgroundColor: '#10555c',
    scale: { mode: Phaser.Scale.NONE },
    input: { keyboard: false },
    scene,
  })

  return {
    closeDialog() {
      const dialog = Array.from(root.querySelectorAll<HTMLDialogElement>('dialog[open]')).pop()
      if (!dialog) return false
      dialog.close()
      return true
    },
    exitNotice: () => scene.exitNotice(),
    pauseForExit: () => scene.pauseForExit(),
    cancelExit: () => scene.cancelExit(),
    leave: () => scene.leaveRoom(),
    dispose: () => new Promise<void>(resolve => {
      game.events.once(Phaser.Core.Events.DESTROY, () => queueMicrotask(() => {
        root.remove()
        resolve()
      }))
      // Stop the loop explicitly so teardown also completes when the tab is hidden.
      game.loop.stop()
      game.destroy(true)
      game.step(performance.now(), 0)
    }),
  }
}
