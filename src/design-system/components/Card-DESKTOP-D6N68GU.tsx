/**
 * Card Component - Evergreen-inspired
 * Composable card component using Pane primitive
 */

import React, { forwardRef, type HTMLAttributes } from 'react';
import { Pane, Flex, Box } from '../primitives';
import type { SpacingKey } from '../tokens';

export interface CardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'ref'> {
  /** Card title */
  title?: string;
  /** Card subtitle */
  subtitle?: string;
  /** Card action (button, link, etc.) */
  action?: React.ReactNode;
  /** Card header content */
  header?: React.ReactNode;
  /** Card footer content */
  footer?: React.ReactNode;
  /** Elevation level */
  elevation?: 0 | 1 | 2 | 3 | 4;
  /** Interactive hover state */
  interactive?: boolean;
  /** Padding preset */
  padding?: 'none' | 'sm' | 'md' | 'lg' | 'xl';
  /** Border variant */
  borderVariant?: 'default' | 'strong' | 'none';
  /** Custom className */
  className?: string;
}

export const Card = forwardRef<HTMLDivElement, CardProps>(
  ({
    title,
    subtitle,
    action,
    header,
    footer,
    elevation = 1,
    interactive = false,
    padding = 'md',
    borderVariant = 'default',
    className = '',
    children,
    ...props
  }, ref) => {
    const hasHeader = title || subtitle || header || action;
    const hasFooter = footer;

    return (
      <Pane
        ref={ref}
        elevation={elevation}
        interactive={interactive}
        padding={padding}
        borderVariant={borderVariant}
        className={className}
        {...props}
      >
        {hasHeader && (
          <Box
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: 'var(--space-4)',
              marginBottom: 'var(--space-4)',
              paddingBottom: 'var(--space-4)',
              borderBottom: '1px solid var(--border-light)',
              flexWrap: 'wrap',
            }}
          >
            <div>
              {header || (
                <>
                  {title && <h3 style={{ margin: 0, fontSize: 'var(--font-size-lg)', fontWeight: 'var(--font-weight-bold)', color: 'var(--text-primary)' }}>{title}</h3>}
                  {subtitle && <p style={{ margin: 'var(--space-1) 0 0', fontSize: 'var(--font-size-sm)', color: 'var(--text-tertiary)' }}>{subtitle}</p>}
                </>
              )}
            </div>
            {action && (
              <Box style={{ flexShrink: 0, marginTop: 'var(--space-1)' }}>
                {action}
              </Box>
            )}
          </Box>
        )}
        
        <Box>{children}</Box>
        
        {hasFooter && (
          <Box
            style={{
              marginTop: 'var(--space-4)',
              paddingTop: 'var(--space-4)',
              borderTop: '1px solid var(--border-light)',
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 'var(--space-3)',
              flexWrap: 'wrap',
            }}
          >
            {footer}
          </Box>
        )}
      </Box>
    );
  }
);

Card.displayName = 'Card';

// ============ CARD HEADER ============

export interface CardHeaderProps extends HTMLAttributes<HTMLDivElement> {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
}

export const CardHeader = forwardRef<HTMLDivElement, CardHeaderProps>(
  ({ title, subtitle, action, className = '', children, ...props }, ref) => (
    <Box
      ref={ref}
      className={className}
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: 'var(--space-4)',
        marginBottom: 'var(--space-4)',
        paddingBottom: 'var(--space-4)',
        borderBottom: '1px solid var(--border-light)',
        flexWrap: 'wrap',
        ...props.style,
      }}
      {...props}
      ref={ref}
    >
      <div>
        {title && <h3 style={{ margin: 0, fontSize: 'var(--font-size-lg)', fontWeight: 'var(--font-weight-bold)', color: 'var(--text-primary)' }}>{title}</h3>}
        {subtitle && <p style={{ margin: 'var(--space-1) 0 0', fontSize: 'var(--font-size-sm)', color: 'var(--text-tertiary)' }}>{subtitle}</p>}
        {children}
      </div>
      {action && <Box style={{ flexShrink: 0, marginTop: 'var(--space-1)' }}>{action}</Box>}
    </Box>
  )
);

CardHeader.displayName = 'CardHeader';

// ============ CARD FOOTER ============

export interface CardFooterProps extends HTMLAttributes<HTMLDivElement> {
  justify?: 'flex-start' | 'center' | 'flex-end' | 'space-between';
}

export const CardFooter = forwardRef<HTMLDivElement, CardFooterProps>(
  ({ justify = 'flex-end', className = '', children, ...props }, ref) => (
    <Box
      ref={ref}
      className={className}
      style={{
        marginTop: 'var(--space-4)',
        paddingTop: 'var(--space-4)',
        borderTop: '1px solid var(--border-light)',
        display: 'flex',
        justifyContent: justify,
        gap: 'var(--space-3)',
        flexWrap: 'wrap',
        ...props.style,
      }}
      {...props}
      ref={ref}
    >
      {children}
    </Box>
  )
);

CardFooter.displayName = 'CardFooter';

// ============ CARD BODY ============

export const CardBody = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className = '', ...props }, ref) => (
    <Box
      ref={ref}
      className={className}
      as="div"
      {...props}
    />
  )
);

CardBody.displayName = 'CardBody';

export default Card;