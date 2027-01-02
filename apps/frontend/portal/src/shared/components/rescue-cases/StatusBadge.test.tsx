// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { AnimalStatusSchema } from '@pawhaven/shared/types';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { StatusBadge } from './StatusBadge';

vi.mock('@pawhaven/ui', () => ({
  cn: (...classes: Array<string | undefined>) =>
    classes.filter(Boolean).join(' '),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));

const expectedClasses = {
  pendingReview: [
    'bg-rescue-status-pending-review',
    'text-rescue-status-pending-review-foreground',
  ],
  needsHelp: [
    'bg-rescue-status-needs-help',
    'text-rescue-status-needs-help-foreground',
  ],
  rejected: [
    'bg-rescue-status-rejected',
    'text-rescue-status-rejected-foreground',
  ],
  rescueInProgress: [
    'bg-rescue-status-rescue-in-progress',
    'text-rescue-status-rescue-in-progress-foreground',
  ],
  underTreatment: [
    'bg-rescue-status-under-treatment',
    'text-rescue-status-under-treatment-foreground',
  ],
  recovering: [
    'bg-rescue-status-recovering',
    'text-rescue-status-recovering-foreground',
  ],
  awaitingAdoption: [
    'bg-rescue-status-awaiting-adoption',
    'text-rescue-status-awaiting-adoption-foreground',
  ],
  adopted: [
    'bg-rescue-status-adopted',
    'text-rescue-status-adopted-foreground',
  ],
  deceased: [
    'bg-rescue-status-deceased',
    'text-rescue-status-deceased-foreground',
  ],
} as const;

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

describe('StatusBadge', () => {
  it('renders the correct label and foreground/background tokens for every rescue status', () => {
    render(
      <div>
        {AnimalStatusSchema.options.map((status) => (
          <StatusBadge key={status} status={status} />
        ))}
      </div>,
    );

    AnimalStatusSchema.options.forEach((status) => {
      const badge = screen.getByText(statusLabelKeys[status]);

      expect(badge).toBeInTheDocument();
      expect(badge).toHaveClass(...expectedClasses[status]);
    });
  });
});
