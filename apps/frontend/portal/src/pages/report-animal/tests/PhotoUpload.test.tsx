// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import type { ReportAnimalFormValues } from '@pawhaven/shared/types';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ComponentProps } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { PhotoUpload } from '../components/PhotoUpload';

const compressMock = vi.hoisted(() =>
  vi.fn<(file: File, options?: Record<string, unknown>) => Promise<File>>(),
);

vi.mock('browser-image-compression', () => ({ default: compressMock }));

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('lucide-react', () => ({
  ImagePlus: () => null,
  Trash2: () => null,
}));

vi.mock('@pawhaven/ui', () => ({
  Button: ({
    children,
    variant: _variant,
    size: _size,
    loading: _loading,
    asChild: _asChild,
    ...props
  }: ComponentProps<'button'> & {
    variant?: string;
    size?: string;
    loading?: boolean;
    asChild?: boolean;
  }) => (
    <button type="button" {...props}>
      {children}
    </button>
  ),
  Loading: () => null,
  cn: (...classNames: unknown[]) => classNames.filter(Boolean).join(' '),
  notificationType: {},
  showToast: vi.fn(),
}));

const MB = 1024 * 1024;
const revokeObjectUrl = vi.fn();
const createdUrls: string[] = [];
let urlCounter = 0;
const originalCreateObjectURL = URL.createObjectURL;
const originalRevokeObjectURL = URL.revokeObjectURL;

const nextObjectUrl = (): string => {
  urlCounter += 1;
  const url = `blob:mock-${urlCounter}`;
  createdUrls.push(url);
  return url;
};

beforeAll(() => {
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: vi.fn(nextObjectUrl),
  });
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    value: revokeObjectUrl,
  });
});

afterAll(() => {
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

beforeEach(() => {
  createdUrls.length = 0;
  revokeObjectUrl.mockClear();
  compressMock.mockReset();
  compressMock.mockImplementation(async (file: File) => file);
});

const imageFile = (name: string, type = 'image/jpeg') =>
  new File(['fake-image'], name, { type });

const sizedImageFile = (name: string, bytes: number, type = 'image/jpeg') =>
  new File([new Uint8Array(bytes)], name, { type });

const compressedFile = (name: string) =>
  new File(['small'], name, { type: 'image/jpeg' });

const renderPhotoUpload = (uploadError?: string) => {
  const state: { getPhotos: () => File[] | undefined } = {
    getPhotos: () => [],
  };

  const Harness = () => {
    const form = useForm<ReportAnimalFormValues>({
      defaultValues: { photos: [] },
    });
    state.getPhotos = () => form.getValues('photos');

    return (
      <FormProvider {...form}>
        <PhotoUpload onFilesSelected={vi.fn()} uploadError={uploadError} />
      </FormProvider>
    );
  };

  const utils = render(<Harness />);
  const input = utils.container.querySelector('input[type="file"]');
  if (!input) throw new Error('file input not found');

  return { ...utils, input: input as HTMLInputElement, state };
};

describe('Report Animal photo-upload journey', () => {
  it('adds multiple image files to the real form value', async () => {
    const user = userEvent.setup();
    const { input, state } = renderPhotoUpload();

    await user.upload(input, [
      imageFile('a.jpg'),
      imageFile('b.png', 'image/png'),
    ]);

    await waitFor(() => expect(state.getPhotos()).toHaveLength(2));
    expect(
      screen.getAllByRole('button', { name: 'common.imageUpload.remove' }),
    ).toHaveLength(2);
  });

  it('rejects photos that remain above 2 MB after compression', async () => {
    const user = userEvent.setup();
    const { input, state } = renderPhotoUpload();

    await user.upload(input, [sizedImageFile('large.jpg', 2 * MB + 1)]);

    expect(
      await screen.findByText('common.imageUpload.size'),
    ).toBeInTheDocument();
    expect(state.getPhotos()).toHaveLength(0);
  });

  it('rejects a selection above the maximum photo count', async () => {
    const user = userEvent.setup();
    const { input, state } = renderPhotoUpload();

    await user.upload(
      input,
      Array.from({ length: 6 }, (_, index) => imageFile(`photo-${index}.jpg`)),
    );

    expect(state.getPhotos()).toHaveLength(0);
    expect(screen.getByText('common.imageUpload.too_many')).toBeInTheDocument();
  });

  it('rejects non-image files while keeping valid selected photos', async () => {
    const user = userEvent.setup({ applyAccept: false });
    const { input, state } = renderPhotoUpload();

    await user.upload(input, [
      imageFile('a.jpg'),
      imageFile('notes.txt', 'text/plain'),
    ]);

    await waitFor(() => expect(state.getPhotos()).toHaveLength(1));
    expect(screen.getByText('common.imageUpload.format')).toBeInTheDocument();
  });

  it('removes a selected photo and revokes its preview URL', async () => {
    const user = userEvent.setup();
    const { input, state } = renderPhotoUpload();

    await user.upload(input, [
      imageFile('a.jpg'),
      imageFile('b.png', 'image/png'),
    ]);
    const removeButtons = await screen.findAllByRole('button', {
      name: 'common.imageUpload.remove',
    });
    const removedPhotoUrl = createdUrls[0];

    await user.click(removeButtons[0]!);

    expect(state.getPhotos()).toHaveLength(1);
    expect(revokeObjectUrl).toHaveBeenCalledWith(removedPhotoUrl);
  });

  it('associates upload failure feedback with the photo input', () => {
    const { input } = renderPhotoUpload('reportAnimal.photos_upload_failed');

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('reportAnimal.photos_upload_failed');
    expect(
      alert.compareDocumentPosition(
        screen.getByRole('button', { name: 'common.imageUpload.add' }),
      ),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(input.getAttribute('aria-describedby')?.split(' ')).toContain(
      alert.id,
    );
    expect(input).not.toHaveAttribute('aria-invalid');
  });

  it('compresses a large photo before adding it to the form', async () => {
    const user = userEvent.setup();
    const { input, state } = renderPhotoUpload();
    const large = sizedImageFile('huge.jpg', 4 * MB);
    const normalized = compressedFile('huge.jpg');
    compressMock.mockResolvedValue(normalized);

    await user.upload(input, [large]);

    await waitFor(() => expect(state.getPhotos()).toHaveLength(1));
    expect(state.getPhotos()?.[0]?.size).toBe(normalized.size);
    expect(compressMock).toHaveBeenCalledWith(
      large,
      expect.objectContaining({
        maxWidthOrHeight: 2000,
        initialQuality: 0.8,
        maxSizeMB: 1,
        useWebWorker: false,
      }),
    );
  });

  it('keeps a removed photo out when another photo is still compressing', async () => {
    const user = userEvent.setup();
    const { input, state } = renderPhotoUpload();

    await user.upload(input, [imageFile('a.jpg'), imageFile('b.jpg')]);
    await screen.findAllByRole('button', {
      name: 'common.imageUpload.remove',
    });
    expect(state.getPhotos()).toHaveLength(2);

    const releases: Array<() => void> = [];
    compressMock.mockImplementation(
      (file: File) =>
        new Promise<File>((resolve) => {
          releases.push(() => resolve(file));
        }),
    );

    await user.upload(input, [imageFile('c.jpg')]);
    await screen.findByText('common.imageUpload.processing');
    await user.click(
      screen.getAllByRole('button', { name: 'common.imageUpload.remove' })[0]!,
    );

    await act(async () => {
      releases.forEach((release) => release());
    });

    await waitFor(() => expect(state.getPhotos()).toHaveLength(2));
    expect(state.getPhotos()?.map((file) => file.name)).toEqual([
      'b.jpg',
      'c.jpg',
    ]);
  });

  it('rejects original files above 20 MB without starting compression', async () => {
    const user = userEvent.setup();
    const { input, state } = renderPhotoUpload();

    await user.upload(input, [sizedImageFile('huge.jpg', 20 * MB + 1)]);

    expect(
      await screen.findByText('common.imageUpload.original_too_large'),
    ).toBeInTheDocument();
    expect(state.getPhotos()).toHaveLength(0);
    expect(compressMock).not.toHaveBeenCalled();
  });

  it('queues a second selection while the first compression is pending', async () => {
    const user = userEvent.setup();
    const { input, state } = renderPhotoUpload();
    const releases: Array<() => void> = [];
    compressMock.mockImplementation(
      (file: File) =>
        new Promise<File>((resolve) => {
          releases.push(() => resolve(file));
        }),
    );

    await user.upload(input, [imageFile('a.jpg')]);
    await screen.findByText('common.imageUpload.processing');
    await user.upload(input, [imageFile('b.jpg')]);

    await act(async () => {
      releases.splice(0).forEach((release) => release());
    });
    await waitFor(() => expect(compressMock).toHaveBeenCalledTimes(2));

    await act(async () => {
      releases.splice(0).forEach((release) => release());
    });

    await waitFor(() => expect(state.getPhotos()).toHaveLength(2));
    expect(state.getPhotos()?.map((file) => file.name)).toEqual([
      'a.jpg',
      'b.jpg',
    ]);
  });

  it('exposes processing and photo-count feedback through one polite live region', async () => {
    const user = userEvent.setup();
    const { input } = renderPhotoUpload();

    expect(screen.getByText('common.imageUpload.count')).toHaveAttribute(
      'aria-live',
      'polite',
    );

    await user.upload(input, [imageFile('a.jpg')]);

    await waitFor(() =>
      expect(screen.getByText('common.imageUpload.count')).toBeInTheDocument(),
    );
    expect(document.querySelectorAll('[aria-live="polite"]')).toHaveLength(1);
  });

  it('reports compression failure without adding a file', async () => {
    const user = userEvent.setup();
    const { input, state } = renderPhotoUpload();
    compressMock.mockRejectedValue(new Error('canvas is unavailable'));

    await user.upload(input, [imageFile('a.jpg')]);

    expect(
      await screen.findByText('common.imageUpload.compress_failed'),
    ).toBeInTheDocument();
    expect(state.getPhotos()).toHaveLength(0);
  });
});
