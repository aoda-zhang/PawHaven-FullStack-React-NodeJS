// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { MultiImageUpload } from '@pawhaven/frontend-core';
import type { ReportAnimalFormValues } from '../components/reportAnimal.form.schema.js';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { useState, type ReactNode } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { PhotoUpload } from '../components/PhotoUpload';

const compressMock = vi.hoisted(() =>
  vi.fn<(file: File, options?: Record<string, unknown>) => Promise<File>>(),
);
const translateSuffix = vi.hoisted(() => ({ value: '' }));

vi.mock('browser-image-compression', () => ({ default: compressMock }));

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual('react-i18next');
  return {
    ...(actual as Record<string, unknown>),
    useTranslation: () => ({
      t: (key: string) => `${key}${translateSuffix.value}`,
    }),
  };
});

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
  }: {
    children?: ReactNode;
    variant?: string;
    size?: string;
    loading?: boolean;
    asChild?: boolean;
  } & Record<string, unknown>) => (
    <button type="button" {...props}>
      {children}
    </button>
  ),
  Loading: () => null,
  cn: (...classNames: unknown[]) => classNames.filter(Boolean).join(' '),
  notificationType: {},
  showToast: vi.fn(),
  ToastType: {},
}));

const MB = 1024 * 1024;

const revokeObjectUrl = vi.fn();
const createdUrls: string[] = [];
let urlCounter = 0;

const nextObjectUrl = (): string => {
  urlCounter += 1;
  const url = `blob:mock-${urlCounter}`;
  createdUrls.push(url);
  return url;
};

beforeAll(() => {
  URL.createObjectURL = vi.fn(nextObjectUrl);
  URL.revokeObjectURL = revokeObjectUrl;
});

beforeEach(() => {
  createdUrls.length = 0;
  revokeObjectUrl.mockClear();
  translateSuffix.value = '';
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
  const selector = 'input[type="file"]';
  const input = utils.container.querySelector(selector);
  if (!input) {
    throw new Error('file input not found');
  }
  return {
    ...utils,
    input,
    state,
    rerender: () => utils.rerender(<Harness />),
  };
};

const renderFrozenUpload = (initial: File[]) => {
  const onChange = vi.fn<(files: File[]) => void>();

  const utils = render(
    <MultiImageUpload
      value={initial}
      onChange={onChange}
      compress={{ maxEdge: 2000, quality: 0.8, maxBytes: MB }}
      maxSizeBytes={2 * MB}
    />,
  );
  const input = utils.container.querySelector('input[type="file"]');
  if (!input) {
    throw new Error('file input not found');
  }
  return { ...utils, input, onChange };
};

const renderBareUpload = () => {
  const state: { getFiles: () => File[] } = { getFiles: () => [] };
  const Harness = () => {
    const [files, setFiles] = useState<File[]>([]);
    state.getFiles = () => files;
    return (
      <MultiImageUpload
        value={files}
        onChange={(next) => {
          setFiles(next);
        }}
      />
    );
  };
  const utils = render(<Harness />);
  const input = utils.container.querySelector('input[type="file"]');
  if (!input) {
    throw new Error('file input not found');
  }
  return { ...utils, input, state };
};

describe('PhotoUpload (MultiImageUpload)', () => {
  it('renders an add action and a file input', () => {
    const { input } = renderPhotoUpload();

    const addButton = screen.getByRole('button', {
      name: 'common.imageUpload.add',
    });
    expect(addButton).toBeDefined();
    expect(input).not.toBeNull();
  });

  it('adds multiple image files to the form value', async () => {
    const { input } = renderPhotoUpload();

    fireEvent.change(input, {
      target: { files: [imageFile('a.jpg'), imageFile('b.png', 'image/png')] },
    });

    const removeButtons = await screen.findAllByRole('button', {
      name: 'common.imageUpload.remove',
    });
    expect(removeButtons).toHaveLength(2);
  });

  it('rejects photos that stay larger than the 2 MB limit after compression', async () => {
    const { input, state } = renderPhotoUpload();
    const oversized = sizedImageFile('large.jpg', 2 * MB + 1);

    fireEvent.change(input, { target: { files: [oversized] } });

    expect(await screen.findByText('common.imageUpload.size')).toBeDefined();
    expect(state.getPhotos()).toHaveLength(0);
  });

  it('blocks more than the max count', () => {
    const { input, state } = renderPhotoUpload();

    const six = Array.from({ length: 6 }, (_, i) => imageFile(`p${i}.jpg`));
    fireEvent.change(input, { target: { files: six } });

    expect(state.getPhotos()).toHaveLength(0);
    expect(screen.getByText('common.imageUpload.too_many')).toBeDefined();
  });

  it('rejects non-image files and keeps valid ones', async () => {
    const { input, state } = renderPhotoUpload();

    fireEvent.change(input, {
      target: {
        files: [imageFile('a.jpg'), imageFile('notes.txt', 'text/plain')],
      },
    });

    await waitFor(() => expect(state.getPhotos()).toHaveLength(1));
    expect(screen.getByText('common.imageUpload.format')).toBeDefined();
  });

  it('removes a photo', async () => {
    const { input, state } = renderPhotoUpload();

    fireEvent.change(input, {
      target: { files: [imageFile('a.jpg'), imageFile('b.png', 'image/png')] },
    });
    const removeButtons = await screen.findAllByRole('button', {
      name: 'common.imageUpload.remove',
    });
    fireEvent.click(removeButtons[0]);

    expect(state.getPhotos()).toHaveLength(1);
  });

  it('renders the upload error above the image grid', () => {
    const { input } = renderPhotoUpload('reportAnimal.photos_upload_failed');

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('reportAnimal.photos_upload_failed');

    const addButton = screen.getByRole('button', {
      name: 'common.imageUpload.add',
    });
    expect(alert.compareDocumentPosition(addButton)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );

    expect(alert.id).not.toBe('');
    const describedBy = input.getAttribute('aria-describedby') ?? '';
    expect(describedBy.split(' ')).toContain(alert.id);
    expect(input).not.toHaveAttribute('aria-invalid');
  });

  it('revokes the preview url when a photo is removed', async () => {
    const { input } = renderPhotoUpload();

    fireEvent.change(input, {
      target: { files: [imageFile('a.jpg'), imageFile('b.png', 'image/png')] },
    });
    const removeButtons = await screen.findAllByRole('button', {
      name: 'common.imageUpload.remove',
    });
    const removedPhotoUrl = createdUrls[0];

    fireEvent.click(removeButtons[0]);

    expect(revokeObjectUrl).toHaveBeenCalledWith(removedPhotoUrl);
  });

  it('compresses a large selection before handing it to the form', async () => {
    const { input, state } = renderPhotoUpload();
    const large = sizedImageFile('huge.jpg', 4 * MB);
    const normalized = compressedFile('huge.jpg');
    compressMock.mockResolvedValue(normalized);

    fireEvent.change(input, { target: { files: [large] } });

    await waitFor(() => expect(state.getPhotos()).toHaveLength(1));
    expect(state.getPhotos()?.[0]?.name).toBe('huge.jpg');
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

  it('keeps a photo that was removed while another was compressing', async () => {
    const { input, state } = renderPhotoUpload();

    fireEvent.change(input, {
      target: { files: [imageFile('a.jpg'), imageFile('b.jpg')] },
    });
    await screen.findAllByRole('button', { name: 'common.imageUpload.remove' });
    expect(state.getPhotos()).toHaveLength(2);

    const releases: Array<() => void> = [];
    compressMock.mockImplementation(
      (file: File) =>
        new Promise<File>((resolve) => {
          releases.push(() => resolve(file));
        }),
    );

    fireEvent.change(input, { target: { files: [imageFile('c.jpg')] } });
    await screen.findByText('common.imageUpload.processing');

    fireEvent.click(
      screen.getAllByRole('button', { name: 'common.imageUpload.remove' })[0],
    );
    await waitFor(() => expect(state.getPhotos()).toHaveLength(1));

    await act(async () => {
      releases.forEach((release) => release());
    });

    await waitFor(() => expect(state.getPhotos()).toHaveLength(2));
    expect(state.getPhotos()?.map((file) => file.name)).toEqual([
      'b.jpg',
      'c.jpg',
    ]);
  });

  it('rejects a selection above the 20 MB original cap without compressing it', async () => {
    const { input, state } = renderPhotoUpload();
    const tooLarge = sizedImageFile('huge.jpg', 20 * MB + 1);

    fireEvent.change(input, { target: { files: [tooLarge] } });

    expect(
      await screen.findByText('common.imageUpload.original_too_large'),
    ).toBeDefined();
    expect(state.getPhotos()).toHaveLength(0);
    expect(compressMock).not.toHaveBeenCalled();
  });

  it('queues a selection made while compressing instead of dropping it', async () => {
    const { input, state } = renderPhotoUpload();
    const releases: Array<() => void> = [];
    compressMock.mockImplementation(
      (file: File) =>
        new Promise<File>((resolve) => {
          releases.push(() => resolve(file));
        }),
    );

    fireEvent.change(input, { target: { files: [imageFile('a.jpg')] } });
    await screen.findByText('common.imageUpload.processing');

    fireEvent.change(input, { target: { files: [imageFile('b.jpg')] } });
    expect(
      screen.queryByText('common.imageUpload.too_many'),
    ).not.toBeInTheDocument();

    await act(async () => {
      releases.splice(0).forEach((resolve) => resolve());
    });
    await waitFor(() => expect(compressMock).toHaveBeenCalledTimes(2));

    await act(async () => {
      releases.splice(0).forEach((resolve) => resolve());
    });

    await waitFor(() => expect(state.getPhotos()).toHaveLength(2));
    expect(state.getPhotos()?.map((file) => file.name)).toEqual([
      'a.jpg',
      'b.jpg',
    ]);
  });

  it('exposes the processing and count text through one polite live region', async () => {
    const { input } = renderPhotoUpload();

    expect(screen.getByText('common.imageUpload.count')).toHaveAttribute(
      'aria-live',
      'polite',
    );

    fireEvent.change(input, { target: { files: [imageFile('a.jpg')] } });

    await waitFor(() =>
      expect(screen.getByText('common.imageUpload.count')).toBeInTheDocument(),
    );
    const liveRegions = document.querySelectorAll('[aria-live="polite"]');
    expect(liveRegions).toHaveLength(1);
  });

  it('shows an old compression failure in the language that is current now', async () => {
    const { input, state, rerender } = renderPhotoUpload();
    compressMock.mockRejectedValue(new Error('canvas is unavailable'));

    fireEvent.change(input, { target: { files: [imageFile('a.jpg')] } });
    expect(
      await screen.findByText('common.imageUpload.compress_failed'),
    ).toBeDefined();

    translateSuffix.value = '-de';
    rerender();

    expect(
      screen.getByText('common.imageUpload.compress_failed-de'),
    ).toBeDefined();
    expect(
      screen.queryByText('common.imageUpload.compress_failed'),
    ).not.toBeInTheDocument();
    expect(state.getPhotos()).toHaveLength(0);
  });

  it('removes a stale preview without dropping a just-compressed file', async () => {
    const existing = imageFile('a.jpg');
    const { input, onChange } = renderFrozenUpload([existing]);

    const releases: Array<() => void> = [];
    compressMock.mockImplementation(
      (file: File) =>
        new Promise<File>((resolve) => {
          releases.push(() => resolve(file));
        }),
    );

    fireEvent.change(input, { target: { files: [imageFile('b.jpg')] } });
    await screen.findByText('common.imageUpload.processing');

    await act(async () => {
      releases.splice(0).forEach((resolve) => resolve());
    });
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(onChange.mock.calls.at(-1)?.[0].map((file) => file.name)).toEqual([
      'a.jpg',
      'b.jpg',
    ]);

    fireEvent.click(
      screen.getAllByRole('button', { name: 'common.imageUpload.remove' })[0],
    );

    expect(onChange.mock.calls.at(-1)?.[0].map((file) => file.name)).toEqual([
      'b.jpg',
    ]);
  });

  it('reports a compression failure and adds nothing', async () => {
    const { input, state } = renderPhotoUpload();
    compressMock.mockRejectedValue(new Error('canvas is unavailable'));

    fireEvent.change(input, { target: { files: [imageFile('a.jpg')] } });

    expect(
      await screen.findByText('common.imageUpload.compress_failed'),
    ).toBeDefined();
    expect(state.getPhotos()).toHaveLength(0);
  });

  it('does not compress when the component is used without compression options', async () => {
    const { input, state } = renderBareUpload();
    const withinLimit = imageFile('a.jpg');

    fireEvent.change(input, { target: { files: [withinLimit] } });
    await waitFor(() => expect(state.getFiles()).toHaveLength(1));
    expect(state.getFiles()[0]).toBe(withinLimit);
    expect(compressMock).not.toHaveBeenCalled();

    fireEvent.change(input, {
      target: { files: [sizedImageFile('b.jpg', 6 * MB)] },
    });
    expect(await screen.findByText('common.imageUpload.size')).toBeDefined();
    expect(state.getFiles()).toHaveLength(1);
    expect(compressMock).not.toHaveBeenCalled();
  });
});
