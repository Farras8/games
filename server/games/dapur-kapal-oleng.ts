import { DEFAULT_SETTINGS, parseSettings } from '../../src/sim/catalog'
import { createMatch, result, stepMatch } from '../../src/sim/match'
import type { MatchState, PlayerId } from '../../src/sim/model'
import { HZ } from '../../src/sim/rules'

export const dapur = {
  create: createMatch,
  step: stepMatch,
  result,
  defaults: () => ({ ...DEFAULT_SETTINGS }),
  parseSettings,
  view(match: MatchState, player: PlayerId): MatchState {
    const party = match.party
    if (party?.game !== 'blind' || player === (match.tick < 30 * HZ ? 1 : 2)) return match
    return {
      ...match,
      party: { ...party, seed: 0 },
      expansion: { ...match.expansion!, seed: 0, random: 0 },
    }
  },
}
