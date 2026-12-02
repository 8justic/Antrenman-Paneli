import { useState, useEffect } from 'react'

/**
 * Responsive breakpoint hook
 * Returns: 'mobile' | 'tablet' | 'desktop' | 'wide'
 */
function useResponsiveBreakpoint() {
  const [breakpoint, setBreakpoint] = useState(() => {
    if (typeof window === 'undefined') return 'desktop'
    return getBreakpoint(window.innerWidth)
  })

  useEffect(() => {
    const handleResize = () => {
      setBreakpoint(getBreakpoint(window.innerWidth))
    }

    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  return breakpoint
}

function getBreakpoint(width) {
  if (width < 640) return 'mobile'
  if (width < 1024) return 'tablet'
  if (width < 1440) return 'desktop'
  return 'wide'
}

export const BREAKPOINTS = {
  mobile: 640,
  tablet: 1024,
  desktop: 1440,
}
