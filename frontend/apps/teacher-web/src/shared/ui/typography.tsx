import { createElement } from 'react';
import type { HTMLAttributes } from 'react';

import { cn } from '@/shared/lib/utils';

type TypographyElement =
  | 'blockquote'
  | 'code'
  | 'div'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'h4'
  | 'li'
  | 'ol'
  | 'p'
  | 'small'
  | 'span'
  | 'ul';

type TypographyVariant =
  | 'blockquote'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'h4'
  | 'inline-code'
  | 'large'
  | 'lead'
  | 'list'
  | 'muted'
  | 'p'
  | 'small';

export type TypographyProps = HTMLAttributes<HTMLElement> & {
  as?: TypographyElement;
  variant?: TypographyVariant;
};

export function Typography({
  as = 'p',
  className,
  variant = 'p',
  ...props
}: TypographyProps) {
  return createElement(as, {
    className: cn('ui-typography', `ui-typography--${variant}`, className),
    ...props,
  });
}
