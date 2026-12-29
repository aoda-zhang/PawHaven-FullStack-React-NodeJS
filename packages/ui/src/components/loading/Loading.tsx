import { LoaderCircle } from 'lucide-react';
import { Lottie } from 'lottie-react';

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
            'fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm',
            className,
          )
        : 'inline-flex items-center justify-center'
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
      <LoaderCircle
        className={cn('size-5 animate-spin', className)}
        aria-hidden="true"
      />
    )}
  </div>
);
