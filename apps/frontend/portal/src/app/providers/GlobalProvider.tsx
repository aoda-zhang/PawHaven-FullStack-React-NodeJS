import type { AuthUser } from '@pawhaven/shared/types';
import { useQuery } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';

import { currentUserQueryOptions } from '@/features/auth/auth.queries';

export type AuthStatus =
  'checking' | 'authenticated' | 'anonymous' | 'unavailable';

interface GlobalContextType {
  userInfo: AuthUser | null;
  authStatus: AuthStatus;
  isAuthenticated: boolean;
  language: string;
  changeLanguage: (language: string) => Promise<void>;
}

const GlobalContext = createContext<GlobalContextType | undefined>(undefined);

export const GlobalProvider = ({ children }: { children: ReactNode }) => {
  const { data, isPending, isError } = useQuery(currentUserQueryOptions());
  const { i18n } = useTranslation();
  const userInfo = isError ? null : (data ?? null);

  let authStatus: AuthStatus = 'anonymous';
  if (isPending) {
    authStatus = 'checking';
  } else if (isError) {
    authStatus = 'unavailable';
  } else if (userInfo) {
    authStatus = 'authenticated';
  }

  const changeLanguage = useCallback(
    async (language: string): Promise<void> => {
      await i18n.changeLanguage(language);
    },
    [i18n],
  );
  const language = i18n.resolvedLanguage ?? i18n.language;
  const contextValue = useMemo(
    () => ({
      userInfo,
      authStatus,
      isAuthenticated: authStatus === 'authenticated',
      language,
      changeLanguage,
    }),
    [userInfo, authStatus, language, changeLanguage],
  );

  return (
    <GlobalContext.Provider value={contextValue}>
      {children}
    </GlobalContext.Provider>
  );
};

export const useGlobalContext = () => {
  const context = useContext(GlobalContext);
  if (!context) {
    throw new Error('useGlobalContext must be used within a GlobalProvider');
  }
  return context;
};
