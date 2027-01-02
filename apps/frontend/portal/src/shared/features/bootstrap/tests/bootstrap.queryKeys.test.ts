import { describe, expect, it } from 'vitest';

import { bootstrapQueryKeys } from '../bootstrap.queryKeys';

describe('bootstrapQueryKeys', () => {
  it('scopes menu data by the current user identity', () => {
    const firstUserKey = bootstrapQueryKeys.data({
      userId: 'user-1',
      menuUpdateAt: '',
    });
    const secondUserKey = bootstrapQueryKeys.data({
      userId: 'user-2',
      menuUpdateAt: '',
    });

    expect(firstUserKey).not.toEqual(secondUserKey);
  });

  it('uses an empty user ID for the anonymous menu scope', () => {
    expect(bootstrapQueryKeys.data({ userId: '', menuUpdateAt: '' })).toEqual([
      'bootstrap',
      'data',
      { userId: '', menuUpdateAt: '' },
    ]);
  });
  it('scopes cached menu data by the menu update timestamp', () => {
    const firstVersion = bootstrapQueryKeys.data({
      userId: 'user-1',
      menuUpdateAt: '2026-09-16T10:00:00.000Z',
    });
    const updatedVersion = bootstrapQueryKeys.data({
      userId: 'user-1',
      menuUpdateAt: '2026-09-17T10:00:00.000Z',
    });

    expect(firstVersion).not.toEqual(updatedVersion);
  });
});
