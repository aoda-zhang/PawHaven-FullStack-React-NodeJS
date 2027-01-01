import { describe, expect, it } from 'vitest';

import { bootstrapQueryOptions } from '../bootstrap.queries';

describe('Bootstrap Feature query metadata', () => {
  it('marks bootstrap server state as auth-scoped for cross-feature invalidation', () => {
    const options = bootstrapQueryOptions({
      userID: 'u-123',
      menuUpdateAt: '',
    });

    expect(options.meta).toMatchObject({
      persist: true,
      authScoped: true,
    });
  });
});
