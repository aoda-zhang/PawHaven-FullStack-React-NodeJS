// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import type { ReportAnimalFormValues } from '@pawhaven/shared/types';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FormProvider, useForm } from 'react-hook-form';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LocationSection } from '../components/LocationSection';

import { apiClient } from '@/shared/utils/apiClient';

vi.mock('@/shared/utils/apiClient', () => ({
  apiClient: { get: vi.fn() },
}));

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en' },
  }),
}));

const originalGeolocation = navigator.geolocation;

const renderLocation = () => {
  const state: {
    address: string | undefined;
    latitude: number | null | undefined;
    longitude: number | null | undefined;
  } = { address: undefined, latitude: null, longitude: null };

  const Form = () => {
    const form = useForm<ReportAnimalFormValues>({
      defaultValues: {
        address: '',
        latitude: null,
        longitude: null,
      },
    });
    state.address = form.watch('address');
    state.latitude = form.watch('latitude');
    state.longitude = form.watch('longitude');

    return (
      <FormProvider {...form}>
        <LocationSection />
      </FormProvider>
    );
  };

  return { ...render(<Form />), state };
};

const currentPosition = (): GeolocationPosition =>
  ({
    coords: {
      latitude: 40.7829,
      longitude: -73.9654,
    },
    timestamp: 0,
  }) as GeolocationPosition;

const installGeolocation = (
  getCurrentPosition: Geolocation['getCurrentPosition'],
) => {
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition },
  });
};

describe('LocationSection user journey', () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
  });

  afterEach(() => {
    if (originalGeolocation) {
      Object.defineProperty(navigator, 'geolocation', {
        configurable: true,
        value: originalGeolocation,
      });
    } else {
      Reflect.deleteProperty(navigator, 'geolocation');
    }
  });

  it('stores the coordinates and resolved address after the user shares their location', async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.get).mockResolvedValueOnce({ address: 'Central Park' });
    installGeolocation((success) => success(currentPosition()));
    const { state } = renderLocation();

    await user.click(
      screen.getByRole('button', { name: 'reportAnimal.use_current_location' }),
    );

    expect(await screen.findByText('Central Park')).toBeInTheDocument();
    expect(state).toMatchObject({
      address: 'Central Park',
      latitude: 40.7829,
      longitude: -73.9654,
    });
    expect(apiClient.get).toHaveBeenCalledWith('/core/geocode/reverse', {
      lat: 40.7829,
      lon: -73.9654,
      lang: 'en',
    });
  });

  it('shows a geolocation error when the browser denies access', async () => {
    const user = userEvent.setup();
    installGeolocation((_success, error) => {
      if (!error) {
        throw new Error(
          'The browser geolocation error callback was not provided',
        );
      }
      error({
        code: 1,
        message: 'Permission denied',
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
      });
    });
    renderLocation();

    await user.click(
      screen.getByRole('button', { name: 'reportAnimal.use_current_location' }),
    );

    expect(
      await screen.findByText('reportAnimal.geolocation_error'),
    ).toBeInTheDocument();
    expect(apiClient.get).not.toHaveBeenCalled();
  });

  it('keeps the coordinates and shows a fallback when reverse geocoding fails', async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.get).mockRejectedValueOnce(
      new Error('geocoder unavailable'),
    );
    installGeolocation((success) => success(currentPosition()));
    const { state } = renderLocation();

    await user.click(
      screen.getByRole('button', { name: 'reportAnimal.use_current_location' }),
    );

    expect(
      await screen.findByText('reportAnimal.geocoding_failed'),
    ).toBeInTheDocument();
    expect(screen.getByText('reportAnimal.map_preview')).toBeInTheDocument();
    expect(state).toMatchObject({
      latitude: 40.7829,
      longitude: -73.9654,
    });
  });

  it('explains when browser geolocation is unavailable', async () => {
    const user = userEvent.setup();
    Reflect.deleteProperty(navigator, 'geolocation');
    renderLocation();

    await user.click(
      screen.getByRole('button', { name: 'reportAnimal.use_current_location' }),
    );

    expect(
      await screen.findByText('reportAnimal.geolocation_error'),
    ).toBeInTheDocument();
    expect(apiClient.get).not.toHaveBeenCalled();
  });
});
