// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { getRequestQueryOptions } from '@pawhaven/frontend-core';
import { HTTP_STATUS } from '@pawhaven/shared';
import { showToast } from '@pawhaven/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ReportAnimal } from '../index';

import { sharedQueryKeys } from '@/shared/constants/sharedQueryKeys';
import { reverseGeocode } from '@/shared/utils/reverseGeocode';

const postMock = vi.hoisted(() => vi.fn());
const uploadPhotosMock = vi.hoisted(() => vi.fn());
const compressMock = vi.hoisted(() => vi.fn());

vi.mock('@/shared/utils/apiClient', () => ({
  apiClient: { post: postMock },
  uploadFiles: uploadPhotosMock,
}));

vi.mock('@pawhaven/ui', async () => {
  const actual = await vi.importActual('@pawhaven/ui');
  return {
    ...(actual as Record<string, unknown>),
    showToast: vi.fn(),
  };
});

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual('react-i18next');
  return {
    ...(actual as Record<string, unknown>),
    useTranslation: () => ({
      t: (key: string) => key,
      i18n: { language: 'en' },
    }),
  };
});

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...(actual as Record<string, unknown>),
    useNavigate: () => vi.fn(),
  };
});

vi.mock('lottie-react', () => ({ Lottie: () => null, default: () => null }));
vi.mock('lottie-web', () => ({ default: {} }));

vi.mock('browser-image-compression', () => ({ default: compressMock }));

vi.mock('@/shared/utils/reverseGeocode', () => ({ reverseGeocode: vi.fn() }));

const API_ERRORS = {
  badRequest: {
    type: 'BADREQUEST',
    status: HTTP_STATUS.BAD_REQUEST,
    code: 'REPORT_INVALID',
  },
  rateLimited: {
    type: 'RATELIMIT',
    status: HTTP_STATUS.TOO_MANY_REQUESTS,
    code: 'REPORT_RATE_LIMITED',
  },
  server: {
    type: 'SERVER',
    status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    code: 'REPORT_UNAVAILABLE',
  },
} as const;

const scrollToMock = vi.fn();
const originalGeolocation = navigator.geolocation;

const imageFile = (name: string) =>
  new File(['fake-image'], name, { type: 'image/jpeg' });

const createTestQueryClient = () =>
  new QueryClient(
    getRequestQueryOptions({
      refetchOnReconnect: false,
      refetchOnWindowFocus: false,
      maxRetry: 0,
    }),
  );

const renderPage = (queryClient = createTestQueryClient()) => {
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return {
    queryClient,
    ...render(<ReportAnimal />, { wrapper: Wrapper }),
  };
};

type User = ReturnType<typeof userEvent.setup>;

type FillValidFormOptions = {
  address?: string | null;
  animalType?: 'cat' | 'dog' | 'other';
  otherAnimalType?: string;
  urgent?: boolean;
  description?: string;
  contactEmail?: string;
};

const fillValidForm = async (
  user: User,
  options: FillValidFormOptions = {},
) => {
  if (options.address !== null) {
    await user.type(
      screen.getByTestId('form-input-address'),
      options.address ?? 'Central Park',
    );
  }
  if (options.animalType && options.animalType !== 'cat') {
    await user.click(
      screen.getByLabelText(`reportAnimal.${options.animalType}`),
    );
  }
  if (options.animalType === 'other') {
    await user.type(
      screen.getByTestId('form-input-otherAnimalType'),
      options.otherAnimalType ?? 'rabbit',
    );
  }
  await user.type(screen.getByTestId('form-input-coatColor'), 'black');
  await user.click(screen.getByLabelText('reportAnimal.size_small'));
  await user.click(screen.getByLabelText('reportAnimal.adult'));
  await user.click(screen.getByLabelText('reportAnimal.behavior_friendly'));
  const contactEmail = options.contactEmail ?? 'guest@example.com';
  if (contactEmail) {
    await user.type(
      screen.getByRole('textbox', { name: 'reportAnimal.email_label' }),
      contactEmail,
    );
  }
  await user.type(
    screen.getByRole('textbox', { name: 'reportAnimal.description_label' }),
    options.description ?? 'Found a stray cat',
  );

  if (options.urgent) {
    await user.click(screen.getByLabelText('reportAnimal.urgent_toggle'));
  }

  const fileInput = document.querySelector('input[type="file"]');
  if (!fileInput) {
    throw new Error('photo input not found');
  }
  await user.upload(fileInput as HTMLInputElement, [
    imageFile('a.jpg'),
    imageFile('b.jpg'),
  ]);
};

const submitForm = async (user: User) => {
  const submitButton = await screen.findByRole('button', {
    name: 'reportAnimal.submit',
  });
  await waitFor(() => expect(submitButton).toBeEnabled());
  await user.click(submitButton);
};

const fillAndSubmit = async (
  user: User,
  options: FillValidFormOptions = {},
) => {
  await fillValidForm(user, options);
  await submitForm(user);
};

beforeEach(() => {
  postMock.mockReset();
  uploadPhotosMock.mockReset();
  compressMock.mockReset();
  vi.mocked(reverseGeocode).mockReset();
  compressMock.mockImplementation(async (file: File) => file);
  uploadPhotosMock.mockImplementation((files: File[]) =>
    Promise.resolve({
      files: files.map((file) => ({
        key: `report-animal/${file.name}`,
        size: file.size,
        contentType: file.type,
      })),
    }),
  );
  vi.mocked(showToast).mockClear();
  scrollToMock.mockClear();
  window.scrollTo = scrollToMock;
  URL.createObjectURL = vi.fn(() => 'blob:photo');
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  vi.restoreAllMocks();
  if (originalGeolocation) {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: originalGeolocation,
    });
  } else {
    Reflect.deleteProperty(navigator, 'geolocation');
  }
});

describe('ReportAnimal submit feedback', () => {
  it('submits the DTO mapped by the real form with storage keys and optional fields', async () => {
    postMock.mockResolvedValueOnce({ id: 'stray-dto-001' });
    const user = userEvent.setup();
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(sharedQueryKeys.home.all(), {
      title: 'cached home',
    });
    queryClient.setQueryData(sharedQueryKeys.rescueCases.all(), []);
    renderPage(queryClient);

    await fillAndSubmit(user, {
      description: '  Found a stray cat  ',
    });

    expect(postMock).toHaveBeenCalledWith(
      '/core/report-animal',
      expect.objectContaining({
        animalType: 'cat',
        age: 'adult',
        size: 'small',
        animalCount: 1,
        appearance: { color: 'black' },
        location: { address: 'Central Park' },
        statusDescription: 'friendly',
        reporterPhotos: ['report-animal/a.jpg', 'report-animal/b.jpg'],
        description: 'Found a stray cat',
        contactInfo: { email: 'guest@example.com' },
      }),
    );
    expect(
      queryClient.getQueryState(sharedQueryKeys.home.all())?.isInvalidated,
    ).toBe(true);
    expect(
      queryClient.getQueryState(sharedQueryKeys.rescueCases.all())
        ?.isInvalidated,
    ).toBe(true);
  });

  it('omits optional contact information when the email field is blank', async () => {
    postMock.mockResolvedValueOnce({ id: 'stray-dto-004' });
    const user = userEvent.setup();
    renderPage();

    await fillAndSubmit(user, { contactEmail: '' });

    expect(postMock).toHaveBeenCalledWith(
      '/core/report-animal',
      expect.objectContaining({ contactInfo: {} }),
    );
  });

  it('submits the selected Other animal type and behavior through the real form', async () => {
    postMock.mockResolvedValueOnce({ id: 'stray-dto-002' });
    const user = userEvent.setup();
    renderPage();

    await fillAndSubmit(user, {
      animalType: 'other',
      otherAnimalType: 'rabbit',
    });

    expect(postMock).toHaveBeenCalledWith(
      '/core/report-animal',
      expect.objectContaining({
        animalType: 'rabbit',
        statusDescription: 'friendly',
      }),
    );
  });

  it('shows the urgent response guidance when the user marks the report urgent', async () => {
    const user = userEvent.setup();
    renderPage();

    expect(
      screen.queryByText('reportAnimal.response_note'),
    ).not.toBeInTheDocument();

    await user.click(screen.getByLabelText('reportAnimal.urgent_toggle'));

    expect(screen.getByText('reportAnimal.response_note')).toBeInTheDocument();
  });

  it('includes geolocation coordinates in the DTO when the user selects current location', async () => {
    postMock.mockResolvedValueOnce({ id: 'stray-dto-003' });
    vi.mocked(reverseGeocode).mockResolvedValueOnce('Central Park');
    const getCurrentPosition = vi.fn((success: PositionCallback) => {
      success({
        coords: {
          latitude: 40.7829,
          longitude: -73.9654,
        } as GeolocationCoordinates,
        timestamp: 0,
      } as GeolocationPosition);
    });
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition },
    });

    const user = userEvent.setup();
    renderPage();

    await user.click(
      screen.getByRole('button', {
        name: 'reportAnimal.use_current_location',
      }),
    );
    await waitFor(() =>
      expect(screen.getByTestId('form-input-address')).toHaveValue(
        'Central Park',
      ),
    );

    await fillAndSubmit(user, { address: null });

    expect(reverseGeocode).toHaveBeenCalledWith(40.7829, -73.9654, 'en');
    expect(postMock).toHaveBeenCalledWith(
      '/core/report-animal',
      expect.objectContaining({
        location: {
          address: 'Central Park',
          latitude: 40.7829,
          longitude: -73.9654,
        },
      }),
    );
  });

  it.each([
    ['400', API_ERRORS.badRequest],
    ['429', API_ERRORS.rateLimited],
    ['500', API_ERRORS.server],
  ])(
    'keeps the form editable and surfaces global feedback after HTTP %s',
    async (_status, error) => {
      postMock.mockRejectedValueOnce(error);
      const user = userEvent.setup();
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(sharedQueryKeys.home.all(), {
        title: 'cached home',
      });
      queryClient.setQueryData(sharedQueryKeys.rescueCases.all(), []);
      renderPage(queryClient);

      await fillAndSubmit(user);

      await waitFor(() => expect(showToast).toHaveBeenCalledTimes(1));
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(
        screen.queryByText('reportAnimal.success_title'),
      ).not.toBeInTheDocument();
      expect(screen.getByTestId('form-input-address')).toBeInTheDocument();
      expect(
        queryClient.getQueryState(sharedQueryKeys.home.all())?.isInvalidated,
      ).toBe(false);
      expect(
        queryClient.getQueryState(sharedQueryKeys.rescueCases.all())
          ?.isInvalidated,
      ).toBe(false);
    },
  );

  it('T4 reports failed photo upload without calling the API', async () => {
    uploadPhotosMock.mockRejectedValue(new Error('upload failed'));
    const user = userEvent.setup();
    renderPage();

    await fillAndSubmit(user);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('reportAnimal.photos_upload_failed');
    expect(postMock).not.toHaveBeenCalled();
    expect(screen.getByTestId('form-input-address')).toBeInTheDocument();

    const addButton = screen.getByRole('button', {
      name: 'common.imageUpload.add',
    });
    expect(alert.compareDocumentPosition(addButton)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(
      screen.getByRole('button', { name: 'reportAnimal.submit' }),
    ).not.toHaveAttribute('aria-busy');
  });

  it('T4b disables the submit button while photos upload without a loading state', async () => {
    uploadPhotosMock.mockImplementation(() => new Promise(() => {}));
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByTestId('form-input-address'), 'Central Park');
    const fileInput = document.querySelector('input[type="file"]');
    if (!fileInput) {
      throw new Error('photo input not found');
    }
    await user.upload(fileInput as HTMLInputElement, [imageFile('a.jpg')]);

    const submitButton = await screen.findByRole('button', {
      name: 'reportAnimal.submit',
    });
    await waitFor(() => expect(submitButton).toBeDisabled());
    expect(submitButton).not.toHaveAttribute('aria-busy');
    expect(
      screen.queryByText('reportAnimal.submitting'),
    ).not.toBeInTheDocument();
  });

  it('T4c shows the submit loading state only while the create request is pending', async () => {
    postMock.mockImplementation(() => new Promise(() => {}));
    const user = userEvent.setup();
    renderPage();

    await fillAndSubmit(user);

    const submittingButton = await screen.findByRole('button', {
      name: 'reportAnimal.submitting',
    });
    expect(submittingButton).toBeDisabled();
    expect(submittingButton).toHaveAttribute('aria-busy', 'true');
  });

  it('T4d clears the upload error when a new photo selection starts', async () => {
    uploadPhotosMock.mockRejectedValueOnce(new Error('upload failed'));
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByTestId('form-input-address'), 'Central Park');
    const fileInput = document.querySelector('input[type="file"]');
    if (!fileInput) {
      throw new Error('photo input not found');
    }
    await user.upload(fileInput as HTMLInputElement, [imageFile('a.jpg')]);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'reportAnimal.photos_upload_failed',
    );

    uploadPhotosMock.mockResolvedValue({
      files: [
        { key: 'report-animal/b.jpg', size: 1, contentType: 'image/jpeg' },
      ],
    });
    await user.upload(fileInput as HTMLInputElement, [imageFile('b.jpg')]);

    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('T4e keeps submit disabled while photos are still compressing', async () => {
    const releases: Array<() => void> = [];
    compressMock.mockImplementation(
      (file: File) =>
        new Promise<File>((resolve) => {
          releases.push(() => resolve(file));
        }),
    );
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByTestId('form-input-address'), 'Central Park');
    const fileInput = document.querySelector('input[type="file"]');
    if (!fileInput) {
      throw new Error('photo input not found');
    }
    await user.upload(fileInput as HTMLInputElement, [
      imageFile('a.jpg'),
      imageFile('b.jpg'),
    ]);

    expect(
      await screen.findByText('common.imageUpload.processing'),
    ).toBeVisible();
    const submitButton = screen.getByRole('button', {
      name: 'reportAnimal.submit',
    });
    expect(submitButton).toBeDisabled();
    expect(uploadPhotosMock).not.toHaveBeenCalled();

    await act(async () => {
      releases.forEach((release) => release());
    });

    await waitFor(() => expect(uploadPhotosMock).toHaveBeenCalledTimes(2));
    expect(
      screen.queryByText('common.imageUpload.processing'),
    ).not.toBeInTheDocument();
  });

  it('T5 shows the real case id returned by the server', async () => {
    postMock.mockResolvedValueOnce({ id: 'stray-abc123' });
    const user = userEvent.setup();
    renderPage();

    await fillAndSubmit(user);

    expect(
      await screen.findByText('reportAnimal.success_title'),
    ).toBeInTheDocument();
    expect(screen.getByText(/stray-abc123/)).toBeInTheDocument();
    expect(screen.queryByText(/REP-/)).not.toBeInTheDocument();
    expect(scrollToMock).toHaveBeenCalledWith(0, 0);
  });

  it('T6 refuses to show a success view when the response carries no id', async () => {
    postMock.mockResolvedValueOnce({});
    const user = userEvent.setup();
    renderPage();

    await fillAndSubmit(user);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('reportAnimal.submit_failed');
    expect(
      screen.queryByText('reportAnimal.success_title'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/REP-/)).not.toBeInTheDocument();
    expect(screen.getByTestId('form-input-address')).toBeInTheDocument();
  });

  it('T7 clears the pending error on retry and shows the server id', async () => {
    postMock
      .mockRejectedValueOnce(API_ERRORS.badRequest)
      .mockResolvedValueOnce({ id: 'stray-xyz789' });
    const user = userEvent.setup();
    renderPage();

    await fillAndSubmit(user);
    await waitFor(() => expect(showToast).toHaveBeenCalledTimes(1));

    await submitForm(user);

    expect(
      await screen.findByText('reportAnimal.success_title'),
    ).toBeInTheDocument();
    expect(screen.getByText(/stray-xyz789/)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
