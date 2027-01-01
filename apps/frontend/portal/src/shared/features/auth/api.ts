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
    retry: false,
    meta: { suppressGlobalToast: true },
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

export const useUser = (options?: { enabled?: boolean }) =>
  useQuery({
    ...getCurrentUserQueryOptions(),
    ...options,
  });

export const useLogin = () => {
  const queryClient = useQueryClient();

  return useMutation<AuthUser, Error, CredentialsDto>({
    mutationFn: login,
    meta: { skipAuthError: true },
    onSuccess: async (user) => {
      await queryClient.cancelQueries({
        queryKey: authQueryKeys.currentUser,
        exact: true,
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
        exact: true,
      });
      queryClient.setQueryData(authQueryKeys.currentUser, user);
    },
  });
};

export const useLogout = () => {
  const queryClient = useQueryClient();

  return useMutation<void, Error, void>({
    mutationFn: logout,
    meta: { isShowClientError: true },
    onSuccess: async () => {
      await queryClient.cancelQueries({
        queryKey: authQueryKeys.currentUser,
        exact: true,
      });
      queryClient.setQueryData(authQueryKeys.currentUser, null);
    },
  });
};
