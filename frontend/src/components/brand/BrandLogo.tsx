import type { ImgHTMLAttributes } from 'react';

import iconOnlyLogo from '../../assets/brand/anicononly.png';
import darkStackedLogo from '../../assets/brand/anicon.png';
import lightStackedLogo from '../../assets/brand/an4-removebg-preview.png';
import horizontalLogo from '../../assets/brand/logohorizontal.png';
import { useTheme } from '../../theme/ThemeProvider';
import { cn } from '../../utils/cn';

type BrandLogoVariant = 'icon' | 'stacked' | 'horizontal';

interface BrandLogoProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  variant?: BrandLogoVariant;
  decorative?: boolean;
}

export function BrandLogo({
  alt = 'AntiCarbon',
  className,
  decorative = false,
  draggable = false,
  variant = 'stacked',
  ...props
}: BrandLogoProps) {
  const { theme } = useTheme();

  const src =
    variant === 'icon'
      ? iconOnlyLogo
      : variant === 'horizontal'
        ? horizontalLogo
        : theme === 'light'
          ? lightStackedLogo
          : darkStackedLogo;

  return (
    <img
      src={src}
      alt={decorative ? '' : alt}
      aria-hidden={decorative || undefined}
      draggable={draggable}
      className={cn('block h-auto max-w-full select-none object-contain', className)}
      {...props}
    />
  );
}
