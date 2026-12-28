import { describe, expect, it } from 'vitest'
import { GameSelection } from '../server/game-selection'

describe('room game selection', () => {
  it('requires the other seat and both downloads before committing each switch', () => {
    const selection = new GameSelection<'dapur' | 'fixture'>('dapur', () => true)
    for (let index = 0; index < 10; index += 1) {
      const id = 'request-' + index
      const destination = index % 2 === 0 ? 'fixture' : 'dapur'
      expect(selection.propose(2, destination, id, true, 10).ok).toBe(true)
      expect(selection.propose(1, destination, 'concurrent', true, 11).ok).toBe(false)
      expect(selection.respond(2, id, 'accept', 12).ok).toBe(false)
      expect(selection.respond(1, id, 'accept', 13).ok).toBe(true)
      expect(selection.loaded(1, id, true, true, 14).ok).toBe(true)
      expect(selection.gameEpoch).toBe(index)
      expect(selection.loaded(2, id, true, true, 15).ok).toBe(true)
      expect(selection.gameId).toBe(destination)
      expect(selection.gameEpoch).toBe(index + 1)
      expect(selection.loaded(2, id, true, true, 16).ok).toBe(false)
    }
  })

  it('keeps the original game on decline, disconnect, timeout and load failure', () => {
    const selection = new GameSelection<'dapur' | 'fixture'>('dapur', () => true)
    selection.propose(1, 'fixture', 'a', true, 0)
    selection.respond(2, 'a', 'decline', 1)
    selection.propose(1, 'fixture', 'b', true, 2)
    selection.cancel('Koneksi terputus')
    selection.propose(1, 'fixture', 'c', true, 3)
    expect(selection.tick(20_003)).toBe(true)
    selection.propose(1, 'fixture', 'd', true, 20_004)
    selection.respond(2, 'd', 'accept', 20_005)
    selection.loaded(1, 'd', false, true, 20_006)
    expect(selection.loaded(2, 'd', true, true, 20_007).ok).toBe(false)
    expect(selection.gameId).toBe('dapur')
    expect(selection.gameEpoch).toBe(0)
    expect(selection.proposal).toBeNull()
  })
})
