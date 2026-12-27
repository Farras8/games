import type { Settings } from './catalog'
import { result, type Outcome } from './match'
import type { MatchState, PlayerId } from './model'
import { PARTY_GAMES, type PartyGame } from './party'

export type RoundResult = Outcome & { round: number, tick: number, game?: PartyGame }
export type Series = { rounds: RoundResult[], wins: Record<PlayerId, number>, complete: boolean, winner: PlayerId | null, bestTeam: number,
  partyOrder?: PartyGame[] }
export const newSeries = (bestTeam = 0): Series => ({ rounds: [], wins: { 1: 0, 2: 0 }, complete: false, winner: null, bestTeam })

export function settingsForRound(series: Series, settings: Settings): Settings {
  if (!settings.partySeries || settings.mode !== 'party') return settings
  if (!series.partyOrder) {
    const games = (Object.keys(PARTY_GAMES) as PartyGame[]).filter(game => game !== 'blind')
    for (let index = games.length - 1; index > 0; index--) {
      const choice = Math.floor(Math.random() * (index + 1))
      ;[games[index], games[choice]] = [games[choice], games[index]]
    }
    series.partyOrder = games.slice(0, 5)
  }
  return { ...settings, party: series.partyOrder[Math.min(4, series.wins[1] + series.wins[2])] }
}

export function recordRound(series: Series, state: MatchState, settings: Settings) {
  if (series.complete || series.rounds.some(round => round.round === state.round)) return
  const outcome = result(state)
  series.rounds.push({ ...outcome, tick: state.tick, round: state.round, ...(state.party ? { game: state.party.game } : {}) })
  if (outcome.winner) series.wins[outcome.winner] += 1
  if (outcome.team || outcome.voyage) series.bestTeam = Math.max(series.bestTeam, outcome.scores[1] + outcome.scores[2])
  if (settings.mode === 'party' && settings.partySeries) {
    series.complete = series.wins[1] >= 3 || series.wins[2] >= 3
    if (series.complete) series.winner = outcome.winner
    return
  }
  const need = settings.bestOf === 3 ? 2 : 1
  series.complete = settings.bestOf === 1 || series.wins[1] >= need || series.wins[2] >= need || outcome.winner === null
  if (series.complete) series.winner = outcome.winner
}
