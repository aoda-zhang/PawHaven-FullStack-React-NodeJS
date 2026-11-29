// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import type { RescueDetail } from '@pawhaven/shared/types';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AnimalBasicInfo } from '../components/AnimalBasicInfo';

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual('react-i18next');
  return {
    ...(actual as Record<string, unknown>),
    useTranslation: () => ({
      t: (key: string) => key,
      i18n: { language: 'en-US' },
    }),
  };
});

const buildAnimal = (overrides: Partial<RescueDetail> = {}): RescueDetail => ({
  id: 'PAW-0001',
  animalType: 'cat',
  age: 'adult',
  status: 'needsHelp',
  statusDescription: null,
  description: 'Injured cat found near the park',
  size: 'medium',
  animalCount: 1,
  appearance: { color: 'ginger' },
  location: { address: 'PawHaven Street 1' },
  photos: [],
  distance: 1.2,
  reporter: { reporterId: 'user-1', reporterName: 'PawRescuer' },
  reportedAt: '2026-09-16T10:00:00.000Z',
  ...overrides,
});

// The schema requires these fields, but the tile hides a row when the API
// returns an empty value, so the defensive branches are exercised directly.
const asPartial = (overrides: Record<string, unknown>): RescueDetail =>
  ({ ...buildAnimal(), ...overrides }) as unknown as RescueDetail;

describe('AnimalBasicInfo', () => {
  it('renders the optional attributes when they are present', () => {
    render(<AnimalBasicInfo animal={buildAnimal()} />);

    expect(screen.getByText('rescueDetail.size')).toBeInTheDocument();
    expect(screen.getByText('rescueDetail.coat_color')).toBeInTheDocument();
    expect(screen.getByText('rescueDetail.age')).toBeInTheDocument();
  });

  it('hides empty attributes and keeps the behaviour note', () => {
    render(
      <AnimalBasicInfo
        animal={asPartial({
          size: '',
          age: undefined,
          animalCount: 0,
          appearance: undefined,
          statusDescription: 'Shy but calm',
        })}
      />,
    );

    expect(screen.queryByText('rescueDetail.size')).not.toBeInTheDocument();
    expect(
      screen.queryByText('rescueDetail.coat_color'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('rescueDetail.age')).not.toBeInTheDocument();
    expect(screen.getByText('Shy but calm')).toBeInTheDocument();
  });

  it('hides the coat colour when the appearance colour is empty', () => {
    render(
      <AnimalBasicInfo animal={asPartial({ appearance: { color: '' } })} />,
    );

    expect(
      screen.queryByText('rescueDetail.coat_color'),
    ).not.toBeInTheDocument();
  });
});
