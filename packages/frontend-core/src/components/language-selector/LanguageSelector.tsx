import { supportedLngs } from '@pawhaven/i18n/supportedLngs';
import { Button } from '@pawhaven/ui';
import clsx from 'clsx';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

const shortCode = (language: string) => language.split('-')[0].toUpperCase();

const displayName = (language: string, uiLanguage: string): string => {
  try {
    const names = new Intl.DisplayNames([uiLanguage], { type: 'language' });
    return names.of(language) ?? language;
  } catch {
    return language;
  }
};

interface LanguageMenuProps {
  current: string;
  uiLanguage: string;
  onSelect: (language: string) => void;
}

const LanguageMenu = ({ current, uiLanguage, onSelect }: LanguageMenuProps) => {
  return (
    <ul className="flex min-w-44 flex-col gap-1" role="menu">
      {supportedLngs.map((language) => {
        const active = language === current;
        return (
          <li key={language} role="none">
            <Button
              type="button"
              role="menuitemradio"
              aria-checked={active}
              variant="ghost"
              onClick={() => onSelect(language)}
              className={clsx(
                'rounded-input-large flex w-full items-center gap-3 px-2.5 py-2 text-left text-sm transition-colors',
                active
                  ? 'bg-primary-light text-primary hover:text-primary font-medium'
                  : 'text-text-secondary',
              )}
            >
              <span
                aria-hidden="true"
                className="bg-accent text-text-tertiary flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold tracking-wide"
              >
                {shortCode(language)}
              </span>
              <span className="flex-1 font-medium">
                {displayName(language, uiLanguage)}
              </span>
              {active && (
                <Check className="size-4 shrink-0" aria-hidden="true" />
              )}
            </Button>
          </li>
        );
      })}
    </ul>
  );
};

interface LanguageSelectorProps {
  align?: 'start' | 'end';
}

export const LanguageSelector = ({
  align = 'start',
}: LanguageSelectorProps) => {
  const { i18n, t } = useTranslation();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const current = i18n.language;
  const uiLanguage = i18n.resolvedLanguage ?? i18n.language;

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleSelect = (language: string) => {
    i18n.changeLanguage(language);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative inline-block">
      <Button
        type="button"
        variant="ghost"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${shortCode(current)} — ${t('common.select_language')}`}
        onClick={() => setOpen((value) => !value)}
        className="border-border bg-surface text-text-secondary hover:border-border-hover hover:text-text rounded-button inline-flex shrink-0 items-center gap-2 border px-2.5 py-1.5 text-sm shadow-sm transition-colors"
      >
        <Globe className="size-4 shrink-0" aria-hidden="true" />
        <span
          aria-hidden="true"
          className="bg-accent text-text-tertiary flex items-center justify-center rounded px-1.5 py-0.5 text-xs font-semibold tracking-wide"
        >
          {shortCode(current)}
        </span>
        <ChevronDown
          className={clsx(
            'size-4 shrink-0 transition-transform duration-200',
            open && 'rotate-180',
          )}
          aria-hidden="true"
        />
      </Button>
      {open && (
        <div
          className={clsx(
            'bg-surface border-border shadow-dropdown absolute top-full z-50 mt-2',
            align === 'end' ? 'right-0' : 'left-0',
          )}
        >
          <LanguageMenu
            current={current}
            uiLanguage={uiLanguage}
            onSelect={handleSelect}
          />
        </div>
      )}
    </div>
  );
};
