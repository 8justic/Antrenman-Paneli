import { useState, useEffect, useCallback } from 'react'

const STORAGE_KEY = 'dashboard-v2-widgets'

// Tüm mevcut widget'lar
const ALL_WIDGETS = [
  { id: 'ctl', label: 'Fitness (CTL)', category: 'metrics', defaultEnabled: true, minSpan: 1 },
  { id: 'atl', label: 'Antrenman Yükü (ATL)', category: 'metrics', defaultEnabled: true, minSpan: 1 },
  { id: 'tsb', label: 'Form Dengesi (TSB)', category: 'metrics', defaultEnabled: true, minSpan: 1 },
  { id: 'vo2max', label: 'VO₂max', category: 'metrics', defaultEnabled: true, minSpan: 1 },
  { id: 'hrv', label: 'HRV', category: 'metrics', defaultEnabled: true, minSpan: 1 },
  { id: 'rhr', label: 'Dinlenik Nabız', category: 'metrics', defaultEnabled: true, minSpan: 1 },
  { id: 'readiness', label: 'Hazırlık Durumu', category: 'insights', defaultEnabled: true, minSpan: 2 },
  { id: 'fitnessTrend', label: 'Fitness Trendi', category: 'charts', defaultEnabled: true, minSpan: 2 },
  { id: 'weeklyLoad', label: 'Haftalık Yük', category: 'charts', defaultEnabled: true, minSpan: 2 },
  { id: 'zoneDistribution', label: 'Bölge Dağılımı', category: 'charts', defaultEnabled: true, minSpan: 2 },
  { id: 'upcomingRaces', label: 'Yaklaşan Yarışlar', category: 'planning', defaultEnabled: true, minSpan: 2 },
  { id: 'recentActivity', label: 'Son Aktiviteler', category: 'activity', defaultEnabled: true, minSpan: 2 },
  { id: 'aiInsight', label: 'AI Koç İçgörüsü', category: 'insights', defaultEnabled: true, minSpan: 4 },
]

function useWidgetRegistry() {
  const [widgets, setWidgets] = useState(() => {
    if (typeof window === 'undefined') return ALL_WIDGETS
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored)
        // Merge with defaults for new widgets
        return ALL_WIDGETS.map(w => {
          const storedWidget = parsed.find(p => p.id === w.id)
          return storedWidget ? { ...w, ...storedWidget } : w
        })
      }
    } catch (e) {
      console.warn('Widget registry parse error:', e)
    }
    return ALL_WIDGETS
  })

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(widgets))
    } catch (e) {
      console.warn('Widget registry save error:', e)
    }
  }, [widgets])

  const toggleWidget = useCallback((id) => {
    setWidgets(prev => prev.map(w =>
      w.id === id ? { ...w, enabled: !w.enabled } : w
    ))
  }, [])

  const updateWidget = useCallback((id, updates) => {
    setWidgets(prev => prev.map(w =>
      w.id === id ? { ...w, ...updates } : w
    ))
  }, [])

  const reorderWidgets = useCallback((newOrder) => {
    setWidgets(prev => {
      const map = new Map(prev.map(w => [w.id, w]))
      return newOrder.map(id => map.get(id)).filter(Boolean)
    })
  }, [])

  const enabled = widgets.filter(w => w.enabled)
  const disabled = widgets.filter(w => !w.enabled)

  return {
    all: widgets,
    enabled,
    disabled,
    toggleWidget,
    updateWidget,
    reorderWidgets,
    getWidget: (id) => widgets.find(w => w.id === id),
  }
}
