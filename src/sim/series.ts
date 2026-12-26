import type { Settings } from './catalog'
import { result, type Outcome } from './match'
import type { MatchState, PlayerId } from './model'

export type RoundResult = Outcome & { round: number, tick: number }
export type Series = { rounds: RoundResult[], wins: Record<PlayerId, number>, complete: boolean, winner: PlayerId | null, bestTeam: number }
export const newSeries = (bestTeam = 0): Series => ({ rounds: [], wins: { 1: 0, 2: 0 }, complete: false, winner: null, bestTeam })

export function recordRound(series: Series, state: MatchState, settings: Settings) {
  if (series.complete || series.rounds.some(round => round.round === state.round)) return
  const outcome = result(state)
  series.rounds.push({ ...outcome, tick: state.tick, round: state.round })
  if (outcome.winner) series.wins[outcome.winner] += 1
  if (outcome.team) series.bestTeam = Math.max(series.bestTeam, outcome.scores[1] + outcome.scores[2])
  const need = settings.bestOf === 3 ? 2 : 1
  series.complete = settings.bestOf === 1 || series.wins[1] >= need || series.wins[2] >= need || outcome.winner === null
  if (series.complete) series.winner = outcome.winner
}
