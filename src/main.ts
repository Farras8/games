import Phaser from 'phaser'
import { GameScene } from './game/GameScene'
import { HEIGHT, WIDTH } from './game/presentation'
import './style.css'

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'arena',
  width: WIDTH,
  height: HEIGHT,
  backgroundColor: '#10555c',
  scale: { mode: Phaser.Scale.NONE },
  input: { keyboard: false },
  scene: GameScene,
})
