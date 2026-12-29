import { Lottie } from 'lottie-react';
import { LoaderCircle } from 'lucide-react';

import { cn } from '../../utils/cn';

import animationData from './loading.json';

export interface LoadingProps {
  type?: 'global' | 'local';
  label?: string;
  className?: string;
}

export const Loading = ({
  type = 'global',
  label = 'Loading',
  className,
}: LoadingProps) => (
  <div
    className={
      type === 'global'
        ? cn(
            'bg-background/80 fixed inset-0 z-50 flex items-center justify-center backdrop-blur-sm',
            className,
          )
        : cn('inline-flex size-5 items-center justify-center', className)
    }
    role="status"
    aria-label={label}
  >
    {type === 'global' ? (
      <Lottie
        src={animationData}
        loop
        autoplay
        aria-hidden="true"
        className="size-16"
      />
    ) : (
      <LoaderCircle className="size-full animate-spin" aria-hidden="true" />
    )}
  </div>
);
