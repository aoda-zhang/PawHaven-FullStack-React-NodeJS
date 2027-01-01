import type { AuthUser, CredentialsDto } from '@pawhaven/shared/types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { getCurrentUser, login, logout, register } from './auth.api';
import { authQueryKeys } from './auth.queryKeys';

interface AuthLoaderProps {
  children: ReactNode;
  renderLoading?: () => ReactNode;
  renderError?: (error: Error) => ReactNode;
  renderUnauthenticated?: () => ReactNode;
}

/**
 * Current-user state is server state owned by TanStack Query.
 * The backend HttpOnly cookie remains the source of truth for the session.
 */
export const useUser = () =>
  useQuery<AuthUser | null, Error>({
    queryKey: authQueryKeys.currentUser(),
    queryFn: getCurrentUser,
  });

export const useLogin = () => {
  const queryClient = useQueryClient();

  return useMutation<AuthUser, Error, CredentialsDto>({
    mutationKey: ['auth', 'login'],
    mutationFn: login,
    onSuccess: (user) => {
      queryClient.setQueryData(authQueryKeys.currentUser(), user);
    },
  });
};

export const useRegister = () => {
  const queryClient = useQueryClient();

  return useMutation<AuthUser, Error, CredentialsDto>({
    mutationKey: ['auth', 'register'],
    mutationFn: register,
    onSuccess: (user) => {
      queryClient.setQueryData(authQueryKeys.currentUser(), user);
    },
  });
};

export const useLogout = () => {
  const queryClient = useQueryClient();

  return useMutation<void, Error, void>({
    mutationKey: ['auth', 'logout'],
    mutationFn: logout,
    onSuccess: () => {
      // Bootstrap data is persisted and scoped to the authenticated session.
      // Remove it on logout so a later login cannot reuse stale session data.
      queryClient.removeQueries({ queryKey: ['bootstrap'] });
      queryClient.removeQueries({ queryKey: ['rescueCases'] });
      queryClient.removeQueries({ queryKey: ['home'] });
      queryClient.setQueryData(authQueryKeys.currentUser(), null);
    },
  });
};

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
