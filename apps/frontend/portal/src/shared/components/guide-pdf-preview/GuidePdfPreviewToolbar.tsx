import { Button } from '@pawhaven/ui';
import { ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface GuidePdfPreviewToolbarProps {
  pageNumber: number;
  pageCount: number;
  scale: number;
  onPageChange: (page: number) => void;
  onScaleChange: (scale: number) => void;
}

export const GuidePdfPreviewToolbar = ({
  pageNumber,
  pageCount,
  scale,
  onPageChange,
  onScaleChange,
}: GuidePdfPreviewToolbarProps) => {
  const { t } = useTranslation();

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={pageNumber <= 1}
          onClick={() => onPageChange(Math.max(1, pageNumber - 1))}
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          {t('rescueGuide.preview_previous')}
        </Button>
        <span className="text-text-secondary min-w-20 text-center text-sm tabular-nums">
          {pageCount > 0 ? `${pageNumber} / ${pageCount}` : '—'}
        </span>
        <Button
          type="button"
          variant="outline"
          disabled={pageNumber >= pageCount}
          onClick={() => onPageChange(Math.min(pageCount, pageNumber + 1))}
        >
          {t('rescueGuide.preview_next')}
          <ChevronRight className="size-4" aria-hidden="true" />
        </Button>
      </div>

      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={scale <= 0.6}
          aria-label={t('rescueGuide.preview_zoom_out')}
          onClick={() => onScaleChange(Math.max(0.6, scale - 0.2))}
        >
          <Minus className="size-4" aria-hidden="true" />
        </Button>
        <span className="text-text-secondary min-w-12 text-center text-sm tabular-nums">
          {Math.round(scale * 100)}%
        </span>
        <Button
          type="button"
          variant="outline"
          disabled={scale >= 2}
          aria-label={t('rescueGuide.preview_zoom_in')}
          onClick={() => onScaleChange(Math.min(2, scale + 0.2))}
        >
          <Plus className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
};
