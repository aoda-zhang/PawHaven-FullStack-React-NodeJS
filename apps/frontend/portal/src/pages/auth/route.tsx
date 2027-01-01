import { useSuspenseQuery } from '@tanstack/react-query';
import { Outlet, Navigate, useLocation } from 'react-router-dom';

import { routePaths, routeSearchParams } from '@/app/router/routePaths';
import { currentUserQueryOptions } from '@/shared/widgets/auth/auth.queries';

const toLogin = (pathname: string, search: string) =>
  `${routePaths.login}?${routeSearchParams.redirect}=${encodeURIComponent(pathname + search)}`;

const AuthCheck = ({
  pathname,
  search,
}: {
  pathname: string;
  search: string;
}) => {
  const { data: user } = useSuspenseQuery(currentUserQueryOptions());

  if (!user) {
    return <Navigate to={toLogin(pathname, search)} replace />;
  }

  return <Outlet />;
};

export const AuthenticatedLayout = () => {
  const { pathname, search } = useLocation();

  return <AuthCheck pathname={pathname} search={search} />;
};
