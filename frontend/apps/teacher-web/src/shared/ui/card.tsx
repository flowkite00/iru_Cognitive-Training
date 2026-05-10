import type { HTMLAttributes } from 'react';

import { cn } from '@/shared/lib/utils';

export type CardProps = HTMLAttributes<HTMLDivElement>;

export function Card({ className, ...props }: CardProps) {
  return <div className={cn('ui-card', className)} {...props} />;
}
