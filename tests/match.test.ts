import { describe, expect, it } from 'vitest'
import { createMatch, result, stepMatch } from '../src/sim/match'
import type { Controls, FrameInput, MatchState, PlayerId } from '../src/sim/model'
import { ROUND_TICKS } from '../src/sim/rules'

const idle: Controls = { horizontal: 0, vertical: 0, interactPressed: false, dropPressed: false }
const act: Controls = { ...idle, interactPressed: true }
const empty: FrameInput = { 1: idle, 2: idle }
const both: FrameInput = { 1: act, 2: act }
const first: FrameInput = { 1: act, 2: idle }

function approach(state: MatchState, player: PlayerId, x: number, y: number) {
  state.chefs[player].position = { x, y }
}

describe('koki dan dapur', () => {
  it('menyamakan laju diagonal dan lurus serta menahan koki pada tepi meja', () => {
    const state = createMatch(1)
    for (let i = 0; i < 15; i += 1) {
      stepMatch(state, {
        1: { ...idle, horizontal: 1 },
        2: { ...idle, horizontal: -1, vertical: -1 },
      })
    }
    expect(state.chefs[1].position.x).toBeCloseTo(5.5)
    expect(Math.hypot(state.chefs[2].position.x - 10.5, state.chefs[2].position.y - 3.5)).toBeCloseTo(1)

    approach(state, 1, 7.5, 3.5)
    for (let i = 0; i < 20; i += 1) stepMatch(state, { 1: { ...idle, vertical: 1 }, 2: idle })
    expect(state.chefs[1].position.y).toBeCloseTo(3.7)
    stepMatch(state, { 1: { ...idle, horizontal: -1 }, 2: idle })
    expect(state.chefs[1].position.x).toBeLessThan(7.5)
  })

  it('mengubah timun menjadi acar setelah 48 tick dan bisa disajikan', () => {
    const state = createMatch(1)
    approach(state, 1, 1.5, 1.5)
    stepMatch(state, first)
    expect(state.chefs[1].held).toBe('cucumber')
    approach(state, 1, 3.5, 3.5)
    stepMatch(state, first)
    state.tick = 48
    stepMatch(state, { 1: { ...idle, horizontal: 1, dropPressed: true }, 2: idle })
    expect(state.chefs[1].held).toBe('cucumber')
    expect(state.chefs[1].position).toEqual({ x: 3.5, y: 3.5 })
    expect(stepMatch(state, empty)).toContainEqual({ kind: 'chopped', player: 1 })
    expect(state.chefs[1].held).toBe('pickle')
    approach(state, 1, 7.5, 1.5)
    stepMatch(state, first)
    expect(result(state)).toEqual({ scores: { 1: 60, 2: 0 }, winner: 1 })
  })

  it.each([
    [279, 'rejected'], [280, 'pickedUp'], [459, 'pickedUp'], [460, 'burnt'],
  ] as const)('memproses kompor pada batas tick %s sebagai %s', (tick, event) => {
    const state = createMatch(1)
    state.tick = 100
    approach(state, 1, 7.5, 3.5)
    state.chefs[1].held = 'fish'
    stepMatch(state, first)
    expect(state.stove).toEqual({ kind: 'occupied', dish: 'grilledFish', owner: 1, readyAt: 280, burnAt: 460 })
    state.tick = tick
    const events = stepMatch(state, first)
    expect(events.some(entry => entry.kind === event)).toBe(true)
    expect(state.chefs[1].held).toBe(event === 'pickedUp' ? 'grilledFish' : null)
    expect(state.stove.kind).toBe(event === 'rejected' ? 'occupied' : 'empty')
  })

  it('menolak udang mentah di kompor, lalu memasak setelah dipotong', () => {
    const state = createMatch(1)
    state.chefs[1].held = 'shrimp'
    approach(state, 1, 7.5, 3.5)
    expect(stepMatch(state, first)).toContainEqual({ kind: 'rejected', player: 1, message: 'Potong udang dulu' })
    approach(state, 1, 3.5, 3.5)
    stepMatch(state, first)
    state.tick = 49
    stepMatch(state, empty)
    expect(state.chefs[1].held).toBe('skeweredShrimp')
    approach(state, 1, 7.5, 3.5)
    stepMatch(state, first)
    expect(state.stove).toMatchObject({ kind: 'occupied', dish: 'shrimpSatay', owner: 1 })
  })

  it('memproses kompor yang diperebutkan dan membatasi angkat ke pemasak', () => {
    const state = createMatch(2)
    approach(state, 1, 7.5, 3.5)
    approach(state, 2, 7.5, 5.5)
    state.chefs[1].held = 'fish'
    state.chefs[2].held = 'skeweredShrimp'
    stepMatch(state, both)
    expect(state.stove).toMatchObject({ kind: 'occupied', owner: 2, dish: 'shrimpSatay' })
    expect(state.priority).toBe(1)
    expect(state.chefs[1].held).toBe('fish')
    state.chefs[1].held = null
    state.tick = 180
    expect(stepMatch(state, first)).toContainEqual({ kind: 'rejected', player: 1, message: 'Kompor dipakai P2' })
    expect(state.chefs[1].held).toBeNull()
    stepMatch(state, both)
    expect(state.chefs[2].held).toBe('shrimpSatay')
  })
})

describe('tiket, persaingan dan hasil', () => {
  it('hanya memberi poin satu kali per tiket, dengan prioritas bergilir', () => {
    const state = createMatch(1)
    approach(state, 1, 7.5, 1.5)
    approach(state, 2, 7.5, 1.5)
    state.chefs[1].held = state.chefs[2].held = 'shrimpSatay'
    state.tick = 100
    stepMatch(state, both)
    expect(result(state).scores).toEqual({ 1: 150, 2: 0 })
    expect(state.chefs[2].held).toBe('shrimpSatay')
    expect(state.priority).toBe(2)
    state.chefs[1].held = 'shrimpSatay'
    state.tick = 339
    stepMatch(state, both)
    expect(state.priority).toBe(2)
    stepMatch(state, both)
    expect(result(state)).toEqual({ scores: { 1: 150, 2: 150 }, winner: null })
    expect(state.priority).toBe(1)
  })

  it('melayani dua menu berbeda serentak dan mendahulukan interaksi dari taruh', () => {
    const state = createMatch(1)
    approach(state, 1, 6.5, 1.5)
    approach(state, 2, 6.5, 1.5)
    state.chefs[1].held = 'pickle'
    state.chefs[2].held = 'grilledFish'
    stepMatch(state, { 1: { ...act, dropPressed: true }, 2: act })
    expect(result(state).scores).toEqual({ 1: 60, 2: 110 })
    expect(state.floor).toEqual([])
    expect(state.priority).toBe(1)
  })

  it('membekukan hasil setelah tick terakhir dan membuat rematch independen', () => {
    const state = createMatch(1)
    state.tick = ROUND_TICKS - 1
    approach(state, 1, 7.5, 1.5)
    state.chefs[1].held = 'pickle'
    expect(stepMatch(state, first)).toContainEqual({ kind: 'finished' })
    expect(stepMatch(state, first)).toEqual([])
    expect(result(state).scores[1]).toBe(60)
    const rematch = createMatch(2)
    expect(rematch.chefs[2].position.x).toBe(4.5)
    expect(rematch.priority).toBe(2)
    expect(result(rematch)).toEqual({ scores: { 1: 0, 2: 0 }, winner: null })
  })
})

describe('ombak dan barang lantai', () => {
  it('mengirim enam bonus dan enam peringatan dalam ronde kosong', () => {
    const state = createMatch(1)
    const times = { warning: [] as number[], bonusSpawned: [] as number[] }
    while (state.tick < ROUND_TICKS) {
      const tick = state.tick
      for (const e of stepMatch(state, empty)) {
        if (e.kind === 'warning' || e.kind === 'bonusSpawned') times[e.kind].push(tick)
      }
    }
    expect(times.bonusSpawned).toEqual([720, 1800, 2880, 3960, 5040, 6120])
    expect(times.warning).toEqual(times.bonusSpawned.map(tick => tick - 120))
  })

  it.each([[1, 13.5], [2, 1.5]])('menggeser bonus putaran %s hingga x = %s', (round, x) => {
    const state = createMatch(round)
    state.tick = 720
    for (let i = 0; i < 120; i += 1) stepMatch(state, empty)
    expect(state.floor[0].position.x).toBeCloseTo(x)
    expect(state.floor[0].position.y).toBe(6.5)
  })

  it('menghentikan dua barang sebelum kompor tanpa tumpang tindih', () => {
    const state = createMatch(1)
    state.tick = 720
    state.floor = [
      { id: 1, item: 'fish', position: { x: 5.5, y: 4.5 }, expiresAt: 1000 },
      { id: 2, item: 'cucumber', position: { x: 4.5, y: 4.5 }, expiresAt: 1000 },
    ]
    state.nextItemId = 3
    for (let i = 0; i < 120; i += 1) stepMatch(state, empty)
    expect(state.floor[0].position.x).toBeCloseTo(6.7)
    expect(state.floor[1].position.x).toBeCloseTo(6.1)
  })

  it('memilih lokasi bonus pengganti ke kanan, atau melewati spawn saat baris penuh', () => {
    const state = createMatch(1)
    state.tick = 720
    state.floor = [{ id: 1, item: 'fish', position: { x: 7.5, y: 6.5 }, expiresAt: 1000 }]
    state.nextItemId = 2
    stepMatch(state, empty)
    expect(state.floor[1].position.x).toBeCloseTo(8.55)

    const full = createMatch(1)
    full.tick = 720
    full.floor = Array.from({ length: 15 }, (_, i) => ({
      id: i + 1, item: 'fish', position: { x: i + 0.5, y: 6.5 }, expiresAt: 1000,
    }))
    full.nextItemId = 16
    expect(stepMatch(full, empty).some(event => event.kind === 'bonusSpawned')).toBe(false)
    expect(full.floor).toHaveLength(15)
  })

  it('memberi barang lepas kepada satu koki dan mengecualikan barang yang kedaluwarsa', () => {
    const state = createMatch(1)
    approach(state, 1, 5.5, 5.5)
    approach(state, 2, 5.5, 5.5)
    state.floor = [{ id: 1, item: 'pickle', position: { x: 5.5, y: 5.5 }, expiresAt: 20 }]
    stepMatch(state, both)
    expect(state.chefs[1].held).toBe('pickle')
    expect(state.chefs[2].held).toBeNull()
    expect(state.floor).toEqual([])
    state.floor = [{ id: 2, item: 'pickle', position: { x: 5.5, y: 5.5 }, expiresAt: 1 }]
    stepMatch(state, both)
    expect(state.floor).toEqual([])
    expect(state.chefs[2].held).toBeNull()
    expect(state.priority).toBe(2)
  })
})
