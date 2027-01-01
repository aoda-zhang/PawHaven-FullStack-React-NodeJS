import { AnimalStatusSchema } from '@pawhaven/shared/types';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { StatusBadge } from './StatusBadge';

vi.mock('@pawhaven/ui', () => ({
  cn: (...classNames: string[]) => classNames.filter(Boolean).join(' '),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));

describe('StatusBadge', () => {
  it('renders the label for every supported rescue status', () => {
    const renderBadges = () => (
      <div>
        {AnimalStatusSchema.options.map((status) => (
          <StatusBadge key={status} status={status} />
        ))}
      </div>
    );
    const { rerender } = render(renderBadges());
    rerender(renderBadges());

    const statusLabelKeys = {
      pendingReview: 'rescueStatus.pending_review',
      needsHelp: 'rescueStatus.needs_help',
      rejected: 'rescueStatus.rejected',
      rescueInProgress: 'rescueStatus.rescue_in_progress',
      underTreatment: 'rescueStatus.under_treatment',
      recovering: 'rescueStatus.recovering',
      awaitingAdoption: 'rescueStatus.awaiting_adoption',
      adopted: 'rescueStatus.adopted',
      deceased: 'rescueStatus.deceased',
    } as const;

    AnimalStatusSchema.options.forEach((status) => {
      expect(screen.getByText(statusLabelKeys[status])).toBeInTheDocument();
    });
  });
});
