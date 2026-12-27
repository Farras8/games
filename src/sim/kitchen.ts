import type { MatchEvent, MatchState, PlayerId } from './model'
import { comboFor } from './expansion'
import { DISHES, HZ, MENU, PLAYERS } from './rules'

export function score(state: MatchState, player: PlayerId) {
  if (state.expansion) return state.expansion.transactions
    .reduce((sum, entry) => sum + (entry.player === player ? entry.points : 0), 0)
  return DISHES.reduce((sum, dish) => sum + (state.chefs[player].served[dish] ?? 0) * MENU[dish].points, 0)
}

export function finishProcesses(state: MatchState, events: MatchEvent[]) {
  for (const player of PLAYERS) {
    const chef = state.chefs[player]
    if (!chef.chopping || chef.chopping.finishAt > state.tick) continue
    chef.held = chef.held === 'cucumber' ? 'pickle' : 'skeweredShrimp'
    chef.chopping = null
    events.push({ kind: 'chopped', player })
  }

  const stove = state.stove
  if (stove.kind === 'empty') return
  if (state.tick >= stove.burnAt) {
    state.stove = { kind: 'empty' }
    if (state.expansion) {
      state.expansion.burnt += 1
      comboFor(state.expansion, stove.owner).count = 0
    }
    events.push({ kind: 'burnt', player: stove.owner, dish: stove.dish })
  } else if (state.tick === stove.readyAt) {
    if (state.expansion?.freezeCook) {
      state.expansion.freezeCook = false
      stove.burnAt += 4 * HZ
    }
    events.push({ kind: 'ready', player: stove.owner, dish: stove.dish })
  }
}
