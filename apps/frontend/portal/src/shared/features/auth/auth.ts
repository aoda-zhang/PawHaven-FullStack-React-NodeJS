import {
  AuthUserSchema,
  SessionSchema,
  type AuthUser,
  type CredentialsDto,
  type SessionDto,
} from '@pawhaven/shared/types';
import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { apiClient } from '@/shared/utils/apiClient';

export const authQueryKeys = {
  currentUser: ['auth', 'current-user'] as const,
};

const isUnauthorizedError = (error: unknown): boolean =>
  error instanceof Error &&
  typeof error === 'object' &&
  error !== null &&
  'status' in error &&
  error.status === 401;

/**
 * The backend's HttpOnly-cookie session is authoritative.
 * A 401 means the visitor is anonymous; all other failures remain errors.
 */
export const getCurrentUser = async (): Promise<AuthUser | null> => {
  try {
    const data = await apiClient.get<unknown>('/auth/me');
    return AuthUserSchema.parse(data);
  } catch (error) {
    if (isUnauthorizedError(error)) {
      return null;
    }

    throw error;
  }
};

export const getCurrentUserQueryOptions = () =>
  queryOptions({
    queryKey: authQueryKeys.currentUser,
    queryFn: getCurrentUser,
  });

export const login = async (credentials: CredentialsDto): Promise<AuthUser> => {
  const data = await apiClient.post<unknown>('/auth/login', credentials);
  const session: SessionDto = SessionSchema.parse(data);
  return session.user;
};

export const register = async (
  credentials: CredentialsDto,
): Promise<AuthUser> => {
  const data = await apiClient.post<unknown>('/auth/register', credentials);
  const session: SessionDto = SessionSchema.parse(data);
  return session.user;
};

export const logout = async (): Promise<void> => {
  await apiClient.post<unknown>('/auth/logout');
};

export const useUser = () => useQuery(getCurrentUserQueryOptions());

export const useLogin = () => {
  const queryClient = useQueryClient();

  return useMutation<AuthUser, Error, CredentialsDto>({
    mutationFn: login,
    onSuccess: async (user) => {
      await queryClient.cancelQueries({
        queryKey: authQueryKeys.currentUser,
      });
      queryClient.setQueryData(authQueryKeys.currentUser, user);
    },
  });
};

export const useRegister = () => {
  const queryClient = useQueryClient();

  return useMutation<AuthUser, Error, CredentialsDto>({
    mutationFn: register,
    onSuccess: async (user) => {
      await queryClient.cancelQueries({
        queryKey: authQueryKeys.currentUser,
      });
      queryClient.setQueryData(authQueryKeys.currentUser, user);
    },
  });
};

export const useLogout = () => {
  const queryClient = useQueryClient();

  return useMutation<void, Error, void>({
    mutationFn: logout,
    onSuccess: async () => {
      await queryClient.cancelQueries({
        queryKey: authQueryKeys.currentUser,
      });

      // Bootstrap data is persisted and scoped to the authenticated session.
      // Remove it on logout so a later login cannot reuse stale session data.
      queryClient.removeQueries({ queryKey: ['bootstrap'] });
      queryClient.removeQueries({ queryKey: ['rescueCases'] });
      queryClient.removeQueries({ queryKey: ['home'] });
      queryClient.setQueryData(authQueryKeys.currentUser, null);
    },
  });
};

interface AuthLoaderProps {
  children: ReactNode;
  renderLoading?: () => ReactNode;
  renderError?: (error: Error) => ReactNode;
  renderUnauthenticated?: () => ReactNode;
}

/**
 * Resolves the initial session before rendering the application subtree.
 * Redirect behavior belongs to the App router, not this feature component.
 */
export const AuthLoader = ({
  children,
  renderLoading = () => null,
  renderError,
  renderUnauthenticated,
}: AuthLoaderProps) => {
  const user = useUser();

  if (user.isPending) {
    return renderLoading();
  }

  if (user.isError) {
    if (renderError) {
      return renderError(user.error);
    }

    throw user.error;
  }

  if (user.data === null && renderUnauthenticated) {
    return renderUnauthenticated();
  }

  return children;
};
