import '@testing-library/jest-dom/vitest';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RescueGuideDownloads } from '../components/RescueGuideDownloads';

import { apiClient } from '@/shared/utils/apiClient';

const mocks = vi.hoisted(() => ({ showToast: vi.fn() }));

vi.mock('@/shared/utils/apiClient', () => ({
  apiClient: { postBlob: vi.fn() },
}));

vi.mock('@pawhaven/ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@pawhaven/ui')>()),
  showToast: mocks.showToast,
}));

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (key: string) => key }),
}));

const originalCreateObjectURL = URL.createObjectURL;
const originalRevokeObjectURL = URL.revokeObjectURL;

const installBlobUrlApi = () => {
  const createObjectURL = vi.fn(() => 'blob:guide-preview');
  const revokeObjectURL = vi.fn();
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: createObjectURL,
  });
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    value: revokeObjectURL,
  });
  return { createObjectURL, revokeObjectURL };
};

const renderDownloads = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <RescueGuideDownloads />
    </QueryClientProvider>,
  );
};

describe('RescueGuideDownloads user journeys', () => {
  beforeEach(() => {
    vi.mocked(apiClient.postBlob).mockReset();
    mocks.showToast.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalCreateObjectURL) {
      Object.defineProperty(URL, 'createObjectURL', {
        configurable: true,
        value: originalCreateObjectURL,
      });
    } else {
      Reflect.deleteProperty(URL, 'createObjectURL');
    }
    if (originalRevokeObjectURL) {
      Object.defineProperty(URL, 'revokeObjectURL', {
        configurable: true,
        value: originalRevokeObjectURL,
      });
    } else {
      Reflect.deleteProperty(URL, 'revokeObjectURL');
    }
  });

  it('lists the production guide catalogue and opens the selected PDF', async () => {
    const user = userEvent.setup();
    const pdf = new Blob(['guide pdf'], { type: 'application/pdf' });
    vi.mocked(apiClient.postBlob).mockResolvedValueOnce(pdf);
    const { revokeObjectURL } = installBlobUrlApi();
    const previewWindow = {
      opener: window,
      addEventListener: vi.fn(),
    } as unknown as Window;
    vi.spyOn(window, 'open').mockReturnValue(previewWindow);

    renderDownloads();

    expect(screen.getAllByRole('article')).toHaveLength(4);
    expect(
      screen.getByRole('heading', {
        name: 'rescueGuide.documents.rescueGuide.title',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        name: 'rescueGuide.documents.firstAid.title',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        name: 'rescueGuide.documents.kittenCare.title',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        name: 'rescueGuide.documents.injuryResponse.title',
      }),
    ).toBeInTheDocument();

    await user.click(
      screen.getAllByRole('button', { name: 'rescueGuide.view' })[0]!,
    );

    await waitFor(() => {
      expect(apiClient.postBlob).toHaveBeenCalledWith('/core/guide/pdf', {
        template: 'rescueGuide',
      });
      expect(window.open).toHaveBeenCalledWith('blob:guide-preview', '_blank');
    });
    expect(previewWindow.opener).toBeNull();

    const [eventName, pageHideHandler] = (
      previewWindow.addEventListener as ReturnType<typeof vi.fn>
    ).mock.calls[0]!;
    expect(eventName).toBe('pagehide');
    pageHideHandler();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:guide-preview');
  });

  it('shows feedback and revokes the temporary URL when the browser blocks the preview', async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.postBlob).mockResolvedValueOnce(
      new Blob(['guide pdf'], { type: 'application/pdf' }),
    );
    const { revokeObjectURL } = installBlobUrlApi();
    vi.spyOn(window, 'open').mockReturnValue(null);

    renderDownloads();

    await user.click(
      screen.getAllByRole('button', { name: 'rescueGuide.view' })[0]!,
    );

    await waitFor(() => {
      expect(mocks.showToast).toHaveBeenCalledWith({
        type: 'error',
        message: 'rescueGuide.download_failed',
      });
    });
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:guide-preview');
  });

  it('shows user feedback when the guide download request fails', async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.postBlob).mockRejectedValueOnce(
      new Error('guide download failed'),
    );

    renderDownloads();

    await user.click(
      screen.getAllByRole('button', { name: 'rescueGuide.download' })[0]!,
    );

    await waitFor(() => {
      expect(mocks.showToast).toHaveBeenCalledWith({
        type: 'error',
        message: 'rescueGuide.download_failed',
      });
    });
  });

  it('downloads the selected guide through the real download button and API', async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.postBlob).mockResolvedValueOnce(
      new Blob(['guide pdf'], { type: 'application/pdf' }),
    );
    installBlobUrlApi();
    const anchorClick = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    renderDownloads();

    await user.click(
      screen.getAllByRole('button', { name: 'rescueGuide.download' })[0]!,
    );

    await waitFor(() => {
      expect(apiClient.postBlob).toHaveBeenCalledWith('/core/guide/pdf', {
        template: 'rescueGuide',
      });
      expect(anchorClick).toHaveBeenCalled();
    });
  });
});
