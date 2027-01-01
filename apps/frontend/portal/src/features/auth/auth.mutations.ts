import { useMutation, useQueryClient } from '@tanstack/react-query';

import { postLogin, postLogout, postRegister } from './auth.api';
import { authQueryKeys } from './auth.queryKeys';

import { sharedQueryKeys } from '@/shared/constants/sharedQueryKeys';

const clearAuthScopedQueries = async (
  queryClient: ReturnType<typeof useQueryClient>,
) => {
  const filter = {
    predicate: (query: { meta?: Record<string, unknown> }) =>
      query.meta?.authScoped === true,
  };
  await queryClient.cancelQueries(filter);
  queryClient.removeQueries(filter);
};

export const useLogin = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['auth', 'login'],
    mutationFn: postLogin,
    onSuccess: async (session) => {
      await queryClient.cancelQueries({ queryKey: authQueryKeys.current() });
      queryClient.setQueryData(authQueryKeys.current(), session.user);
      await clearAuthScopedQueries(queryClient);
    },
  });
};

export const useRegister = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['auth', 'register'],
    mutationFn: postRegister,
    onSuccess: async (session) => {
      await queryClient.cancelQueries({ queryKey: authQueryKeys.current() });
      queryClient.setQueryData(authQueryKeys.current(), session.user);
      await queryClient.cancelQueries({
        queryKey: sharedQueryKeys.bootstrap.all(),
      });
      queryClient.removeQueries({ queryKey: sharedQueryKeys.bootstrap.all() });
    },
  });
};

export const useLogout = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['auth', 'logout'],
    mutationFn: postLogout,
    onSuccess: async () => {
      await queryClient.cancelQueries({ queryKey: authQueryKeys.current() });
      await clearAuthScopedQueries(queryClient);
      queryClient.setQueryData(authQueryKeys.current(), null);
      queryClient.removeQueries({
        queryKey: sharedQueryKeys.rescueCases.all(),
      });
      queryClient.removeQueries({ queryKey: sharedQueryKeys.home.all() });
    },
  });
};
