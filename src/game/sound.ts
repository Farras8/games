import type { MatchEvent } from '../sim/model'

type Cue = MatchEvent['kind'] | 'start'

const CUES: Partial<Record<Cue, { frequency: number, duration: number, gain: number, bright?: boolean }>> = {
  pickedUp: { frequency: 1050, duration: 0.045, gain: 0.027, bright: true },
  chopped: { frequency: 1350, duration: 0.09, gain: 0.07 },
  cooking: { frequency: 1700, duration: 0.17, gain: 0.045 },
  ready: { frequency: 1750, duration: 0.28, gain: 0.04, bright: true },
  burnt: { frequency: 580, duration: 0.28, gain: 0.09 },
  warning: { frequency: 760, duration: 0.34, gain: 0.075, bright: true },
  bonusSpawned: { frequency: 870, duration: 0.35, gain: 0.10 },
  served: { frequency: 1400, duration: 0.26, gain: 0.06, bright: true },
  finished: { frequency: 420, duration: 0.4, gain: 0.08, bright: true },
  start: { frequency: 980, duration: 0.22, gain: 0.07, bright: true },
}

export class SoundEffects {
  enabled = true
  private context?: AudioContext
  private noise?: AudioBuffer

  unlock() {
    if (!this.enabled || typeof AudioContext === 'undefined') return
    this.context ??= new AudioContext()
    if (this.context.state === 'suspended') void this.context.resume().catch(() => undefined)
  }

  play(kind: Cue) {
    const cue = CUES[kind]
    const context = this.context
    if (!this.enabled || !cue || !context || context.state !== 'running') return
    const time = context.currentTime
    const gain = context.createGain()
    gain.gain.setValueAtTime(cue.gain, time)
    gain.gain.exponentialRampToValueAtTime(0.0001, time + cue.duration)
    gain.connect(context.destination)

    if (cue.bright) {
      const strike = context.createOscillator()
      strike.type = 'triangle'
      strike.frequency.setValueAtTime(cue.frequency, time)
      strike.frequency.exponentialRampToValueAtTime(cue.frequency * 0.65, time + cue.duration)
      strike.connect(gain)
      strike.start(time)
      strike.stop(time + cue.duration)
      return
    }

    if (!this.noise) {
      this.noise = context.createBuffer(1, context.sampleRate, context.sampleRate)
      const samples = this.noise.getChannelData(0)
      for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1
    }
    const source = context.createBufferSource()
    const filter = context.createBiquadFilter()
    source.buffer = this.noise
    filter.type = 'bandpass'
    filter.frequency.value = cue.frequency
    source.connect(filter).connect(gain)
    source.start(time)
    source.stop(time + cue.duration)
  }

  dispose() {
    if (this.context) void this.context.close().catch(() => undefined)
  }
}
