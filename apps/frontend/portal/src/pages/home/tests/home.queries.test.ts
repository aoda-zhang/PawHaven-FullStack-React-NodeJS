import { describe, expect, it } from 'vitest';

import { homeQueryOptions } from '../api/home.queries';

describe('Home query options', () => {
  it('exposes the canonical Home query key and query function', () => {
    const options = homeQueryOptions();

    expect(options.queryKey).toEqual(['home', 'content']);
    expect(options.queryFn).toBeTypeOf('function');
  });
});
