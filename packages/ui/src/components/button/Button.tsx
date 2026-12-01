import { Slot, Slottable } from '@radix-ui/react-slot';
import type { VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import * as React from 'react';

import { cn } from '../../utils/cn';

import { buttonVariants } from './buttonVariants';

export type ButtonSize = 'md' | 'icon';

export interface ButtonProps
  extends
    React.ComponentProps<'button'>,
    Omit<VariantProps<typeof buttonVariants>, 'size'> {
  size?: ButtonSize;
  asChild?: boolean;
  loading?: boolean;
}

export const Button = ({
  className,
  variant,
  size,
  asChild = false,
  loading = false,
  disabled,
  children,
  onClickCapture,
  ...props
}: ButtonProps) => {
  const Comp = asChild ? Slot : 'button';
  const isUnavailable = Boolean(disabled || loading);

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      disabled={asChild ? undefined : isUnavailable}
      aria-disabled={asChild && isUnavailable ? true : props['aria-disabled']}
      aria-busy={loading || undefined}
      onClickCapture={(event) => {
        if (asChild && isUnavailable) {
          event.preventDefault();
          event.stopPropagation();
        }

        onClickCapture?.(event);
      }}
      {...props}
    >
      {loading && (
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      )}
      {asChild ? <Slottable>{children}</Slottable> : children}
    </Comp>
  );
};
