import '@testing-library/jest-dom/vitest';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { RelevantGuides } from '../components/RelevantGuides';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('@/modules/guide', () => ({
  GuidePdfPreviewDialog: ({
    template,
    title,
    fileName,
    onOpenChange,
  }: {
    template: string;
    title: string;
    fileName: string;
    onOpenChange: (open: boolean) => void;
  }) => (
    <div data-testid="guide-preview" data-template={template}>
      <span>{title}</span>
      <span>{fileName}</span>
      <button type="button" onClick={() => onOpenChange(false)}>
        close-preview
      </button>
    </div>
  ),
}));

describe('RelevantGuides', () => {
  it('opens the matching PDF preview and closes it on request', async () => {
    render(<RelevantGuides />);

    fireEvent.click(
      screen.getByRole('button', { name: /rescueDetail\.guide_injured/ }),
    );

    const preview = await screen.findByTestId('guide-preview');
    expect(preview).toHaveAttribute('data-template', 'injuryResponse');
    expect(screen.getByText('rescueDetail.guide_injured')).toBeInTheDocument();
    expect(screen.getByText('injuryResponse.pdf')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'close-preview' }));
    await waitFor(() =>
      expect(screen.queryByTestId('guide-preview')).not.toBeInTheDocument(),
    );
  });

  it('opens the selected kitten-care guide rather than reusing another guide', async () => {
    render(<RelevantGuides />);

    fireEvent.click(
      screen.getByRole('button', { name: /rescueDetail\.guide_kitten/ }),
    );

    expect(await screen.findByTestId('guide-preview')).toHaveAttribute(
      'data-template',
      'kittenCare',
    );
  });
});
