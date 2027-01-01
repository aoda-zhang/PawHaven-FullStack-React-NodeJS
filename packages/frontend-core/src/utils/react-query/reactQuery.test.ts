import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';

import { httpRequestErrors } from '../../api/types';

import { getRequestQueryOptions } from './reactQuery';

vi.mock('@pawhaven/ui', () => ({
  notificationType: { info: 'info' },
  showToast: vi.fn(),
}));

const getRetry = (maxRetry = 2) =>
  getRequestQueryOptions({ maxRetry }).defaultOptions.queries.retry;

describe('getRequestQueryOptions retry policy', () => {
  it('does not retry client errors', () => {
    const retry = getRetry();

    expect(retry(0, { type: httpRequestErrors.BADREQUEST })).toBe(false);
    expect(retry(0, { type: httpRequestErrors.PERMISSION })).toBe(false);
    expect(retry(0, { type: httpRequestErrors.AUTH })).toBe(false);
    expect(retry(0, { type: httpRequestErrors.RATELIMIT })).toBe(false);
    expect(retry(0, { type: httpRequestErrors.UNKNOWN })).toBe(false);
  });

  it('retries transient server and network failures', () => {
    const retry = getRetry();

    expect(retry(0, { type: httpRequestErrors.SERVER })).toBe(true);
    expect(retry(0, { type: httpRequestErrors.MAINTENANCE })).toBe(true);
    expect(retry(0, { type: httpRequestErrors.NETWORK })).toBe(true);
  });

  it('stops after maxRetry attempts', () => {
    const retry = getRetry(2);

    expect(retry(1, { type: httpRequestErrors.SERVER })).toBe(true);
    expect(retry(2, { type: httpRequestErrors.SERVER })).toBe(false);
  });
});


describe('getRequestQueryOptions error callbacks', () => {
  it('passes normalized auth errors and request source to the application callback', async () => {
    const onAuthError = vi.fn();
    const client = new QueryClient(
      getRequestQueryOptions({ onAuthError }),
    );
    const apiError = {
      type: httpRequestErrors.AUTH,
      status: 401,
      code: 'UNAUTHORIZED',
    };

    await expect(
      client.fetchQuery({
        queryKey: ['auth-error-callback'],
        queryFn: async () => {
          throw apiError;
        },
        retry: false,
      }),
    ).rejects.toMatchObject(apiError);

    expect(onAuthError).toHaveBeenCalledWith(apiError, { source: 'query' });
    client.clear();
  });
});
