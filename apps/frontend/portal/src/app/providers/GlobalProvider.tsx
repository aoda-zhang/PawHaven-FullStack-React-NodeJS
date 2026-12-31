import { storageTool } from '@pawhaven/frontend-core';
import type { AuthUser } from '@pawhaven/shared/types';
import { useQuery } from '@tanstack/react-query';
import { createContext, useContext, useEffect, type ReactNode } from 'react';

import { currentUserQueryOptions } from '@/app/init/currentUser';
import { StorageKeys } from '@/shared/constants/storageKeys';

export type AuthStatus =
  'checking' | 'authenticated' | 'anonymous' | 'unavailable';

interface GlobalContextType {
  userInfo: AuthUser | null;
  authStatus: AuthStatus;
  isAuthenticated: boolean;
}

const GlobalContext = createContext<GlobalContextType | undefined>(undefined);

export const GlobalProvider = ({ children }: { children: ReactNode }) => {
  const {
    data: userInfo = null,
    isPending,
    isError,
  } = useQuery(currentUserQueryOptions());

  // Remove the legacy localStorage identity snapshot. It is no longer read or
  // trusted; the HttpOnly backend session is the only authentication source.
  useEffect(() => {
    storageTool.remove(StorageKeys.userInfo);
  }, []);

  let authStatus: AuthStatus = 'anonymous';
  if (isPending) {
    authStatus = 'checking';
  } else if (isError) {
    authStatus = 'unavailable';
  } else if (userInfo) {
    authStatus = 'authenticated';
  }

  return (
    <GlobalContext.Provider
      value={{
        userInfo,
        authStatus,
        isAuthenticated: authStatus === 'authenticated',
      }}
    >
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
