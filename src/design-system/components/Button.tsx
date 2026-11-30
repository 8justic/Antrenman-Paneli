/**
 * Button Component - Evergreen-inspired
 * Follows Emil Kowalski's Design Engineering principles
 */

import React, { forwardRef, type ButtonHTMLAttributes, type ForwardRefExoticComponent, type RefAttributes } from 'react';
import { Box } from '../primitives';
import type { SpacingKey } from '../tokens';

export type ButtonVariant = 'primary' | 'secondary' | 'destructive' | 'ghost' | 'outline';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'size'> {
  /** Button variant */
  variant?: ButtonVariant;
  /** Button size */
  size?: ButtonSize;
  /** Loading state */
  loading?: boolean;
  /** Left icon */
  leftIcon?: React.ReactNode;
  /** Right icon */
  rightIcon?: React.ReactNode;
  /** Full width */
  fullWidth?: boolean;
  /** Custom className */
  className?: string;
}

const variantStyles: Record<ButtonVariant, React.CSSProperties> = {
  primary: {
    backgroundColor: 'var(--color-primary)',
    color: 'var(--color-on-primary, var(--text-inverse))',
    border: 'none',
  },
  secondary: {
    backgroundColor: 'var(--color-secondary)',
    color: 'var(--color-on-secondary, var(--text-inverse))',
    border: 'none',
  },
  destructive: {
    backgroundColor: 'var(--color-destructive)',
    color: 'var(--color-on-destructive, var(--text-inverse))',
    border: 'none',
  },
  ghost: {
    backgroundColor: 'transparent',
    color: 'var(--text-primary)',
    border: '1px solid var(--border-light)',
  },
  outline: {
    backgroundColor: 'transparent',
    color: 'var(--text-primary)',
    border: '1px solid var(--border-medium)',
  },
};

const sizeStyles: Record<ButtonSize, React.CSSProperties> = {
  sm: {
    padding: '0.5rem 1rem',
    fontSize: 'var(--font-size-sm)',
    height: 'var(--sizes-button-sm, 32px)',
    borderRadius: 'var(--radius-md)',
    gap: 'var(--space-2)',
  },
  md: {
    padding: '0.75rem 1.25rem',
    fontSize: 'var(--font-size-sm)',
    height: 'var(--sizes-button-md, 40px)',
    borderRadius: 'var(--radius-lg)',
    gap: 'var(--space-2)',
  },
  lg: {
    padding: '1rem 2rem',
    fontSize: 'var(--font-size-base)',
    height: 'var(--sizes-button-lg, 48px)',
    borderRadius: 'var(--radius-xl)',
    gap: 'var(--space-3)',
  },
  icon: {
    padding: '0.5rem',
    width: 'var(--sizes-button-md, 40px)',
    height: 'var(--sizes-button-md, 40px)',
    borderRadius: 'var(--radius-full)',
    padding: '0',
    justifyContent: 'center',
  },
};

const baseStyles: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontFamily: 'inherit',
  fontWeight: 'var(--font-weight-semibold)',
  lineHeight: 1,
  borderRadius: 'var(--radius-full)',
  cursor: 'pointer',
  transition: 'transform 160ms cubic-bezier(0.4, 0, 0.2, 1), opacity 160ms cubic-bezier(0.4, 0, 0.2, 1), background-color 160ms cubic-bezier(0.4, 0, 0.2, 1), border-color 160ms cubic-bezier(0.4, 0, 0.2, 1), box-shadow 160ms cubic-bezier(0.4, 0, 0.2, 1)',
  outline: 'none',
  textDecoration: 'none',
  whiteSpace: 'nowrap',
  userSelect: 'none',
  verticalAlign: 'middle',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({
    variant = 'primary',
    size = 'md',
    loading = false,
    leftIcon,
    rightIcon,
    fullWidth = false,
    className = '',
    disabled,
    children,
    style,
    className: classNameProp,
    ...props
  }, ref) => {
    const isDisabled = disabled || loading;
    const combinedClassName = [classNameProp, className].filter(Boolean).join(' ');

    return (
      <button
        ref={ref}
        type="button"
        disabled={isDisabled}
        aria-disabled={isDisabled}
        aria-busy={loading}
        className={combinedClassName}
        style={{
          ...baseStyles,
          ...variantStyles[variant],
          ...sizeStyles[size],
          width: fullWidth ? '100%' : 'auto',
          opacity: isDisabled ? 0.6 : 1,
          pointerEvents: isDisabled ? 'none' : 'auto',
          ...style,
        }}
        {...props}
      >
        {loading ? (
          <>
            <svg
              className="button-spinner"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              style={{
                animation: 'button-spin 600ms linear infinite',
                marginRight: leftIcon || children ? 'var(--space-2)' : 0,
                marginLeft: rightIcon && !leftIcon && !children ? 'var(--space-2)' : 0,
              }}
              aria-hidden="true"
            >
              <circle
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray="31.4 31.4"
                style={{
                  strokeDashOffset: '0',
                  animation: 'button-spin-dash 1.5s ease-in-out infinite',
                }}
              />
            </svg>
            {children && <span style={{ opacity: 0.7 }}>{children}</span>}
          </>
        ) : (
          <>
            {leftIcon && <span style={{ display: 'flex', alignItems: 'center' }}>{leftIcon}</span>}
            {children}
            {rightIcon && <span style={{ display: 'flex', alignItems: 'center', marginLeft: leftIcon || children ? 'var(--space-2)' : 0 }}>{rightIcon}</span>}
          </>
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';

// ============ ICON BUTTON ============

export interface IconButtonProps extends Omit<ButtonProps, 'size' | 'children'> {
  'aria-label': string;
  icon: React.ReactNode;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ 'aria-label': ariaLabel, icon, ...props }, ref) => (
    <Button
      ref={ref}
      size="icon"
      aria-label={ariaLabel}
      className="icon-button"
      style={{ padding: 0 }}
      {...props}
    >
      {icon}
    </Button>
  )
);

IconButton.displayName = 'IconButton';

// ============ BUTTON GROUP ============

export interface ButtonGroupProps {
  children: React.ReactNode;
  className?: string;
  vertical?: boolean;
}

export const ButtonGroup = ({ children, className = '', vertical = false }: ButtonGroupProps) => (
  <div
    className={className}
    style={{
      display: 'inline-flex',
      flexDirection: vertical ? 'column' : 'row',
      gap: 'var(--space-2)',
      isolation: 'isolate',
    }}
    role="group"
  >
    {React.Children.map(children, (child, index) => {
      if (!React.isValidElement(child)) return child;
      
      return React.cloneElement(child as React.ReactElement<any>, {
        className: [
          (child.props as any).className,
          'button-group-item',
          index === 0 ? 'first' : '',
        ].filter(Boolean).join(' '),
      });
    })}
  </div>
);

// Add CSS for button group items
const styleSheet = typeof document !== 'undefined' ? document.createElement('style') : null;
if (styleSheet) {
  styleSheet.textContent = `
    .button-group-item:first-child {
      border-top-right-radius: 0;
      border-bottom-right-radius: 0;
    }
    .button-group-item:last-child {
      border-top-left-radius: 0;
      border-bottom-left-radius: 0;
    }
    .button-group-item:not(:first-child):not(:last-child) {
      border-radius: 0;
    }
    .button-group-item:not(:first-child) {
      margin-left: -1px;
    }
    .button-group-item:focus {
      z-index: 1;
    }
    .button-group-item:focus-visible {
      z-index: 2;
    }
  `;
  if (typeof document !== 'undefined') {
    document.head.appendChild(styleSheet);
  }
`

// ============ LOADING SPINNER STYLES ============

if (typeof document !== 'undefined') {
  const spinnerStyleSheet = document.createElement('style');
  spinnerStyleSheet.textContent = `
    @keyframes button-spin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    @keyframes button-spin-dash {
      0% { stroke-dasharray: 1, 200; stroke-dashoffset: 0; }
      50% { stroke-dasharray: 89, 200; stroke-dashoffset: -35px; }
      100% { stroke-dasharray: 89, 200; stroke-dashoffset: -124px; }
    }
    .button-spinner {
      display: inline-block;
      vertical-align: middle;
    }
  `;
  document.head.appendChild(spinnerStyleSheet);
}

export default Button;