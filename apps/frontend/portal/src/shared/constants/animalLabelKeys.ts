import type {
  AnimalSize,
  AnimalType,
  Behavior,
  RescueAge,
} from '@pawhaven/shared/types';

/**
 * Literal label keys for the animal vocabularies shared by the report form and the rescue detail
 * pages. The keys are spelled out so the i18n gate can see them; both page slices import this map
 * instead of importing from each other (architecture rule A2).
 */
export const ANIMAL_TYPE_LABEL_KEYS: Record<AnimalType, string> = {
  cat: 'reportAnimal.cat',
  dog: 'reportAnimal.dog',
  other: 'reportAnimal.other',
};

export const SIZE_LABEL_KEYS: Record<AnimalSize, string> = {
  small: 'reportAnimal.size_small',
  medium: 'reportAnimal.size_medium',
  large: 'reportAnimal.size_large',
};

export const AGE_LABEL_KEYS: Record<RescueAge, string> = {
  baby: 'reportAnimal.baby',
  adult: 'reportAnimal.adult',
};

export const BEHAVIOR_LABEL_KEYS: Record<Behavior, string> = {
  friendly: 'reportAnimal.behavior_friendly',
  wary: 'reportAnimal.behavior_wary',
  aggressive: 'reportAnimal.behavior_aggressive',
  unknown: 'reportAnimal.behavior_unknown',
};

export const resolveLabelKey = (
  keys: Record<string, string>,
  value: string,
): string => keys[value] ?? value;
