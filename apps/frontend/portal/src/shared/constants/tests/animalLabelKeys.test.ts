import { describe, expect, it } from 'vitest';

import { ANIMAL_TYPE_LABEL_KEYS, resolveLabelKey } from '../animalLabelKeys';

describe('resolveLabelKey', () => {
  it('resolves a vocabulary value to its label key', () => {
    expect(resolveLabelKey(ANIMAL_TYPE_LABEL_KEYS, 'cat')).toBe(
      'reportAnimal.cat',
    );
  });

  it('falls back to the raw value when the vocabulary has no key', () => {
    expect(resolveLabelKey(ANIMAL_TYPE_LABEL_KEYS, 'lizard')).toBe('lizard');
  });
});
