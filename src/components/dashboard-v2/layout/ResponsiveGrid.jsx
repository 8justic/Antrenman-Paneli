import React from 'react'
import { useResponsiveBreakpoint } from '../hooks/useResponsiveBreakpoint'
import './ResponsiveGrid.css'

const GRID_CONFIG = {
  mobile: { columns: 1, gap: 'var(--space-3)' },
  tablet: { columns: 2, gap: 'var(--space-4)' },
  desktop: { columns: 4, gap: 'var(--space-4)' },
  wide: { columns: 5, gap: 'var(--space-4)' },
}

function ResponsiveGrid({ 
  children, 
  breakpoint: forcedBreakpoint,
  className = '',
}) {
  const autoBreakpoint = useResponsiveBreakpoint()
  const breakpoint = forcedBreakpoint || autoBreakpoint
  const config = GRID_CONFIG[breakpoint] || GRID_CONFIG.desktop

  const childrenArray = React.Children.toArray(children).filter(React.isValidElement)

  return (
    <div
      className={`responsive-grid ${className}`}
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${config.columns}, 1fr)`,
        gap: config.gap,
      }}
      role="region"
      aria-label="Dashboard içerikleri"
      data-breakpoint={breakpoint}
    >
      {childrenArray.map((child, index) => {
        const span = Math.min(child.props.span || 1, config.columns)
        const minWidth = child.props.minWidth

        return React.cloneElement(child, {
          key: child.key || `grid-child-${index}`,
          style: {
            ...child.props.style,
            gridColumn: `span ${span}`,
            minWidth: minWidth || undefined,
          },
          __gridSpan: span,
          __gridBreakpoint: breakpoint,
        })
      })}
    </div>
  )
}

/* Auto breakpoint version - uses hook internally */
export function AutoResponsiveGrid({ children, className = '' }) {
  return <ResponsiveGrid children={children} className={className} />
}
