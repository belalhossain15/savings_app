import type { ChallengeRound, ChallengeSaving } from '@/types/domain';

/** A saving together with the round it belongs to, used by edit/delete dialogs. */
export interface ChallengeSavingTarget {
  saving: ChallengeSaving;
  round: ChallengeRound;
}
