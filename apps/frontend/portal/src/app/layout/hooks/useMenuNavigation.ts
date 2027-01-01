import type { MenuItem } from '@pawhaven/shared/types';
import { cn, showToast } from '@pawhaven/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { NavigateFunction } from 'react-router-dom';

import { useLogout } from '@/shared/features/auth/api';
import { sharedQueryKeys } from '@/shared/constants/sharedQueryKeys';
import { routePaths } from '@/app/router/routePaths';
import { bootstrapQueryKeys } from '@/shared/widgets/bootstrap/bootstrap.queryKeys';

const LOGOUT_MENU_CLASS = 'logout';

const ACTION_ITEM_CLASS =
  'rounded-panel flex items-center justify-center gap-1.5 px-3 py-2 font-semibold shadow-sm transition-colors';

const MENU_CLASSES = {
  menuItem:
    'flex items-center gap-1.5 px-3 py-2 rounded-panel text-sm font-medium text-text transition-colors',
  activeMenuItem: 'text-primary',
  login: ACTION_ITEM_CLASS,
  logout: ACTION_ITEM_CLASS,
} as const;

type MenuClassKey = keyof typeof MENU_CLASSES;

const AUTH_CLASS_NAMES = ['login', 'logout'];

export const isAuthMenuItem = (item: MenuItem) =>
  item.classNames.some((className) => AUTH_CLASS_NAMES.includes(className));

/**
 * Checks if a menu item is the logout action.
 *
 * @param item - The menu item to check
 * @returns True if the item has the logout class, false otherwise
 */
const isLogoutItem = (item: MenuItem) =>
  (item.classNames ?? []).includes(LOGOUT_MENU_CLASS);

interface UseMenuNavigationOptions {
  menuItems: MenuItem[];
  activePath: string;
  navigate: NavigateFunction;
}

/**
 * Manages menu navigation logic including logout handling, active states, and translations.
 * Resolves menu item classes, translates labels, and handles logout actions.
 */
export const useMenuNavigation = ({
  menuItems,
  activePath,
  navigate,
}: UseMenuNavigationOptions) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const logoutMutation = useLogout();

  const isLoggedIn = menuItems.some(isLogoutItem);

  const handleMenuClick = (item: MenuItem) => {
    if (isLogoutItem(item) && !logoutMutation.isPending) {
      logoutMutation.mutate(undefined, {
        onSuccess: () => {
          queryClient.removeQueries({ queryKey: bootstrapQueryKeys.all() });
          queryClient.removeQueries({
            queryKey: sharedQueryKeys.rescueCases.all(),
          });
          queryClient.removeQueries({ queryKey: sharedQueryKeys.home.all() });
          navigate(routePaths.login, { replace: true });
        },
        onError: () => {
          showToast({ type: 'error', message: t('auth.logout_failed') });
        },
      });
      return;
    }
    navigate(item.to || '/');
  };

  const resolvedItems = menuItems.map((item) => {
    const baseClass = cn(
      item.classNames
        .filter((name): name is MenuClassKey => name in MENU_CLASSES)
        .map((name) => MENU_CLASSES[name]),
    );
    const isActive = activePath === item.to;
    const activeClass = isActive ? MENU_CLASSES.activeMenuItem : '';
    return {
      ...item,
      className: cn(baseClass, activeClass),
      label: t(item.label),
    };
  });

  return {
    resolvedItems,
    handleMenuClick,
    isLoggedIn,
    isLogoutPending: logoutMutation.isPending,
  };
};
