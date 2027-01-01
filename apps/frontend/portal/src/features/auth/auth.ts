import { useQueryClient } from '@tanstack/react-query';
import { configureAuth } from 'react-query-auth';

import type { AuthUser, CredentialsDto } from '@pawhaven/shared/types';

import {
  getCurrentUser,
  postLogin,
  postLogout,
  postRegister,
} from './auth.api';
import { authQueryKeys } from './auth.queryKeys';

type AuthenticatedUser = AuthUser | null;

const auth = configureAuth<
  AuthenticatedUser,
  unknown,
  CredentialsDto,
  CredentialsDto
>({
  userFn: getCurrentUser,
  loginFn: async (credentials) => {
    const session = await postLogin(credentials);
    return session.user;
  },
  registerFn: async (credentials) => {
    const session = await postRegister(credentials);
    return session.user;
  },
  logoutFn: postLogout,
  userKey: authQueryKeys.current(),
});

const clearAuthScopedQueries = (
  queryClient: ReturnType<typeof useQueryClient>,
): void => {
  const filter = {
    predicate: (query: { meta?: Record<string, unknown> }) =>
      query.meta?.authScoped === true,
  };

  // Query cancellation takes effect synchronously; removing immediately after
  // it prevents data from the previous session being rendered by a new user.
  void queryClient.cancelQueries(filter);
  queryClient.removeQueries(filter);
};

const cancelCurrentUserQuery = async (
  queryClient: ReturnType<typeof useQueryClient>,
): Promise<void> => {
  await queryClient.cancelQueries({ queryKey: authQueryKeys.current() });
};

export const { useUser, AuthLoader } = auth;

export const useLogin = () => {
  const queryClient = useQueryClient();

  return auth.useLogin({
    onMutate: () => cancelCurrentUserQuery(queryClient),
    onSuccess: () => clearAuthScopedQueries(queryClient),
  });
};

export const useRegister = () => {
  const queryClient = useQueryClient();

  return auth.useRegister({
    onMutate: () => cancelCurrentUserQuery(queryClient),
    onSuccess: () => clearAuthScopedQueries(queryClient),
  });
};

export const useLogout = () => {
  const queryClient = useQueryClient();

  return auth.useLogout({
    onMutate: () => cancelCurrentUserQuery(queryClient),
    onSuccess: () => clearAuthScopedQueries(queryClient),
  });
};
