import type { AnimalReportDto } from '@pawhaven/shared/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useCreateReportAnimal } from '../api/reportAnimal.mutations';

import { sharedQueryKeys } from '@/shared/constants/sharedQueryKeys';

vi.mock('../api/reportAnimal.api', () => ({
  createReportAnimal: vi.fn().mockResolvedValue({ id: 'rescue-123' }),
}));

const reportPayload: AnimalReportDto = {
  animalType: 'dog',
  age: 'adult',
  size: 'medium',
  animalCount: 1,
  appearance: { color: 'brown' },
  location: {
    address: 'PawHaven Street 1',
    latitude: 52.52,
    longitude: 13.405,
  },
  status: 'friendly',
  description: 'A dog needs help',
  reporterPhotos: ['report-animal/a.jpg', 'report-animal/b.jpg'],
  contactInfo: { email: 'reporter@example.com' },
};

describe('Report Animal mutation cache contract', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    queryClient.setQueryData(sharedQueryKeys.home.all(), { heroStats: {} });
    queryClient.setQueryData(['rescueCases'], { items: [] });
  });

  it('invalidates the affected Home aggregate and preserves the public Rescue Cases list', async () => {
    const Wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    Wrapper.displayName = 'ReportAnimalMutationTestWrapper';
    const { result } = renderHook(() => useCreateReportAnimal(), {
      wrapper: Wrapper,
    });

    await act(async () => {
      await result.current.mutateAsync(reportPayload);
    });

    expect(
      queryClient.getQueryState(sharedQueryKeys.home.all())?.isInvalidated,
    ).toBe(true);
    expect(queryClient.getQueryData(sharedQueryKeys.home.all())).toEqual({
      heroStats: {},
    });
    expect(queryClient.getQueryState(['rescueCases'])?.isInvalidated).toBe(
      false,
    );
    expect(queryClient.getQueryData(['rescueCases'])).toEqual({ items: [] });
  });
});
