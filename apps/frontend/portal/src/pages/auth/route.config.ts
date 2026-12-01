import { routePaths } from '@/app/router/routePaths';

export const loginRoute = {
  path: routePaths.login,
  lazy: async () => {
    const { Login } = await import('./login');
    return { Component: Login };
  },
  handle: { isMenuAvailable: false, isFooterAvailable: false },
};

export const registerRoute = {
  path: routePaths.register,
  lazy: async () => {
    const { Register } = await import('./register');
    return { Component: Register };
  },
  handle: { isMenuAvailable: false, isFooterAvailable: false },
};
