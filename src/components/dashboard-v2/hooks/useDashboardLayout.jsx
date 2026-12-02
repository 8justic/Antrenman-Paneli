import { useState, useEffect, useCallback } from 'react'

const STORAGE_KEY = 'dashboard-v2-layout'

const DEFAULT_LAYOUT = {
  sidebarOpen: true,
  activeView: 'overview',
  widgetOrder: [],
  pinnedMetrics: ['ctl', 'tsb', 'vo2max', 'hrv'],
}

function useDashboardLayout() {
  const [layout, setLayout] = useState(() => {
    if (typeof window === 'undefined') return DEFAULT_LAYOUT
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        return { ...DEFAULT_LAYOUT, ...JSON.parse(stored) }
      }
    } catch (e) {
      console.warn('Dashboard layout parse error:', e)
    }
    return DEFAULT_LAYOUT
  })

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(layout))
    } catch (e) {
      console.warn('Dashboard layout save error:', e)
    }
  }, [layout])

  const updateLayout = useCallback((updates) => {
    setLayout(prev => ({ ...prev, ...updates }))
  }, [])

  const toggleSidebar = useCallback(() => {
    setLayout(prev => ({ ...prev, sidebarOpen: !prev.sidebarOpen }))
  }, [])

  const setActiveView = useCallback((view) => {
    setLayout(prev => ({ ...prev, activeView: view }))
  }, [])

  const pinMetric = useCallback((metricKey) => {
    setLayout(prev => {
      const pinned = prev.pinnedMetrics.includes(metricKey)
        ? prev.pinnedMetrics.filter(k => k !== metricKey)
        : [...prev.pinnedMetrics, metricKey]
      return { ...prev, pinnedMetrics: pinned }
    })
  }, [])

  const reorderWidgets = useCallback((newOrder) => {
    setLayout(prev => ({ ...prev, widgetOrder: newOrder }))
  }, [])

  return {
    ...layout,
    updateLayout,
    toggleSidebar,
    setActiveView,
    pinMetric,
    reorderWidgets,
  }
}
