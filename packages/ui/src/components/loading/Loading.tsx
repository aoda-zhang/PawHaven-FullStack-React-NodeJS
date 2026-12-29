import { Lottie } from 'lottie-react';
import { LoaderCircle } from 'lucide-react';

import { cn } from '../../utils/cn';

import animationData from './loading.json';

export interface LoadingProps {
  type?: 'global' | 'local';
  className?: string;
}

export const Loading = ({ type = 'global', className }: LoadingProps) => (
  <div
    role={type === 'global' ? 'status' : undefined}
    aria-atomic={type === 'global' ? 'true' : undefined}
    aria-hidden={type === 'local' ? true : undefined}
    className={
      type === 'global'
        ? cn(
            'bg-background/80 fixed inset-0 z-50 flex items-center justify-center backdrop-blur-sm',
            className,
          )
        : cn('inline-flex size-5 items-center justify-center', className)
    }
  >
    {type === 'global' ? (
      <>
        <span className="sr-only">Loading</span>
        <Lottie
          src={animationData}
          loop
          autoplay
          aria-hidden="true"
          className="size-16"
        />
      </>
    ) : (
      <LoaderCircle
        className="text-primary size-full animate-spin"
        aria-hidden="true"
      />
    )}
  </div>
);
