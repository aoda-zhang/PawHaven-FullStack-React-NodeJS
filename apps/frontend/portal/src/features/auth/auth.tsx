import { configureAuth } from 'react-query-auth';

import type { AuthUser, CredentialsDto } from '@pawhaven/shared/types';

import { getCurrentUser, login, logout, register } from './auth.api';
import { authQueryKeys } from './auth.queryKeys';

const authConfig = {
  userFn: getCurrentUser,
  loginFn: login,
  registerFn: register,
  logoutFn: logout,
  userKey: authQueryKeys.currentUser(),
};

const auth = configureAuth<
  AuthUser | null,
  Error,
  CredentialsDto,
  CredentialsDto
>(authConfig);

export const {
  useUser,
  useLogin,
  useRegister,
  useLogout,
  AuthLoader,
} = auth;
