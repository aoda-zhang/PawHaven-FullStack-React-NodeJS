import { describe, expect, it } from 'vitest';

import { bootstrapQueryKeys } from './bootstrap.queryKeys';

describe('bootstrap query keys', () => {
  it('provides the base key and an unscoped data key', () => {
    expect(bootstrapQueryKeys.all()).toEqual(['bootstrap']);
    expect(bootstrapQueryKeys.data()).toEqual(['bootstrap', 'data']);
  });

  it('includes the user scope in a scoped data key', () => {
    const scope = {
      userID: 'user-1',
      menuUpdateAt: '2026-12-27T00:00:00.000Z',
    };

    expect(bootstrapQueryKeys.data(scope)).toEqual([
      'bootstrap',
      'data',
      scope,
    ]);
  });
});
