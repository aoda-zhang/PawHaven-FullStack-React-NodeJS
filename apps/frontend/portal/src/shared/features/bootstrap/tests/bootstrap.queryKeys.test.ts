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
});
