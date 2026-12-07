/**
 * Dashboard v2 - Modern Fitness Dashboard Components
 * 
 * A complete redesign with:
 * - Responsive layout system (mobile/tablet/desktop/wide)
 * - Widget-based architecture with localStorage persistence
 * - Progressive disclosure design (overview → detail)
 * - Accessibility-first components
 * - Modern CSS with design tokens
 * - Zero external chart dependencies (inline SVG)
 */

// Layout
export { default as DashboardShell } from './layout/DashboardShell'
export { default as CollapsibleSidebar } from './layout/CollapsibleSidebar'
export { default as TopBar } from './layout/TopBar'
export { default as ResponsiveGrid, AutoResponsiveGrid } from './layout/ResponsiveGrid'

// Hooks
export { default as useResponsiveBreakpoint } from './hooks/useResponsiveBreakpoint'
export { default as useDashboardLayout } from './hooks/useDashboardLayout'
export { default as useWidgetRegistry } from './hooks/useWidgetRegistry'

// Widgets
export { default as MetricWidget } from './widgets/MetricWidget'
export { default as ReadinessBadge } from './widgets/ReadinessBadge'
export { default as FitnessTrendMini } from './widgets/FitnessTrendMini'
export { default as WeeklyLoadBar } from './widgets/WeeklyLoadBar'
export { default as ZoneDistributionDonut } from './widgets/ZoneDistributionDonut'
export { default as UpcomingRaces } from './widgets/UpcomingRaces'
export { default as RecentActivityFeed } from './widgets/RecentActivityFeed'
export { default as AIInsightCard } from './widgets/AIInsightCard'
export { default as EmptyStateWidget } from './widgets/EmptyStateWidget'

// Views
export { default as OverviewView } from './views/OverviewView'

// Demo
export { default as DemoApp } from './DemoApp'