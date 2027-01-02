import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { RootLayoutFooter } from '../RootLayoutFooter';

vi.mock('@pawhaven/frontend-core', () => ({
  Brand: ({ navigate }: { navigate: (to: string) => void }) => (
    <button type="button" onClick={() => navigate('/')}>
      brand-home
    </button>
  ),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

describe('RootLayoutFooter navigation', () => {
  it('uses router navigation for internal links and exposes safe external links', async () => {
    const user = userEvent.setup();
    const router = createMemoryRouter(
      [
        { path: '/', Component: RootLayoutFooter },
        {
          path: '/rescue-cases',
          Component: () => <h1>rescue-cases-page</h1>,
        },
      ],
      { initialEntries: ['/'] },
    );

    render(<RouterProvider router={router} />);

    const github = screen.getByRole('link', { name: 'footer.social.github' });
    expect(github).toHaveAttribute('href', 'https://github.com/aoda-zhang');
    expect(github).toHaveAttribute('target', '_blank');
    expect(github).toHaveAttribute('rel', 'noreferrer');

    await user.click(
      screen.getByRole('link', {
        name: 'footer.columns.platform.browse_rescues',
      }),
    );

    expect(
      await screen.findByRole('heading', { name: 'rescue-cases-page' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/rescue-cases');
  });
});
