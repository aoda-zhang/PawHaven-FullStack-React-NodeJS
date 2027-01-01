import { describe, expect, it } from 'vitest';

import {
  followStatusQueryOptions,
  rescueDetailQueryOptions,
} from '../api/rescueDetail.queries';
import { rescueDetailQueryKeys } from '../api/rescueDetail.queryKeys';

describe('Rescue Detail query options', () => {
  it('uses the page-owned key for rescue detail data', () => {
    expect(rescueDetailQueryOptions('animal-1').queryKey).toEqual(
      rescueDetailQueryKeys.detail('animal-1'),
    );
  });

  it('marks the user-specific follow status as auth-scoped', () => {
    const options = followStatusQueryOptions('animal-1');

    expect(options.queryKey).toEqual(
      rescueDetailQueryKeys.followStatus('animal-1'),
    );
    expect(options.meta).toMatchObject({ authScoped: true });
  });
});
