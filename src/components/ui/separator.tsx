import type { HTMLAttributes } from 'react'
import { cn } from '../../lib/utils.ts'

export function Separator({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div role="separator" className={cn('h-px w-full bg-neutral-200/80', className)} {...props} />
}
