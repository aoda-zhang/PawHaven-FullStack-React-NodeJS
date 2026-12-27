import { beforeEach, describe, expect, it, vi } from 'vitest';

import { downloadGuidePdf } from './guidePdf.api';

import { apiClient } from '@/shared/utils/apiClient';

vi.mock('@/shared/utils/apiClient', () => ({
  apiClient: {
    postBlob: vi.fn(),
  },
}));

const mockedPostBlob = vi.mocked(apiClient.postBlob);

describe('guidePdf api', () => {
  beforeEach(() => {
    mockedPostBlob.mockReset();
  });

  it('posts the selected guide template and returns the PDF blob', async () => {
    const pdf = new Blob(['pdf'], { type: 'application/pdf' });
    mockedPostBlob.mockResolvedValue(pdf);

    const result = await downloadGuidePdf('firstAid');

    expect(mockedPostBlob).toHaveBeenCalledExactlyOnceWith(
      '/core/guide/pdf',
      { template: 'firstAid' },
    );
    expect(result).toBe(pdf);
  });

  it('propagates API errors to the caller', async () => {
    const error = new Error('PDF generation failed');
    mockedPostBlob.mockRejectedValue(error);

    await expect(downloadGuidePdf('kittenCare')).rejects.toBe(error);
  });
});
