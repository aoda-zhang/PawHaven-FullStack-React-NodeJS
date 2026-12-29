import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { RescueGuideDownloads } from '../components/RescueGuideDownloads';
import type { RescueGuideDownloadItem } from '../types';

vi.mock('../constants', async () => {
  const actual = await vi.importActual<typeof import('../constants')>(
    '../constants',
  );
  return {
    ...actual,
    rescueGuidePresentations: {
      rescueGuide: actual.rescueGuidePresentations.rescueGuide,
      firstAid: {
        icon: undefined as unknown as typeof actual.rescueGuidePresentations.firstAid.icon,
      },
      kittenCare: actual.rescueGuidePresentations.kittenCare,
    },
  };
});

vi.mock('../components/GuideDownloadCard', async () => {
  const constants = await vi.importActual<typeof import('../constants')>(
    '../constants',
  );
  return {
    GuideDownloadCard: ({ item }: { item: RescueGuideDownloadItem }) => (
      <article
        data-testid="guide-download-card"
        data-slug={item.slug}
        data-default-icon={String(
          item.icon === constants.rescueGuideDefaultIcon,
        )}
      >
        <h2>{item.titleKey}</h2>
        <span>{item.fileName}</span>
      </article>
    ),
  };
});

describe('RescueGuideDownloads', () => {
  it('maps every catalog entry to its guide download card', () => {
    const { rerender } = render(<RescueGuideDownloads />);
    rerender(<RescueGuideDownloads />);

    const cards = screen.getAllByTestId('guide-download-card');

    expect(cards).toHaveLength(4);
    expect(cards.map((card) => card.getAttribute('data-slug'))).toEqual([
      'rescueGuide',
      'firstAid',
      'kittenCare',
      'injuryResponse',
    ]);
    expect(
      screen.getByText('PawHaven-First-Aid-Reference'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('rescueGuide.documents.injuryResponse.title'),
    ).toBeInTheDocument();
    const firstAidCard = cards.find(
      (card) => card.getAttribute('data-slug') === 'firstAid',
    );
    const injuryResponseCard = cards.find(
      (card) => card.getAttribute('data-slug') === 'injuryResponse',
    );

    const kittenCareCard = cards.find(
      (card) => card.getAttribute('data-slug') === 'kittenCare',
    );

    expect(firstAidCard).toHaveAttribute('data-default-icon', 'true');
    expect(injuryResponseCard).toHaveAttribute('data-default-icon', 'true');
    expect(kittenCareCard).toHaveAttribute('data-default-icon', 'false');
  });
});
