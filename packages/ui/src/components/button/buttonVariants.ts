import { cva } from 'class-variance-authority';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-button text-sm font-medium transition-all cursor-pointer disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed focus-ring [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-fg hover:bg-primary-active',
        destructive: 'bg-error text-text-inverse hover:bg-error/90',
        outline:
          'border border-border bg-background text-text hover:bg-muted hover:text-text',
        secondary: 'bg-muted text-text hover:bg-muted-strong',
        ghost: 'hover:bg-muted hover:text-text',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        md: 'h-control px-control-x py-control-y',
        icon: 'h-control w-control rounded-button',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'md',
    },
  },
);
