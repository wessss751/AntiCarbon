import type { HTMLAttributes } from 'react';

import { cn } from '../../utils/cn';

interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  circle?: boolean;
}

export function Skeleton({ circle = false, className, ...props }: SkeletonProps) {
  return (
    <div
      className={cn(
        'skeleton-shimmer rounded-xl bg-white/6',
        circle ? 'rounded-full' : 'rounded-xl',
        className,
      )}
      {...props}
    />
  );
}
