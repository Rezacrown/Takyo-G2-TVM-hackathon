import { cva, type VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'react'
import { cn } from '../../lib/utils.ts'

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight transition-colors',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-neutral-950 text-white',
        secondary: 'border-neutral-200 bg-neutral-100 text-neutral-700',
        outline: 'border-neutral-200 bg-white text-neutral-700',
        bull: 'border-emerald-200/80 bg-emerald-50 text-emerald-700',
        bear: 'border-red-200/80 bg-red-50 text-red-700',
        neutral: 'border-neutral-200 bg-neutral-100 text-neutral-600',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
)

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />
}
