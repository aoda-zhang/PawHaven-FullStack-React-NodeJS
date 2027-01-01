import {
  getRequestQueryOptions,
  type RequestQueryOptions,
} from '@pawhaven/frontend-core';
import { QueryClient } from '@tanstack/react-query';

let queryClient: QueryClient | null = null;

/**
 * Returns the Portal application's singleton QueryClient.
 *
 * Shared infrastructure owns construction and lifecycle; the App composition
 * layer supplies application-specific request error callbacks.
 */
export const getSharedQueryClient = (
  options: RequestQueryOptions = {},
): QueryClient => {
  if (!queryClient) {
    queryClient = new QueryClient(getRequestQueryOptions(options));
  }

  return queryClient;
};
