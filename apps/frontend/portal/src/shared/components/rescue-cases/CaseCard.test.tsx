import type { RescueListItem } from '@pawhaven/shared/types';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { CaseCard } from './CaseCard';

vi.mock('react-i18next', async () => {
  const actual =
    await vi.importActual<typeof import('react-i18next')>('react-i18next');
  return {
    ...actual,
    useTranslation: () => ({
      t: (key: string) => key,
      i18n: { language: 'en-US' },
    }),
  };
});

const createCase = (
  id: string,
  image: string,
  distance: number,
): RescueListItem => ({
  id,
  title: `Rescue case ${id}`,
  image,
  status: 'needsHelp',
  animalType: 'cat',
  location: 'Test location',
  description: 'Test description',
  reporterId: 'Tester',
  reportedAt: '2026-12-27T10:00:00.000Z',
  distance,
});

describe('CaseCard', () => {
  it('renders every image and distance combination', () => {
    const renderCards = () => (
      <div>
        <CaseCard
          caseData={createCase('image-distance', '/cat.jpg', 1.2)}
          onClick={vi.fn()}
        />
        <CaseCard
          caseData={createCase('no-image-distance', '', 1.2)}
          onClick={vi.fn()}
        />
        <CaseCard
          caseData={createCase('image-no-distance', '/dog.jpg', 0)}
          onClick={vi.fn()}
        />
        <CaseCard
          caseData={createCase('no-image-no-distance', '', 0)}
          onClick={vi.fn()}
        />
      </div>
    );
    const { rerender } = render(renderCards());
    rerender(renderCards());

    expect(
      screen.getByRole('img', { name: 'Rescue case image-distance' }),
    ).toHaveAttribute('src', '/cat.jpg');
    expect(
      screen.queryByRole('img', { name: 'Rescue case no-image-distance' }),
    ).toBeNull();
    expect(
      screen.getByRole('img', { name: 'Rescue case image-no-distance' }),
    ).toHaveAttribute('src', '/dog.jpg');
    expect(
      screen.queryByRole('img', { name: 'Rescue case no-image-no-distance' }),
    ).toBeNull();

    expect(screen.getAllByText('1.2 km')).toHaveLength(2);
    expect(screen.queryByText('0 km')).toBeNull();
  });

  it('passes the selected case id to the click handler', () => {
    const onClick = vi.fn();
    render(
      <CaseCard
        caseData={createCase('PAW-123', '/cat.jpg', 1)}
        onClick={onClick}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Rescue case PAW-123' }),
    );

    expect(onClick).toHaveBeenCalledExactlyOnceWith('PAW-123');
  });
});
