import { useSuspenseQuery } from '@tanstack/react-query';
import { Navigate, Outlet, useLocation } from 'react-router-dom';

import { routePaths, routeSearchParams } from '@/app/router/routePaths';
import { getCurrentUserQueryOptions } from '@/shared/features/auth/api';

const toLogin = (pathname: string, search: string) =>
  `${routePaths.login}?${routeSearchParams.redirect}=${encodeURIComponent(pathname + search)}`;

export const AuthenticatedLayout = () => {
  const { pathname, search } = useLocation();
  const { data: user } = useSuspenseQuery(getCurrentUserQueryOptions());

  if (!user) {
    return <Navigate to={toLogin(pathname, search)} replace />;
  }

  return <Outlet />;
};
