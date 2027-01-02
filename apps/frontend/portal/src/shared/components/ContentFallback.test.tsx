import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { ContentFallback } from './ContentFallback';

vi.mock('@pawhaven/frontend-core', () => ({
  SystemError: ({
    error,
    footer,
  }: {
    error: Error;
    footer: React.ReactNode;
  }) => (
    <section>
      <p>{error.message}</p>
      {footer}
    </section>
  ),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

describe('ContentFallback', () => {
  it('shows the failure and lets the user retry the failed content', async () => {
    const user = userEvent.setup();
    const resetErrorBoundary = vi.fn();

    render(
      <ContentFallback
        error={new Error('Unable to load rescue content')}
        resetErrorBoundary={resetErrorBoundary}
      />,
    );

    expect(
      screen.getByText('Unable to load rescue content'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'common.retry' }));

    expect(resetErrorBoundary).toHaveBeenCalledOnce();
  });
});
