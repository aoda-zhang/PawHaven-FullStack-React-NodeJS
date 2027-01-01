import { useMutation, useQueryClient } from '@tanstack/react-query';

import { postLogin, postLogout, postRegister } from './auth.api';

import { sharedQueryKeys } from '@/shared/constants/sharedQueryKeys';
import { authQueryKeys } from '@/shared/widgets/auth/auth.queryKeys';
import { bootstrapQueryKeys } from '@/shared/widgets/bootstrap/bootstrap.queryKeys';

export const useLogin = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['auth', 'login'],
    mutationFn: postLogin,
    onSuccess: async (session) => {
      await queryClient.cancelQueries({ queryKey: authQueryKeys.current() });
      queryClient.setQueryData(authQueryKeys.current(), session.user);
      await queryClient.cancelQueries({ queryKey: bootstrapQueryKeys.all() });
      queryClient.removeQueries({ queryKey: bootstrapQueryKeys.all() });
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
      await queryClient.cancelQueries({ queryKey: bootstrapQueryKeys.all() });
      queryClient.removeQueries({ queryKey: bootstrapQueryKeys.all() });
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
      await queryClient.cancelQueries({ queryKey: bootstrapQueryKeys.all() });
      queryClient.setQueryData(authQueryKeys.current(), null);
      queryClient.removeQueries({ queryKey: bootstrapQueryKeys.all() });
      queryClient.removeQueries({
        queryKey: sharedQueryKeys.rescueCases.all(),
      });
      queryClient.removeQueries({ queryKey: sharedQueryKeys.home.all() });
    },
  });
};
