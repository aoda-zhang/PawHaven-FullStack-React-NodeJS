// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Loading } from '../Loading';

vi.mock('lottie-react', () => ({
  Lottie: ({ autoplay, loop }: { autoplay?: boolean; loop?: boolean }) => (
    <div
      data-testid="lottie-animation"
      data-autoplay={String(autoplay)}
      data-loop={String(loop)}
    />
  ),
}));

describe('Loading', () => {
  it('renders a local circular spinner by default', () => {
    render(<Loading label="Loading rescue data" />);

    expect(
      screen.getByRole('status', { name: 'Loading rescue data' }),
    ).toHaveClass('inline-flex', 'size-5');
    expect(screen.queryByTestId('lottie-animation')).not.toBeInTheDocument();
    expect(screen.getByRole('status').querySelector('svg')).toHaveClass(
      'animate-spin',
      'size-full',
    );
  });

  it('renders the global animal animation when explicitly requested', () => {
    render(<Loading type="global" label="Loading rescue data" />);

    expect(
      screen.getByRole('status', { name: 'Loading rescue data' }),
    ).toHaveClass('fixed', 'inset-0', 'bg-background/80');
    expect(screen.getByTestId('lottie-animation')).toHaveAttribute(
      'data-autoplay',
      'true',
    );
    expect(screen.getByTestId('lottie-animation')).toHaveAttribute(
      'data-loop',
      'true',
    );
  });

  it('renders a local circular spinner without the animal animation', () => {
    render(<Loading type="local" label="Loading guide" className="size-8" />);

    expect(screen.getByRole('status', { name: 'Loading guide' })).toHaveClass(
      'inline-flex',
      'size-8',
    );
    expect(screen.queryByTestId('lottie-animation')).not.toBeInTheDocument();
    expect(screen.getByRole('status').querySelector('svg')).toHaveClass(
      'animate-spin',
      'size-full',
    );
  });
});
