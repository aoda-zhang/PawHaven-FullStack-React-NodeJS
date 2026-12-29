// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Loading } from '../Loading';

vi.mock('lottie-react', () => ({
  Lottie: ({
    autoplay,
    loop,
    'aria-hidden': ariaHidden,
  }: {
    autoplay?: boolean;
    loop?: boolean;
    'aria-hidden'?: boolean | 'true';
  }) => (
    <div
      data-testid="lottie-animation"
      data-autoplay={String(autoplay)}
      data-loop={String(loop)}
      aria-hidden={ariaHidden}
    />
  ),
}));

describe('Loading', () => {
  it('renders an accessible global animal animation by default', () => {
    const { container } = render(<Loading />);

    expect(container.firstChild).toHaveClass(
      'fixed',
      'inset-0',
      'bg-background/80',
    );
    expect(screen.getByRole('status')).toHaveTextContent('Loading');
    expect(screen.getByRole('status')).toHaveAttribute('aria-atomic', 'true');
    expect(screen.getByTestId('lottie-animation')).toHaveAttribute(
      'data-autoplay',
      'true',
    );
    expect(screen.getByTestId('lottie-animation')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });

  it('renders the global animal animation when explicitly requested', () => {
    const { container } = render(<Loading type="global" />);

    expect(container.firstChild).toHaveClass(
      'fixed',
      'inset-0',
      'bg-background/80',
    );
    expect(screen.getByRole('status')).toHaveTextContent('Loading');
    expect(screen.getByTestId('lottie-animation')).toHaveAttribute(
      'data-autoplay',
      'true',
    );
    expect(screen.getByTestId('lottie-animation')).toHaveAttribute(
      'data-loop',
      'true',
    );
  });

  it('renders a decorative local circular spinner without the animal animation', () => {
    const { container } = render(<Loading type="local" className="size-8" />);

    expect(container.firstChild).toHaveClass('inline-flex', 'size-8');
    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('svg')).toHaveClass('text-primary');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByTestId('lottie-animation')).not.toBeInTheDocument();
    expect(container.querySelector('svg')).toHaveClass(
      'animate-spin',
      'size-full',
    );
  });
});
