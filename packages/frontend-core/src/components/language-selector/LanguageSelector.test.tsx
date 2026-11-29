// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LanguageSelector } from './LanguageSelector';

const changeLanguage = vi.hoisted(() => vi.fn());
const i18nState = vi.hoisted(() => ({
  resolvedLanguage: 'en-US' as string | undefined,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: {
      resolvedLanguage: i18nState.resolvedLanguage,
      language: 'en-US',
      changeLanguage,
    },
  }),
}));

// The UI barrel also pulls in the canvas-based lottie player, which jsdom cannot render.
vi.mock('@pawhaven/ui', () => ({
  Button: ({
    children,
    ...props
  }: { children?: ReactNode } & Record<string, unknown>) => {
    const domProps = Object.fromEntries(
      Object.entries(props).filter(
        ([name]) => name !== 'variant' && name !== 'loading',
      ),
    );
    return <button {...domProps}>{children}</button>;
  },
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

beforeEach(() => {
  changeLanguage.mockClear();
  i18nState.resolvedLanguage = 'en-US';
});

describe('LanguageSelector', () => {
  it('includes the visible language code in the trigger name', () => {
    render(<LanguageSelector />);

    expect(screen.getByRole('button')).toHaveAccessibleName(
      'EN — common.select_language',
    );
  });

  it('opens the language menu from the trigger', () => {
    render(<LanguageSelector />);

    const trigger = screen.getByRole('button');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    fireEvent.click(trigger);

    expect(screen.getByRole('menu')).toBeInTheDocument();
    expect(screen.getAllByRole('menuitemradio')).toHaveLength(3);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });

  it('changes the language and closes the menu when an option is chosen', () => {
    render(<LanguageSelector />);

    fireEvent.click(screen.getByRole('button'));
    fireEvent.click(screen.getByRole('menuitemradio', { name: /German/ }));

    expect(changeLanguage).toHaveBeenCalledWith('de-DE');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('closes the menu on Escape and on an outside click', () => {
    render(<LanguageSelector />);

    fireEvent.click(screen.getByRole('button'));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button'));
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('keeps the menu open on a key that is not Escape', () => {
    render(<LanguageSelector />);

    fireEvent.click(screen.getByRole('button'));
    fireEvent.keyDown(document, { key: 'Enter' });

    expect(screen.getByRole('menu')).toBeInTheDocument();
  });

  it('falls back to the current language when no resolved language is set', () => {
    i18nState.resolvedLanguage = undefined;
    render(<LanguageSelector />);

    fireEvent.click(screen.getByRole('button'));

    expect(
      screen.getByRole('menuitemradio', { name: /German/ }),
    ).toBeInTheDocument();
  });

  it('aligns the menu to the end when requested', () => {
    render(<LanguageSelector align="end" />);

    fireEvent.click(screen.getByRole('button'));

    expect(screen.getByRole('menu').parentElement).toHaveClass('right-0');
  });

  it('falls back to the language code when Intl.DisplayNames is unavailable', () => {
    vi.spyOn(Intl, 'DisplayNames').mockImplementation(() => {
      throw new Error('unsupported');
    });
    render(<LanguageSelector />);

    fireEvent.click(screen.getByRole('button'));

    expect(screen.getByText('de-DE')).toBeInTheDocument();
  });
});
