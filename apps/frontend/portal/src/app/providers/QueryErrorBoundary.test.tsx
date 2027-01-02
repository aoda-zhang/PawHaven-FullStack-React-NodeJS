import '@testing-library/jest-dom/vitest';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { QueryErrorBoundary } from './QueryErrorBoundary';

vi.mock('@pawhaven/frontend-core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@pawhaven/frontend-core')>()),
  SystemError: ({
    error,
    footer,
  }: {
    error: Error;
    footer: React.ReactNode;
  }) => (
    <section role="alert">
      <p>{error.message}</p>
      {footer}
    </section>
  ),
}));

vi.mock('@/app/layout/RootLayoutFooter', () => ({
  RootLayoutFooter: () => <footer>error-footer</footer>,
}));

const BrokenQueryContent = () => {
  throw new Error('Unable to load rescue detail');
};

describe('QueryErrorBoundary', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the system error and footer when query-backed content throws', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const queryClient = new QueryClient();

    render(
      <QueryClientProvider client={queryClient}>
        <QueryErrorBoundary>
          <BrokenQueryContent />
        </QueryErrorBoundary>
      </QueryClientProvider>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Unable to load rescue detail',
    );
    expect(screen.getByText('error-footer')).toBeInTheDocument();
  });
});
