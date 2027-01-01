import { describe, expect, it } from 'vitest';

import { rescueCasesQueryOptions } from '../api/rescueCases.queries';

describe('Rescue Cases query options', () => {
  it('exposes the canonical list query key and query function', () => {
    const options = rescueCasesQueryOptions();

    expect(options.queryKey).toEqual(['rescueCases', 'list', undefined]);
    expect(options.queryFn).toBeTypeOf('function');
  });
});
