import { beforeEach, describe, expect, it, vi } from 'vitest';

import { downloadGuidePdf } from './guidePdf.api';

import { apiClient } from '@/shared/lib/api-client/apiClient';

vi.mock('@/shared/lib/api-client/apiClient', () => ({
  apiClient: {
    postBlob: vi.fn(),
  },
}));

const mockedPostBlob = vi.mocked(apiClient.postBlob);

describe('downloadGuidePdf', () => {
  beforeEach(() => {
    mockedPostBlob.mockReset();
  });

  it('posts the typed guide template and returns the PDF blob', async () => {
    const blob = new Blob(['pdf']);
    mockedPostBlob.mockResolvedValue(blob);

    const result = await downloadGuidePdf('rescueGuide');

    expect(mockedPostBlob).toHaveBeenCalledTimes(1);
    expect(mockedPostBlob).toHaveBeenCalledWith('/core/guide/pdf', {
      template: 'rescueGuide',
    });
    expect(result).toBe(blob);
  });
});
