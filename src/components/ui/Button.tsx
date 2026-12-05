import type { ReactNode } from 'react';
import { getButtonStyles } from '@/components/ui/button-logic';

interface ButtonProps {
  href?: string;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  children: ReactNode;
  className?: string;
  ariaLabel?: string;
}

/**
 * A link or a button in the site's pill shape. No client code of its own: the
 * hover lift and the press are the `.lift` rule in globals.css, so a Server
 * Component can render one without shipping or hydrating anything.
 */
export default function Button({
  href,
  onClick,
  variant = 'primary',
  size = 'md',
  children,
  className = '',
  ariaLabel,
}: ButtonProps) {
  const styles = getButtonStyles(size, variant, className);

  if (href) {
    return (
      <a href={href} className={styles} aria-label={ariaLabel}>
        {children}
      </a>
    );
  }

  return (
    <button type="button" onClick={onClick} className={styles} aria-label={ariaLabel}>
      {children}
    </button>
  );
}
