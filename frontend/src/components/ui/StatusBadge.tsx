type Variant = 'neutral' | 'amber' | 'green' | 'red' | 'blue';

const VARIANT_STYLES: Record<Variant, string> = {
  neutral: 'bg-stone-100 text-neutral-700',
  amber: 'bg-amber-100 text-amber-800',
  green: 'bg-green-100 text-green-800',
  red: 'bg-red-100 text-red-800',
  blue: 'bg-blue-100 text-blue-800',
};

import type { ReactNode } from 'react';

type Props = {
  children: ReactNode;
  variant?: Variant;
  className?: string;
};

export function StatusBadge({
  children,
  variant = 'neutral',
  className = '',
}: Props) {
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${VARIANT_STYLES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
