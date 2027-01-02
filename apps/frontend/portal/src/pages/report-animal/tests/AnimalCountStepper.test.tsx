// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import type { ReportAnimalFormValues } from '@pawhaven/shared/types';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FormProvider, useForm } from 'react-hook-form';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AnimalCountStepper } from '../components/AnimalCountStepper';

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual('react-i18next');
  return {
    ...(actual as Record<string, unknown>),
    useTranslation: () => ({ t: (key: string) => key }),
  };
});

vi.mock('lucide-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('lucide-react')>();
  return {
    ...actual,
    Minus: () => null,
    Plus: () => null,
  };
});

const renderStepper = (initialCount = 1) => {
  const state: { getCount: () => number | undefined } = {
    getCount: () => undefined,
  };
  const Harness = () => {
    const form = useForm<ReportAnimalFormValues>({
      defaultValues: { animalCount: initialCount },
    });
    state.getCount = () => form.getValues('animalCount');
    return (
      <FormProvider {...form}>
        <AnimalCountStepper label="Animal count" />
      </FormProvider>
    );
  };
  render(<Harness />);
  return state;
};

describe('AnimalCountStepper', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the initial count', () => {
    renderStepper(3);
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('increments the count when the plus button is clicked', async () => {
    const state = renderStepper(1);
    await userEvent
      .setup()
      .click(
        screen.getByRole('button', { name: 'reportAnimal.count_increase' }),
      );
    expect(state.getCount()).toBe(2);
  });

  it('decrements the count when the minus button is clicked', async () => {
    const state = renderStepper(3);
    await userEvent
      .setup()
      .click(
        screen.getByRole('button', { name: 'reportAnimal.count_decrease' }),
      );
    expect(state.getCount()).toBe(2);
  });

  it('stays at 1 after multiple decrease attempts', async () => {
    const state = renderStepper(1);
    const decreaseButton = screen.getByRole('button', {
      name: 'reportAnimal.count_decrease',
    });
    const user = userEvent.setup();
    await user.click(decreaseButton);
    await user.click(decreaseButton);
    await user.click(decreaseButton);
    expect(state.getCount()).toBe(1);
  });
});
