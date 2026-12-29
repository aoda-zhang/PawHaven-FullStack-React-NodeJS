import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { RescueGuide } from '../index';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('../components/RescueGuideDownloads', () => ({
  RescueGuideDownloads: () => <div data-testid="guide-downloads" />,
}));

vi.mock('../components/RescueSteps', () => ({
  RescueSteps: () => <div data-testid="rescue-steps" />,
}));

describe('RescueGuide page', () => {
  it('renders the translated page sections and their content widgets', () => {
    const { rerender } = render(<RescueGuide />);
    rerender(<RescueGuide />);

    expect(screen.getByText('rescueGuide.eyebrow')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'rescueGuide.title' }),
    ).toBeInTheDocument();
    expect(screen.getByText('rescueGuide.intro')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'rescueGuide.steps_title' }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('rescue-steps')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'rescueGuide.documents_title' }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('guide-downloads')).toBeInTheDocument();
  });
});
