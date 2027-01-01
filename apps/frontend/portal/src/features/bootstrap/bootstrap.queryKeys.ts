import { sharedQueryKeys } from '@/shared/constants/sharedQueryKeys';

export interface BootstrapScope {
  userID: string;
  menuUpdateAt: string;
}

export const bootstrapQueryKeys = {
  all: () => sharedQueryKeys.bootstrap.all(),
  data: (scope?: BootstrapScope) =>
    scope ? sharedQueryKeys.bootstrap.data(scope) : [...bootstrapQueryKeys.all(), 'data'] as const,
};
