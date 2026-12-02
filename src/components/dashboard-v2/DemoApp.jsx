import React, { useState, useEffect, useMemo } from 'react'
import DashboardShell from './layout/DashboardShell'
import OverviewView from './views/OverviewView'
import { AutoResponsiveGrid } from './layout/ResponsiveGrid'
import MetricWidget from './widgets/MetricWidget'
import ReadinessBadge from './widgets/ReadinessBadge'
import FitnessTrendMini from './widgets/FitnessTrendMini'
import WeeklyLoadBar from './widgets/WeeklyLoadBar'
import ZoneDistributionDonut from './widgets/ZoneDistributionDonut'
import UpcomingRaces from './widgets/UpcomingRaces'
import RecentActivityFeed from './widgets/RecentActivityFeed'
import AIInsightCard from './widgets/AIInsightCard'
import EmptyStateWidget from './widgets/EmptyStateWidget'
import { useResponsiveBreakpoint } from './hooks/useResponsiveBreakpoint'
import { useDashboardLayout } from './hooks/useDashboardLayout'
import { useWidgetRegistry } from './hooks/useWidgetRegistry'
import './DemoApp.css'

// Mock data generators
const mockFitnessData = useMemo(() => {
  const data = []
  const now = new Date()
  for (let i = 89; i >= 0; i--) {
    const date = new Date(now.getTime() - i * 86400000)
    data.push({
      date: date.toISOString().split('T')[0],
      ctl: Math.max(20, 50 + Math.sin(i / 10) * 15 + Math.random() * 5),
      atl: Math.max(15, 40 + Math.sin(i / 7) * 12 + Math.random() * 4),
      tsb: 10 + Math.sin(i / 10) * 3 - Math.sin(i / 7) * 2 + Math.random() * 3,
      vo2max: 58 + Math.sin(i / 30) * 2,
    })
  }
  return data
}, [])

const mockActivities = useMemo(() => {
  const data = []
  const now = new Date()
  const types = ['Run', 'Ride', 'Swim', 'Walk']
  const names = ['Sabah Koşusu', 'Tempo Koşu', 'Uzun Koşu', 'Interval Antrenman', 'Recovery Koşu', 'Bisiklet Turu', 'Yüzme']
  for (let i = 0; i < 50; i++) {
    const date = new Date(now.getTime() - i * 86400000 * 1.5)
    const type = types[Math.floor(Math.random() * types.length)]
    const isRun = type === 'Run'
    const distance = isRun ? 5000 + Math.random() * 15000 : 20000 + Math.random() * 50000
    const movingTime = isRun ? 1800 + Math.random() * 3600 : 3600 + Math.random() * 7200
    const avgHR = 120 + Math.random() * 50
    const tss = 30 + Math.random() * 100
    const maxHR = avgHR + 20 + Math.random() * 20
    
    // Generate HR zones for run activities
    let hrZones = null
    if (isRun) {
      const zones = [0, 0, 0, 0, 0]
      const totalTime = movingTime
      // Distribute time across zones
      const dist = [0.3, 0.35, 0.2, 0.1, 0.05] // Z1-Z5 typical distribution
      dist.forEach((d, i) => {
        zones[i] = Math.round(totalTime * d * (0.8 + Math.random() * 0.4))
      })
      hrZones = zones
    }
    
    data.push({
      id: `i${1000 + i}`,
      start_date_local: date.toISOString(),
      name: names[Math.floor(Math.random() * names.length)],
      type,
      distance,
      moving_time: Math.round(movingTime),
      average_heartrate: Math.round(avgHR),
      max_heartrate: Math.round(maxHR),
      icu_training_load: Math.round(tss),
      hr_zones: hrZones,
    })
  }
  return data
}, [])

const mockWellness = useMemo(() => {
  const data = []
  const now = new Date()
  for (let i = 89; i >= 0; i--) {
    const date = new Date(now.getTime() - i * 86400000)
    data.push({
      date: date.toISOString().split('T')[0],
      resting_hr: Math.round(48 + Math.random() * 6),
      hrv: Math.round(45 + Math.random() * 25),
      hrvSDNN: Math.round(45 + Math.random() * 25),
      sleep_score: Math.round(65 + Math.random() * 25),
      sleep_hours: Math.round((7 + Math.random() * 1.5) * 10) / 10,
      steps: Math.round(6000 + Math.random() * 8000),
    })
  }
  return data
}, [])

const mockRaces = [
  { id: 'r1', name: 'İstanbul Marathonu', date: '2025-11-02', distance: '42.2 km', type: 'road', elevation: 150 },
  { id: 'r2', name: 'Belgrad Ormanı 21k', date: '2025-10-19', distance: '21.1 km', type: 'road', elevation: 80 },
  { id: 'r3', name: 'Uludağ Trail 30k', date: '2025-09-28', distance: '30 km', type: 'trail', elevation: 1200 },
  { id: 'r4', name: 'Antalya 10k', date: '2026-01-15', distance: '10 km', type: 'road', elevation: 50 },
]

// Since we can't use useMemo at module level, we'll generate data inside component
function generateMockData() {
  const now = new Date()
  const fitnessData = []
  for (let i = 89; i >= 0; i--) {
    const date = new Date(now.getTime() - i * 86400000)
    fitnessData.push({
      date: date.toISOString().split('T')[0],
      ctl: Math.max(20, 50 + Math.sin(i / 10) * 15 + Math.random() * 5),
      atl: Math.max(15, 40 + Math.sin(i / 7) * 12 + Math.random() * 4),
      tsb: 10 + Math.sin(i / 10) * 3 - Math.sin(i / 7) * 2 + Math.random() * 3,
      vo2max: 58 + Math.sin(i / 30) * 2,
    })
  }
  
  const activitiesData = []
  const types = ['Run', 'Ride', 'Swim', 'Walk']
  const names = ['Sabah Koşusu', 'Tempo Koşu', 'Uzun Koşu', 'Interval Antrenman', 'Recovery Koşu', 'Bisiklet Turu', 'Yüzme']
  for (let i = 0; i < 50; i++) {
    const date = new Date(now.getTime() - i * 86400000 * 1.5)
    const type = types[Math.floor(Math.random() * types.length)]
    const isRun = type === 'Run'
    const distance = isRun ? 5000 + Math.random() * 15000 : 20000 + Math.random() * 50000
    const movingTime = isRun ? 1800 + Math.random() * 3600 : 3600 + Math.random() * 7200
    const avgHR = 120 + Math.random() * 50
    const tss = 30 + Math.random() * 100
    const maxHR = avgHR + 20 + Math.random() * 20
    
    let hrZones = null
    if (isRun) {
      const zones = [0, 0, 0, 0, 0]
      const totalTime = movingTime
      const dist = [0.3, 0.35, 0.2, 0.1, 0.05]
      dist.forEach((d, i) => {
        zones[i] = Math.round(totalTime * d * (0.8 + Math.random() * 0.4))
      })
      hrZones = zones
    }
    
    activitiesData.push({
      id: `i${1000 + i}`,
      start_date_local: date.toISOString(),
      name: names[Math.floor(Math.random() * names.length)],
      type,
      distance,
      moving_time: Math.round(movingTime),
      average_heartrate: Math.round(avgHR),
      max_heartrate: Math.round(maxHR),
      icu_training_load: Math.round(tss),
      hr_zones: hrZones,
    })
  }
  
  const wellnessData = []
  for (let i = 89; i >= 0; i--) {
    const date = new Date(now.getTime() - i * 86400000)
    wellnessData.push({
      date: date.toISOString().split('T')[0],
      resting_hr: Math.round(48 + Math.random() * 6),
      hrv: Math.round(45 + Math.random() * 25),
      hrvSDNN: Math.round(45 + Math.random() * 25),
      sleep_score: Math.round(65 + Math.random() * 25),
      sleep_hours: Math.round((7 + Math.random() * 1.5) * 10) / 10,
      steps: Math.round(6000 + Math.random() * 8000),
    })
  }
  
  return { fitnessData, activitiesData, wellnessData }
}

function DemoApp() {
  const [breakpoint, setBreakpoint] = useState('desktop')
  const layout = useDashboardLayout()
  const widgets = useWidgetRegistry()
  const { fitnessData, activitiesData, wellnessData } = useMemo(generateMockData, [])
  const [loading, setLoading] = useState(false)
  
  return (
    <div className="demo-app" style={{ height: '100vh', background: 'var(--color-bg-canvas)' }}>
      {/* Demo Controls */}
      <div className="demo-controls" style={{ padding: 'var(--space-3)', borderBottom: '1px solid var(--color-border-subtle)', background: 'var(--color-bg-surface)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', flexWrap: 'wrap', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
            <strong>Dashboard v2 Demo</strong>
            <span style={{ color: 'var(--color-text-tertiary)', fontSize: 'var(--font-size-sm)' }}>
              Breakpoint:
            </span>
            {['mobile', 'tablet', 'desktop', 'wide'].map(bp => (
              <button
                key={bp}
                className={`btn ${breakpoint === bp ? 'btn-primary' : 'btn-secondary'} btn-sm`}
                onClick={() => setBreakpoint(bp)}
                style={{ textTransform: 'capitalize' }}
              >
                {bp}
              </button>
            ))}
          </div>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
              <input 
                type="checkbox" 
                checked={layout.sidebarOpen} 
                onChange={() => layout.toggleSidebar()} 
              />
              Sidebar
            </label>
            <span style={{ color: 'var(--color-text-tertiary)', fontSize: 'var(--font-size-sm)' }}>
              Widget'lar: {widgets.enabled.length}/{widgets.all.length}
            </span>
          </div>
        </div>
        
        <div style={{ marginTop: 'var(--space-3)', paddingTop: 'var(--space-3)', borderTop: '1px solid var(--color-border-subtle)' }}>
          <strong style={{ marginRight: 'var(--space-3)' }}>Test Widget'lar:</strong>
          <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap', marginTop: 'var(--space-2)' }}>
            <button className="btn btn-secondary btn-sm" onClick={() => setBreakpoint('mobile')}>📱 Mobile</button>
            <button className="btn btn-secondary btn-sm" onClick={() => setBreakpoint('tablet')}>📱 Tablet</button>
            <button className="btn btn-secondary btn-sm" onClick={() => setBreakpoint('desktop')}>💻 Desktop</button>
            <button className="btn btn-secondary btn-sm" onClick={() => setBreakpoint('wide')}>🖥 Wide</button>
          </div>
        </div>
      </div>

      {/* Dashboard Shell */}
      <DashboardShell
        user={{ name: 'Demo Sporcu', provider: 'Intervals.icu' }}
        onSync={() => { setLoading(true); setTimeout(() => setLoading(false), 1000) }}
        onSettings={() => alert('Ayarlar açılacak')}
        onRefresh={() => { setLoading(true); setTimeout(() => setLoading(false), 1000) }}
        loading={loading}
        fetchedAt={new Date().toISOString()}
        activeProvider="intervals"
        connectedProviders={['intervals', 'strava']}
        onSwitchProvider={console.log}
        lastSync={new Date().toISOString()}
        isSyncing={loading}
        rateLimited={false}
        rateLimitReset={null}
        showProviderManager={false}
        setShowProviderManager={() => {}}
      >
        {/* Overview View - Uses all widgets */}
        <OverviewView
          fitnessData={fitnessData}
          activitiesData={activitiesData}
          wellnessData={wellnessData}
          athleteProfile={{ name: 'Demo Sporcu' }}
          upcomingRaces={[
            { id: 'r1', name: 'İstanbul Marathonu', date: '2025-11-02', distance: '42.2 km', type: 'road', elevation: 150 },
            { id: 'r2', name: 'Belgrad Ormanı 21k', date: '2025-10-19', distance: '21.1 km', type: 'road', elevation: 80 },
            { id: 'r3', name: 'Uludağ Trail 30k', date: '2025-09-28', distance: '30 km', type: 'trail', elevation: 1200 },
          ]}
          loading={loading}
        />
      </DashboardShell>

      {/* Individual Widget Showcase */}
      <div className="widget-showcase" style={{ padding: 'var(--space-4)' }}>
        <h2 style={{ margin: '0 0 var(--space-4)', fontSize: 'var(--font-size-xl)' }}>Widget Showcase (Responsive Grid)</h2>
        <AutoResponsiveGrid breakpoint={breakpoint}>
          <MetricWidget 
            span={1} 
            label="Fitness (CTL)" 
            value={68} 
            unit="" 
            trend={{ direction: 'up', percent: 3, period: 'hafta' }} 
            sparklineData={[55, 58, 60, 62, 65, 63, 66, 68, 67, 68]} 
            status="good" 
          />
          <MetricWidget 
            span={1} 
            label="ATL" 
            value={72} 
            unit="" 
            trend={{ direction: 'down', percent: 2, period: 'hafta' }} 
            sparklineData={[75, 73, 74, 72, 71, 70, 72, 71, 73, 72]} 
            status="neutral" 
          />
          <MetricWidget 
            span={1} 
            label="Form (TSB)" 
            value={-4} 
            unit="" 
            trend={{ direction: 'up', percent: 8, period: 'gün' }} 
            sparklineData={[-12, -10, -8, -6, -5, -4, -3, -4, -5, -4]} 
            status="warning" 
          />
          <MetricWidget 
            span={1} 
            label="VO₂max" 
            value={58.2} 
            unit="ml/kg/dk" 
            sparklineData={[56, 56.5, 57, 57.2, 57.5, 57.8, 58, 58.2]} 
            status="neutral" 
          />
          
          <ReadinessBadge 
            span={2} 
            minWidth={300}
            readiness={{
              status: 'good',
              score: 78,
              factors: { loadBalance: 85, hrv: 72, sleep: 88, rhr: 65 }
            }} 
            athleteName="Demo Sporcu"
          />
          
          <FitnessTrendMini 
            span={2} 
            minWidth={400}
            fitnessData={[
              ...Array(30).fill(0).map((_, i) => ({ ctl: 55 + i * 0.3, atl: 45 + i * 0.2, tsb: 10 - i * 0.1, date: new Date(Date.now() - (29-i)*86400000).toISOString().split('T')[0] })),
              ...Array(14).fill(0).map((_, i) => ({ ctl: 60 + i * 0.2, atl: 50 + i * 0.15, tsb: 10 - i * 0.05, projected: true }))
            ]}
            loadModel={{ rampRate: 2.5, latest: { ctl: 68, atl: 72, tsb: -4 } }}
            loadProjections={{ projections: Array(14).fill(0).map((_, i) => ({ ctl: 68 + i * 0.2, atl: 72 + i * 0.15, tsb: -4 + i * 0.05 })) }}
          />
          
          <WeeklyLoadBar 
            span={2} 
            minWidth={400}
            activities={[
              ...Array(50).fill(0).map((_, i) => ({ 
                id: `i${i}`,
                start_date_local: new Date(Date.now() - i * 86400000 * 1.5).toISOString(),
                type: 'Run',
                distance: 5000 + Math.random() * 15000,
                moving_time: 1800 + Math.random() * 3600,
                icu_training_load: 30 + Math.random() * 100,
              }))
            ]}
            weeks={8}
          />
          
          <ZoneDistributionDonut 
            span={2} 
            minWidth={300}
            activities={[
              ...Array(30).fill(0).map((_, i) => ({ 
                type: 'Run',
                average_heartrate: 140 + Math.random() * 30,
                max_heartrate: 180,
                moving_time: 2400 + Math.random() * 1800,
                hr_zones: [400, 800, 600, 200, 50],
              }))
            ]}
          />
          
          <UpcomingRaces 
            span={2} 
            minWidth={300}
            races={[
              { id: 'r1', name: 'İstanbul Marathonu', date: '2025-11-02', distance: '42.2 km', type: 'road', elevation: 150 },
              { id: 'r2', name: 'Belgrad Ormanı 21k', date: '2025-10-19', distance: '21.1 km', type: 'road', elevation: 80 },
            ]}
          />
          
          <RecentActivityFeed 
            span={2} 
            minWidth={350}
            activities={[
              ...Array(5).fill(0).map((_, i) => ({ 
                id: `i${i}`,
                start_date_local: new Date(Date.now() - i * 86400000 * 1.5).toISOString(),
                name: ['Sabah Koşusu', 'Tempo Koşu', 'Uzun Koşu', 'Interval', 'Recovery'][i],
                type: 'Run',
                distance: 5000 + Math.random() * 15000,
                moving_time: 1800 + Math.random() * 3600,
                average_heartrate: 130 + Math.random() * 40,
                icu_training_load: 30 + Math.random() * 100,
              }))
            ]}
            max={5}
          />
          
          <AIInsightCard 
            span={4} 
            minWidth={500}
            loadModel={{ rampRate: 2.5, latest: { ctl: 68, atl: 72, tsb: -4 } }}
            loadProjections={{ projections: Array(14).fill(0).map((_, i) => ({ ctl: 68 + i * 0.2, atl: 72 + i * 0.15, tsb: -4 + i * 0.05 })) }}
            readiness={{ status: 'good', score: 78, factors: { loadBalance: 85, hrv: 72, sleep: 88, rhr: 65 } }}
            wellness={[{ resting_hr: 50, hrv: 55, sleep_score: 85 }]}
            activities={Array(10).fill(0)}
            raceCalendar={[{ name: 'Marathon', date: '2025-11-02' }]}
          />
          
          <EmptyStateWidget 
            span={2} 
            minWidth={300}
            type="no_activities"
            onAction={(action) => console.log('Action:', action)}
          />
        </AutoResponsiveGrid>
      </div>
    </div>
  )
}

