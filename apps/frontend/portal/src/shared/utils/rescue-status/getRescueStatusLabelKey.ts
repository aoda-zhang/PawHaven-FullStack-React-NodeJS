import type { AnimalStatus } from '@pawhaven/shared/types';

const STATUS_LABEL_KEYS: Record<AnimalStatus, string> = {
  pendingReview: 'rescueStatus.pending_review',
  needsHelp: 'rescueStatus.needs_help',
  rejected: 'rescueStatus.rejected',
  rescueInProgress: 'rescueStatus.rescue_in_progress',
  underTreatment: 'rescueStatus.under_treatment',
  recovering: 'rescueStatus.recovering',
  awaitingAdoption: 'rescueStatus.awaiting_adoption',
  adopted: 'rescueStatus.adopted',
  deceased: 'rescueStatus.deceased',
};

export const getRescueStatusLabelKey = (status: AnimalStatus): string =>
  STATUS_LABEL_KEYS[status];
