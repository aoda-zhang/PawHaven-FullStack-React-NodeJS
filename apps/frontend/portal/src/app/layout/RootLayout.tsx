import { Button, Loading, NotificationBanner, Toast } from '@pawhaven/ui';
import { Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { useTranslation } from 'react-i18next';
import {
  Outlet,
  ScrollRestoration,
  useLocation,
  useNavigate,
  useNavigation,
} from 'react-router-dom';

import { useMenuVisibility } from './hooks/useMenuVisibility';
import { RootLayoutFooter } from './RootLayoutFooter';
import { RootLayoutMenu } from './RootLayoutMenu';

import { useGlobalState } from '@/app/store/globalReducer';
import { ContentFallback } from '@/shared/components/ContentFallback';
import { useUser } from '@/shared/features/auth/api';
import { useBootstrapQuery } from '@/shared/widgets/bootstrap/bootstrap.queries';
import type { BootstrapScope } from '@/shared/widgets/bootstrap/bootstrap.queryKeys';

export const RootLayout = () => {
  const { isSysMaintain } = useGlobalState();
  const { isMenuAvailable, isFooterAvailable, isAuthPage } =
    useMenuVisibility();
  const {
    data: currentUser,
    isPending: isCurrentUserPending,
    isError: isCurrentUserError,
    refetch: refetchCurrentUser,
  } = useUser();
  const scope: BootstrapScope = {
    userId: currentUser?.userId ?? '',
    menuUpdateAt: '',
  };
  const { data: bootstrapData } = useBootstrapQuery(scope, {
    enabled: !isAuthPage && !isCurrentUserPending && !isCurrentUserError,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  const menus = bootstrapData?.menus ?? [];
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const navigation = useNavigation();
  const isNavigating = navigation.state === 'loading';

  return (
    <div className="flex min-h-dvh flex-col overflow-x-hidden">
      <ScrollRestoration />
      <Toast />
      {isNavigating && <Loading />}
      {!isAuthPage && (
        <header className="z-sticky border-border bg-background/88 sticky top-0 border-b backdrop-blur-md">
          {isCurrentUserError && (
            <div
              className="border-border bg-card flex items-center justify-between gap-3 border-b px-4 py-2 text-sm"
              role="alert"
            >
              <span>{t('auth.current_user_check_failed')}</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={async () => {
                  await refetchCurrentUser();
                }}
              >
                {t('auth.retry')}
              </Button>
            </div>
          )}
          {isSysMaintain && (
            <NotificationBanner
              banner={{
                id: 'system-maintenance',
                type: 'info',
                variant: 'fill',
                message: t('maintenance.mock_data_warning'),
                dismissible: false,
              }}
            />
          )}
          {isMenuAvailable && (
            <RootLayoutMenu
              menuItems={menus}
              navigate={navigate}
              activePath={pathname}
            />
          )}
        </header>
      )}

      <main
        className="flex flex-1 flex-col"
        inert={isNavigating}
        aria-busy={isNavigating}
      >
        <Suspense fallback={<Loading />}>
          <div className="flex-1 px-4 lg:px-28">
            <ErrorBoundary FallbackComponent={ContentFallback} key={pathname}>
              <Outlet />
            </ErrorBoundary>
          </div>
          {isFooterAvailable && (
            <footer>
              <RootLayoutFooter />
            </footer>
          )}
        </Suspense>
      </main>
    </div>
  );
};
