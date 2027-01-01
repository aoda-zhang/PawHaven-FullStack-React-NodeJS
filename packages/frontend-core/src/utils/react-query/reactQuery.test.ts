import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { httpRequestErrors } from '../../api/types';

import { getRequestQueryOptions } from './reactQuery';

const mocks = vi.hoisted(() => ({
  showToast: vi.fn(),
}));

vi.mock('@pawhaven/ui', () => ({
  notificationType: { info: 'info' },
  showToast: mocks.showToast,
}));

const getRetry = (maxRetry = 2) =>
  getRequestQueryOptions({ maxRetry }).defaultOptions.queries.retry;

afterEach(() => {
  mocks.showToast.mockReset();
});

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

describe('QueryCache global error handling', () => {
  it('suppresses the global toast for a query with a contextual error surface', async () => {
    const queryClient = new QueryClient(getRequestQueryOptions({}));
    const error = Object.assign(new Error('Server error'), {
      type: httpRequestErrors.SERVER,
    });

    await expect(
      queryClient.fetchQuery({
        queryKey: ['contextual-error'],
        queryFn: async () => {
          throw error;
        },
        retry: false,
        meta: { suppressGlobalToast: true },
      }),
    ).rejects.toBe(error);

    expect(mocks.showToast).not.toHaveBeenCalled();
    queryClient.clear();
  });

  it('still invokes the auth callback when the global toast is suppressed', async () => {
    const onAuthError = vi.fn();
    const queryClient = new QueryClient(
      getRequestQueryOptions({ onAuthError }),
    );
    const error = Object.assign(new Error('Unauthorized'), {
      type: httpRequestErrors.AUTH,
      status: 401,
    });

    await expect(
      queryClient.fetchQuery({
        queryKey: ['contextual-auth-error'],
        queryFn: async () => {
          throw error;
        },
        retry: false,
        meta: { suppressGlobalToast: true },
      }),
    ).rejects.toBe(error);

    expect(onAuthError).toHaveBeenCalledOnce();
    expect(mocks.showToast).not.toHaveBeenCalled();
    queryClient.clear();
  });

  it('skips the auth callback for invalid-credential mutations while keeping the error toast', async () => {
    const onAuthError = vi.fn();
    const queryClient = new QueryClient(
      getRequestQueryOptions({ onAuthError }),
    );
    const error = Object.assign(new Error('Invalid credentials'), {
      type: httpRequestErrors.AUTH,
      status: 401,
    });
    const mutation = queryClient.getMutationCache().build(queryClient, {
      mutationFn: async () => {
        throw error;
      },
      meta: { skipAuthError: true },
    });

    await expect(mutation.execute(undefined)).rejects.toBe(error);

    expect(onAuthError).not.toHaveBeenCalled();
    expect(mocks.showToast).toHaveBeenCalledOnce();
    queryClient.clear();
  });
});
