// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ReportAnimalForm } from '../components/ReportAnimalForm';

vi.mock('lottie-react', () => ({ Lottie: () => null, default: () => null }));
vi.mock('lottie-web', () => ({ default: {} }));

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual('react-i18next');
  return {
    ...(actual as Record<string, unknown>),
    useTranslation: () => ({
      t: (key: string) => key,
      i18n: { language: 'en' },
    }),
  };
});

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
}));

const onSubmit = vi.fn().mockResolvedValue({ id: 'test-id' });

const renderForm = () => render(<ReportAnimalForm onSubmit={onSubmit} />);

describe('ReportAnimalForm validation messages', () => {
  beforeEach(() => {
    onSubmit.mockClear();
  });

  it('does not submit and shows required errors for every empty required field', async () => {
    renderForm();

    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'reportAnimal.submit' }));

    await waitFor(() => {
      expect(onSubmit).not.toHaveBeenCalled();
    });

    const expectedMessages = [
      'reportAnimal.address_required',
      'reportAnimal.color_required',
      'reportAnimal.photos_required',
      'reportAnimal.size_required',
      'reportAnimal.age_required',
      'reportAnimal.behavior_required',
      'reportAnimal.description_required',
    ];

    await waitFor(() => {
      expectedMessages.forEach((message) => {
        expect(screen.getAllByText(message).length).toBeGreaterThan(0);
      });
    });
  });
  it('requires an animal description when the user selects Other', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(screen.getByLabelText('reportAnimal.other'));
    await user.click(
      screen.getByRole('button', { name: 'reportAnimal.submit' }),
    );

    expect(
      await screen.findByText('reportAnimal.other_required'),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects an invalid optional contact email without submitting', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(
      screen.getByRole('textbox', { name: 'reportAnimal.email_label' }),
      'not-an-email',
    );
    await user.click(
      screen.getByRole('button', { name: 'reportAnimal.submit' }),
    );

    expect(
      await screen.findByText('reportAnimal.email_invalid'),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('enforces the 200-character description limit through the form', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(
      screen.getByRole('textbox', { name: 'reportAnimal.description_label' }),
      'a'.repeat(201),
    );
    await user.click(
      screen.getByRole('button', { name: 'reportAnimal.submit' }),
    );

    expect(
      await screen.findByText('reportAnimal.description_max'),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
