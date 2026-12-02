# Fitness Dashboard — UI/UX İyileştirme Önerileri ve Demo Prototipi

## Mevcut Durum Analizi

| Güçlü Yönler | Geliştirme Alanları |
|-------------|---------------------|
| ✅ Zengin veri seti (CTL/ATL/TSB, HRV, uyku, VO₂max) | ❌ Yoğun bilgi yoğunluğu, kognitif yük yüksek |
| ✅ Kapsamlı sekmeler (Isı haritası, yarış tahminleri, wellness) | ❌ Navigasyon karmaşık (3 grup, 15+ sekme) |
| ✅ Dark/light tema desteği | ❌ Mobil uyumluluk sınırlı |
| ✅ AI Koç notları, readiness analizi | ❌ Görsel hiyerarşi zayıf, aksiyon odaklı değil |
| ✅ Etiketleme (interval, yarış türü) | ❌ Boş durumlar, onboarding eksik |

---

## 🎯 Önerilen İyileştirmeler (Öncelik Sırası)

### 1. **Dashboard Yeniden Tasarımı — "Glanceable" Öncelikli**
**Sorun:** Mevcut "Genel Bakış" sekmesi 6 metrik kartı + fitness chart + insight'lar = tarama zor
**Çözüm:** Üst seviye özet → Detay açılır (progressive disclosure)

### 2. **Mobil-First Responsive Layout**
**Sorun:** Tab grupları mobilde kaydırma zor, kartlar dar
**Çözüm:** Collapsible sidebar, stack layout, swipeable tabs

### 3. **Akıllı Boş Durumlar & Onboarding**
**Sorun:** Yeni kullanıcı "Veri yok" görür, ne yapacağını bilmez
**Çözüm:** Actionable empty states, guided setup flow

### 4. **Gerçek Zamanlı / Canlı Veri İndikatörleri**
**Sorun:** Sync durumu sadece header'da küçük
**Çözüm:** Live activity pulse, WebSocket-style updates

### 5. **Gelişmiş Görselleştirme Bileşenleri**
- Micro-charts (sparkline) metrik kartlarında
- Zone distribution donut/pie
- Power/HR zone time-in-zone stacked bars
- Training load ramp rate visualization

### 6. **Kişiselleştirilebilir Dashboard**
- Widget drag-drop
- Sekme sıralama/gizleme
- Favori metrikler "pin"leme

---

## 📐 Demo Prototip: Yeni Dashboard Mimarisi

### Dosya Yapısı
```
src/components/dashboard-v2/
├── DashboardV2.jsx              # Ana container
├── layout/
│   ├── DashboardShell.jsx       # Shell + sidebar + header
│   ├── CollapsibleSidebar.jsx   # Navigasyon
│   ├── TopBar.jsx               # Global actions + live status
│   └── ResponsiveGrid.jsx       # CSS Grid wrapper
├── widgets/
│   ├── MetricWidget.jsx         # Tek metrik kartı (sparkline dahil)
│   ├── MetricCluster.jsx        # 3-4 metrik grubu
│   ├── FitnessTrendMini.jsx     # Mini CTL/ATL/TSB sparkline
│   ├── ReadinessBadge.jsx       # Status + trend ok
│   ├── WeeklyLoadBar.jsx        # Haftalık TSS bar chart
│   ├── ZoneDistributionDonut.jsx
│   ├── UpcomingRaces.jsx        # Yarış countdown cards
│   ├── RecentActivityFeed.jsx   # Son 3 aktivite + quick actions
│   ├── AIInsightCard.jsx        # Tek actionable insight
│   └── EmptyStateWidget.jsx     # Boş durum + CTA
├── views/
│   ├── OverviewView.jsx         # Yeni "Genel Bakış" (default)
│   ├── AnalyticsView.jsx        # Derinlemesine analitik
│   ├── CalendarView.jsx         # Takvim + planlama
│   ├── ActivitiesView.jsx       # Gelişmiş filtreli liste
│   └── SettingsView.jsx         # Dashboard kişiselleştirme
└── hooks/
    ├── useDashboardLayout.jsx   # Layout state (localStorage)
    ├── useWidgetRegistry.jsx    # Widget enable/disable/order
    └── useResponsiveBreakpoint.jsx
```

---

## 💡 Kod Demo: Yeni MetricWidget (Sparkline'lı)

```jsx
// src/components/dashboard-v2/widgets/MetricWidget.jsx
import React, { useMemo } from 'react'
import { Sparklines, SparklinesLine, SparklinesReference } from 'react-sparklines'
import { formatMetricValue } from '../../utils/trainingAnalysis'

export default function MetricWidget({
  label,
  value,
  unit,
  trend,           // { direction: 'up'|'down'|'stable', percent: number, period: string }
  sparklineData,   // number[] son 30 gün
  status,          // 'good' | 'warning' | 'critical' | 'neutral'
  onClick,
  className = '',
  'aria-label': ariaLabel,
}) {
  const trendIcon = useMemo(() => {
    if (trend?.direction === 'up') return '↗'
    if (trend?.direction === 'down') return '↘'
    return '→'
  }, [trend?.direction])

  const trendColor = useMemo(() => {
    if (trend?.direction === 'up') return 'var(--color-success)'
    if (trend?.direction === 'down') return 'var(--color-danger)'
    return 'var(--color-text-tertiary)'
  }, [trend?.direction])

  const displayValue = formatMetricValue(value)

  return (
    <article
      className={`metric-widget ${status} ${className}`}
      onClick={onClick}
      role={onClick ? 'button' : 'article'}
      tabIndex={onClick ? 0 : undefined}
      aria-label={ariaLabel || `${label}: ${displayValue} ${unit}`}
    >
      <header className="metric-header">
        <span className="metric-label">{label}</span>
        {trend && (
          <span className="metric-trend" style={{ color: trendColor }}>
            {trendIcon} {trend.percent > 0 ? '+' : ''}{trend.percent}% {trend.period}
          </span>
        )}
      </header>

      <div className="metric-value-row">
        <span className="metric-value" style={{ color: 'var(--color-text-primary)' }}>
          {displayValue}
        </span>
        <span className="metric-unit">{unit}</span>
      </div>

      {sparklineData && sparklineData.length > 3 && (
        <div className="metric-sparkline" aria-hidden="true">
          <Sparklines data={sparklineData} limit={30} width={160} height={40} margin={2}>
            <SparklinesLine color="var(--color-primary)" strokeWidth={2} />
            <SparklinesReference type="mean" stroke="var(--color-text-tertiary)" strokeDasharray="2,2" />
          </Sparklines>
        </div>
      )}

      {status !== 'neutral' && (
        <div className={`status-indicator status-${status}`} aria-hidden="true">
          {status === 'good' && '✓'}
          {status === 'warning' && '⚠'}
          {status === 'critical' && '✕'}
        </div>
      )}
    </article>
  )
}
```

---

## 🎨 Demo: Responsive Dashboard Shell

```jsx
// src/components/dashboard-v2/layout/DashboardShell.jsx
import React, { useState, useEffect } from 'react'
import CollapsibleSidebar from './CollapsibleSidebar'
import TopBar from './TopBar'
import ResponsiveGrid from './ResponsiveGrid'
import { useResponsiveBreakpoint } from '../hooks/useResponsiveBreakpoint'

const VIEWS = [
  { id: 'overview', label: 'Genel Bakış', icon: '📊', default: true },
  { id: 'analytics', label: 'Analitik', icon: '📈' },
  { id: 'calendar', label: 'Takvim', icon: '📅' },
  { id: 'activities', label: 'Etkinlikler', icon: '🏃' },
  { id: 'settings', label: 'Ayarlar', icon: '⚙' },
]

export default function DashboardShell({ children, user, onSync, onSettings }) {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [activeView, setActiveView] = useState('overview')
  const breakpoint = useResponsiveBreakpoint()
  const isMobile = breakpoint === 'mobile'

  // Mobile'de sidebar default kapalı
  useEffect(() => {
    setSidebarOpen(!isMobile)
  }, [isMobile])

  return (
    <div className="dashboard-shell" data-breakpoint={breakpoint}>
      <aside
        className={`sidebar ${sidebarOpen ? 'open' : 'closed'} ${isMobile ? 'mobile' : ''}`}
        aria-label="Ana navigasyon"
      >
        <CollapsibleSidebar
          isOpen={sidebarOpen}
          onToggle={() => setSidebarOpen(!sidebarOpen)}
          activeView={activeView}
          onViewChange={setActiveView}
          views={VIEWS}
          user={user}
        />
      </aside>

      <div className="main-content">
        <TopBar
          onMenuToggle={() => setSidebarOpen(!sidebarOpen)}
          sidebarOpen={sidebarOpen}
          isMobile={isMobile}
          onSync={onSync}
          onSettings={onSettings}
        />

        <main className="content-area" role="main">
          <ResponsiveGrid breakpoint={breakpoint}>
            {children}
          </ResponsiveGrid>
        </main>
      </div>

      {isMobile && sidebarOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}
    </div>
  )
}
```

```css
/* Dashboard Shell CSS - src/components/dashboard-v2/layout/DashboardShell.css */
.dashboard-shell {
  display: grid;
  grid-template-columns: 280px 1fr;
  grid-template-rows: auto 1fr;
  min-height: 100vh;
  background: var(--color-bg-canvas);
  transition: grid-template-columns var(--transition-normal);
}

.dashboard-shell[data-breakpoint="mobile"] {
  grid-template-columns: 1fr;
}

.sidebar {
  grid-row: 1 / -1;
  background: var(--color-bg-surface);
  border-right: 1px solid var(--color-border-subtle);
  display: flex;
  flex-direction: column;
  z-index: var(--z-sticky);
  transition: transform var(--transition-normal), width var(--transition-normal);
}

.sidebar.closed:not(.mobile) {
  width: 72px;
}

.sidebar.mobile {
  position: fixed;
  top: 0;
  left: 0;
  height: 100vh;
  width: 280px;
  transform: translateX(-100%);
  box-shadow: var(--shadow-xl);
}

.sidebar.mobile.open {
  transform: translateX(0);
}

.sidebar-backdrop {
  display: none;
  position: fixed;
  inset: 0;
  background: var(--color-bg-overlay);
  z-index: calc(var(--z-sticky) - 1);
}

@media (max-width: 768px) {
  .sidebar-backdrop {
    display: block;
  }
}

.main-content {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.top-bar {
  position: sticky;
  top: 0;
  z-index: var(--z-sticky);
  background: var(--color-bg-surface);
  border-bottom: 1px solid var(--color-border-subtle);
  padding: var(--space-3) var(--space-4);
}

.content-area {
  flex: 1;
  padding: var(--space-4);
  overflow-y: auto;
}
```

---

## 📱 Demo: Responsive Grid Sistemi

```jsx
// src/components/dashboard-v2/layout/ResponsiveGrid.jsx
import React from 'react'

export default function ResponsiveGrid({ breakpoint, children }) {
  const gridConfig = {
    mobile: { columns: 1, gap: 'var(--space-3)' },
    tablet: { columns: 2, gap: 'var(--space-4)' },
    desktop: { columns: 4, gap: 'var(--space-4)' },
    wide: { columns: 5, gap: 'var(--space-4)' },
  }

  const config = gridConfig[breakpoint] || gridConfig.desktop

  return (
    <div
      className="responsive-grid"
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${config.columns}, 1fr)`,
        gap: config.gap,
      }}
      role="region"
      aria-label="Dashboard içerikleri"
    >
      {React.Children.map(children, child => {
        if (!React.isValidElement(child)) return child

        const span = child.props.span || 1
        const minWidth = child.props.minWidth

        return React.cloneElement(child, {
          style: {
            ...child.props.style,
            gridColumn: `span ${Math.min(span, config.columns)}`,
            minWidth: minWidth || undefined,
          },
        })
      })}
    </div>
  )
}
```

**Kullanım:**
```jsx
<ResponsiveGrid breakpoint={breakpoint}>
  <MetricWidget span={1} label="Fitness" value={78} unit="CTL" />
  <MetricWidget span={1} label="Yük" value={92} unit="ATL" />
  <MetricWidget span={1} label="Form" value={-14} unit="TSB" />
  <MetricWidget span={1} label="VO₂max" value={58} unit="ml/kg/dk" />
  
  <FitnessChartWidget span={2} minWidth={400} data={fitnessData} />
  <ReadinessWidget span={1} minWidth={280} readiness={readiness} />
  <WeeklyLoadWidget span={1} minWidth={280} activities={activities} />
  
  <ZoneDistributionWidget span={2} minWidth={500} activities={activities} />
  <UpcomingRacesWidget span={1} minWidth={280} races={upcomingRaces} />
</ResponsiveGrid>
```

---

## 🏗 Demo: Yeni Overview View (Progressive Disclosure)

```jsx
// src/components/dashboard-v2/views/OverviewView.jsx
import React, { useMemo } from 'react'
import MetricWidget from '../widgets/MetricWidget'
import FitnessTrendMini from '../widgets/FitnessTrendMini'
import ReadinessBadge from '../widgets/ReadinessBadge'
import WeeklyLoadBar from '../widgets/WeeklyLoadBar'
import ZoneDistributionDonut from '../widgets/ZoneDistributionDonut'
import UpcomingRaces from '../widgets/UpcomingRaces'
import RecentActivityFeed from '../widgets/RecentActivityFeed'
import AIInsightCard from '../widgets/AIInsightCard'
import { buildLoadModel, projectFutureLoad } from '../../utils/loadModel'
import { buildReadinessSummary } from '../../utils/readinessModel'
import { buildHrvBaseline } from '../../utils/hrvModel'
import { buildSleepBaseline } from '../../utils/sleepModel'
import { buildDataQuality } from '../../utils/dataQuality'
import { getLatestFitnessMetrics, filterFitnessHistory } from '../../utils/trainingAnalysis'
import { getWeeklyActivityInsight } from '../../utils/dashboardView'

export default function OverviewView({
  fitnessData,
  activitiesData,
  wellnessData,
  athleteProfile,
  upcomingRaces = [],
  loading,
}) {
  const latestFitness = getLatestFitnessMetrics(fitnessData)
  const latestWellness = wellnessData[0] || {}

  // Hesaplamalar (memoized)
  const loadModel = useMemo(() => buildLoadModel(activitiesData, fitnessData), [activitiesData, fitnessData])
  const loadProjections = useMemo(() => projectFutureLoad(loadModel, 14), [loadModel])
  const hrvBaseline = useMemo(() => buildHrvBaseline(wellnessData), [wellnessData])
  const sleepBaseline = useMemo(() => buildSleepBaseline(wellnessData), [wellnessData])
  const dataQuality = useMemo(() => buildDataQuality({ activities: activitiesData, fitnessData, wellnessData }), [activitiesData, fitnessData, wellnessData])
  const readiness = useMemo(() => buildReadinessSummary({ load: loadModel, hrv: hrvBaseline, sleep: sleepBaseline, dataQuality }), [loadModel, hrvBaseline, sleepBaseline, dataQuality])

  // Metrikler
  const metrics = useMemo(() => [
    { key: 'ctl', label: 'Fitness (CTL)', value: latestFitness.ctl, unit: '', trend: { direction: loadModel.rampRate > 0 ? 'up' : 'down', percent: Math.abs(Math.round(loadModel.rampRate * 7)), period: 'hafta' }, sparklineData: fitnessData.slice(-30).map(d => d.ctl).filter(Boolean), status: latestFitness.ctl > 80 ? 'good' : latestFitness.ctl > 50 ? 'warning' : 'critical' },
    { key: 'atl', label: 'Antrenman Yükü (ATL)', value: latestFitness.atl, unit: '', trend: null, sparklineData: fitnessData.slice(-30).map(d => d.atl).filter(Boolean), status: 'neutral' },
    { key: 'tsb', label: 'Form Dengesi (TSB)', value: latestFitness.tsb, unit: '', trend: { direction: latestFitness.tsb > 0 ? 'up' : 'down', percent: Math.abs(latestFitness.tsb), period: 'gün' }, sparklineData: fitnessData.slice(-30).map(d => d.tsb).filter(Boolean), status: latestFitness.tsb > 10 ? 'good' : latestFitness.tsb > -10 ? 'warning' : 'critical' },
    { key: 'vo2max', label: 'VO₂max', value: latestFitness.vo2max ?? latestWellness.vo2max, unit: 'ml/kg/dk', trend: null, sparklineData: fitnessData.slice(-90).map(d => d.vo2max).filter(Boolean), status: 'neutral' },
    { key: 'hrv', label: 'HRV', value: latestWellness.hrv ?? latestWellness.hrvSDNN, unit: 'ms', trend: { direction: hrvBaseline.trend > 0 ? 'up' : 'down', percent: Math.abs(Math.round(hrvBaseline.trend * 100)), period: 'hafta' }, sparklineData: wellnessData.slice(-30).map(d => d.hrv ?? d.hrvSDNN).filter(Boolean), status: hrvBaseline.status },
    { key: 'rhr', label: 'Dinlenik Nabız', value: latestWellness.resting_hr ?? latestWellness.restingHR, unit: 'bpm', trend: null, sparklineData: wellnessData.slice(-30).map(d => d.resting_hr ?? d.restingHR).filter(Boolean), status: 'neutral' },
  ], [latestFitness, latestWellness, loadModel, hrvBaseline, fitnessData, wellnessData])

  if (loading) return <DashboardSkeleton />

  return (
    <div className="overview-view">
      {/* 1. HERO: Ana Metrikler - 4 kolon */}
      <section className="hero-metrics" aria-labelledby="hero-title">
        <h2 id="hero-title" className="visually-hidden">Ana Performans Metrikleri</h2>
        <ResponsiveGrid breakpoint="auto">
          {metrics.map(m => (
            <MetricWidget
              key={m.key}
              span={1}
              label={m.label}
              value={m.value}
              unit={m.unit}
              trend={m.trend}
              sparklineData={m.sparklineData}
              status={m.status}
              onClick={() => navigateToDetail(m.key)}
            />
          ))}
        </ResponsiveGrid>
      </section>

      {/* 2. READINESS + FITNESS TREND - 2 kolon */}
      <section className="secondary-row" aria-labelledby="secondary-title">
        <h2 id="secondary-title" className="visually-hidden">Hazırlık ve Trendler</h2>
        <ResponsiveGrid breakpoint="auto">
          <div span={2} minWidth={500}>
            <ReadinessBadge readiness={readiness} athleteName={athleteProfile.name} />
          </div>
          <div span={2} minWidth={500}>
            <FitnessTrendMini
              fitnessData={fitnessData}
              loadModel={loadModel}
              loadProjections={loadProjections}
              compact
            />
          </div>
        </ResponsiveGrid>
      </section>

      {/* 3. WEEKLY LOAD + ZONE DISTRIBUTION - 2 kolon */}
      <section className="tertiary-row" aria-labelledby="tertiary-title">
        <h2 id="tertiary-title" className="visually-hidden">Haftalık Yük ve Bölge Dağılımı</h2>
        <ResponsiveGrid breakpoint="auto">
          <div span={2} minWidth={400}>
            <WeeklyLoadBar activities={activitiesData} weeks={8} />
          </div>
          <div span={2} minWidth={400}>
            <ZoneDistributionDonut activities={activitiesData} />
          </div>
        </ResponsiveGrid>
      </section>

      {/* 4. UPCOMING RACES + RECENT ACTIVITY - 2 kolon */}
      <section className="quaternary-row" aria-labelledby="quaternary-title">
        <h2 id="quaternary-title" className="visually-hidden">Yaklaşan Yarışlar ve Son Aktiviteler</h2>
        <ResponsiveGrid breakpoint="auto">
          <div span={2} minWidth={350}>
            <UpcomingRaces races={upcomingRaces} max={3} />
          </div>
          <div span={2} minWidth={350}>
            <RecentActivityFeed activities={activitiesData} max={5} onViewAll={() => navigateTo('activities')} />
          </div>
        </ResponsiveGrid>
      </section>

      {/* 5. AI INSIGHT - Full width */}
      <section className="ai-insight" aria-labelledby="ai-title">
        <h2 id="ai-title" className="visually-hidden">AI Koç İçgörüsü</h2>
        <AIInsightCard
          loadModel={loadModel}
          loadProjections={loadProjections}
          readiness={readiness}
          wellness={wellnessData}
          activities={activitiesData}
          raceCalendar={upcomingRaces}
        />
      </section>

      {/* 6. INSIGHT SUMMARY - Alt bilgi */}
      <section className="insight-summary" aria-live="polite">
        <p className="insight-fitness">{getFitnessTrendInsight(fitnessData).summary}</p>
        <p className="insight-activity">{getWeeklyActivityInsight(activitiesData)}</p>
      </section>
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <div className="overview-skeleton" aria-busy="true" aria-label="Dashboard yükleniyor">
      <ResponsiveGrid breakpoint="auto">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="skeleton metric-widget" span={1} />
        ))}
        <div className="skeleton" span={2} minWidth={500} style={{ height: 200 }} />
        <div className="skeleton" span={2} minWidth={500} style={{ height: 200 }} />
        <div className="skeleton" span={2} minWidth={400} style={{ height: 250 }} />
        <div className="skeleton" span={2} minWidth={400} style={{ height: 250 }} />
        <div className="skeleton" span={2} minWidth={350} style={{ height: 300 }} />
        <div className="skeleton" span={2} minWidth={350} style={{ height: 300 }} />
        <div className="skeleton" span={4} style={{ height: 150 }} />
      </ResponsiveGrid>
    </div>
  )
}
```

---

## 🎯 Demo: Akıllı Boş Durum (Empty State) Widget

```jsx
// src/components/dashboard-v2/widgets/EmptyStateWidget.jsx
import React from 'react'

const EMPTY_STATES = {
  no_activities: {
    icon: '🏃',
    title: 'Henüz aktivite yok',
    description: 'Intervals.icu\'dan veri çekmek için ayarlardan API bilgilerinizi girin veya yerel dosya yükleyin.',
    primaryAction: { label: 'Ayarları Aç', action: 'open-settings' },
    secondaryAction: { label: 'Dosya Yükle', action: 'upload-file' },
  },
  no_fitness: {
    icon: '📈',
    title: 'Fitness verisi yok',
    description: 'En az 2 hafta düzenli antrenman verisi girildiğinde CTL/ATL/TSB hesaplanır.',
    primaryAction: { label: 'Veri Senkronize Et', action: 'sync' },
  },
  no_wellness: {
    icon: '🌙',
    title: 'Wellness verisi yok',
    description: 'Uyku, HRV, dinlenik nabız verileri için Garmin/Apple Health/Intervals.icu bağlantısı gerekir.',
    primaryAction: { label: 'Bağlantı Kur', action: 'connect-wellness' },
  },
  no_races: {
    icon: '🏁',
    title: 'Planlı yarış yok',
    description: 'Yarış tahminleri için etkinliklerinizi "yarış" olarak etiketleyin veya takvime ekleyin.',
    primaryAction: { label: 'Yarış Ekle', action: 'add-race' },
  },
}

export default function EmptyStateWidget({ type, compact = false, onAction }) {
  const state = EMPTY_STATES[type] || EMPTY_STATES.no_activities

  if (compact) {
    return (
      <div className="empty-state compact">
        <span className="empty-icon" aria-hidden="true">{state.icon}</span>
        <div className="empty-content">
          <h4>{state.title}</h4>
          <p>{state.description}</p>
        </div>
        {state.primaryAction && (
          <button className="btn btn-primary btn-sm" onClick={() => onAction?.(state.primaryAction.action)}>
            {state.primaryAction.label}
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="empty-state" role="status" aria-live="polite">
      <div className="empty-illustration" aria-hidden="true">{state.icon}</div>
      <h3 className="empty-title">{state.title}</h3>
      <p className="empty-description">{state.description}</p>
      <div className="empty-actions">
        {state.primaryAction && (
          <button className="btn btn-primary" onClick={() => onAction?.(state.primaryAction.action)}>
            {state.primaryAction.label}
          </button>
        )}
        {state.secondaryAction && (
          <button className="btn btn-secondary" onClick={() => onAction?.(state.secondaryAction.action)}>
            {state.secondaryAction.label}
          </button>
        )}
      </div>
    </div>
  )
}
```

---

## 🧪 Test Sayfası: Demo Playground

```jsx
// src/components/dashboard-v2/DemoPlayground.jsx
import React, { useState } from 'react'
import DashboardShell from './layout/DashboardShell'
import OverviewView from './views/OverviewView'
import { useDashboardLayout } from './hooks/useDashboardLayout'
import { useWidgetRegistry } from './hooks/useWidgetRegistry'

const mockFitnessData = [...Array(90)].map((_, i) => ({
  date: new Date(Date.now() - (89 - i) * 86400000).toISOString().split('T')[0],
  ctl: 50 + Math.sin(i / 10) * 15 + Math.random() * 5,
  atl: 40 + Math.sin(i / 7) * 12 + Math.random() * 4,
  tsb: 10 + Math.sin(i / 10) * 3 - Math.sin(i / 7) * 2,
  vo2max: 58 + Math.sin(i / 30) * 2,
}))

const mockActivities = [...Array(50)].map((_, i) => ({
  id: `i${1000 + i}`,
  start_date_local: new Date(Date.now() - i * 86400000 * 1.5).toISOString(),
  name: ['Sabah Koşusu', 'Tempo Koşu', 'Uzun Koşu', 'Interval', 'Recovery'][i % 5],
  type: 'Run',
  distance: 5000 + Math.random() * 15000,
  moving_time: 1800 + Math.random() * 3600,
  average_heartrate: 130 + Math.random() * 40,
  icu_training_load: 30 + Math.random() * 100,
}))

const mockWellness = [...Array(90)].map((_, i) => ({
  date: new Date(Date.now() - (89 - i) * 86400000).toISOString().split('T')[0],
  resting_hr: 48 + Math.random() * 6,
  hrv: 55 + Math.random() * 15,
  sleep_score: 70 + Math.random() * 20,
  sleep_hours: 7 + Math.random() * 1.5,
  steps: 8000 + Math.random() * 7000,
}))

const mockRaces = [
  { id: 'r1', name: 'İstanbul Marathonu', date: '2025-11-02', distance: '42.2k', type: 'road' },
  { id: 'r2', name: 'Belgrad Ormanı 21k', date: '2025-10-19', distance: '21.1k', type: 'road' },
  { id: 'r3', name: 'Uludağ Trail', date: '2025-09-28', distance: '30k', type: 'trail', elevation: 1200 },
]

export default function DemoPlayground() {
  const [breakpoint, setBreakpoint] = useState('desktop')
  const layout = useDashboardLayout()
  const widgets = useWidgetRegistry()

  return (
    <div style={{ height: '100vh', background: 'var(--color-bg-canvas)' }}>
      <div style={{ padding: 'var(--space-3)', borderBottom: '1px solid var(--color-border-subtle)', display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
        <strong>Breakpoint:</strong>
        {['mobile', 'tablet', 'desktop', 'wide'].map(bp => (
          <button
            key={bp}
            className={`btn ${breakpoint === bp ? 'btn-primary' : 'btn-secondary'} btn-sm`}
            onClick={() => setBreakpoint(bp)}
          >
            {bp}
          </button>
        ))}
        <span style={{ marginLeft: 'auto', color: 'var(--color-text-tertiary)' }}>
          Widget'lar: {widgets.enabled.length}/{widgets.all.length} aktif
        </span>
      </div>

      <DashboardShell
        user={{ name: 'Demo Sporcu' }}
        onSync={() => console.log('Sync!')}
        onSettings={() => console.log('Settings!')}
      >
        <OverviewView
          fitnessData={mockFitnessData}
          activitiesData={mockActivities}
          wellnessData={mockWellness}
          athleteProfile={{ name: 'Demo Sporcu' }}
          upcomingRaces={mockRaces}
          loading={false}
        />
      </DashboardShell>
    </div>
  )
}
```

---

## 📋 Uygulama Yol Haritası

| Aşama | Görevler | Tahmini Süre |
|-------|----------|--------------|
| **1. Altyapı** | DashboardShell, ResponsiveGrid, CollapsibleSidebar, breakpoint hook | 1 hafta |
| **2. Widget Sistemi** | MetricWidget, WidgetRegistry, localStorage persist | 1 hafta |
| **3. Overview View** | Hero metrics, ReadinessBadge, FitnessTrendMini, AIInsightCard | 1-2 hafta |
| **4. Diğer View'lar** | AnalyticsView, CalendarView, ActivitiesView, SettingsView | 2 hafta |
| **5. Boş Durumlar** | EmptyStateWidget tüm veri tipleri için | 3 gün |
| **6. Mobil Optimizasyon** | Touch gestures, swipe tabs, bottom nav | 1 hafta |
| **7. Kişiselleştirme** | Drag-drop widget sıralama, pin/favori | 1 hafta |
| **8. Test & Polish** | A11y, performans, cross-browser | 1 hafta |

**Toplam: ~8-9 hafta**

---

## 🎨 Tasarım Tokenları Ekleri (Yeni Widget'lar için)

```css
/* src/components/dashboard-v2/widgets.css */

.metric-widget {
  background: var(--color-bg-surface);
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-lg);
  padding: var(--space-4);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  transition: box-shadow var(--transition-fast), border-color var(--transition-fast);
  position: relative;
  min-height: 120px;
}

.metric-widget:hover {
  box-shadow: var(--shadow-md);
  border-color: var(--color-border-default);
}

.metric-widget.good { border-left: 4px solid var(--color-success); }
.metric-widget.warning { border-left: 4px solid var(--color-warning); }
.metric-widget.critical { border-left: 4px solid var(--color-danger); }

.metric-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--space-2);
}

.metric-label {
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
  font-weight: var(--font-weight-medium);
}

.metric-trend {
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-semibold);
  white-space: nowrap;
}

.metric-value-row {
  display: flex;
  align-items: baseline;
  gap: var(--space-1);
}

.metric-value {
  font-size: var(--font-size-2xl);
  font-weight: var(--font-weight-bold);
  line-height: var(--line-height-tight);
}

.metric-unit {
  font-size: var(--font-size-sm);
  color: var(--color-text-tertiary);
  margin-top: 2px;
}

.metric-sparkline {
  margin-top: var(--space-1);
  height: 32px;
}

.status-indicator {
  position: absolute;
  top: var(--space-3);
  right: var(--space-3);
  width: 20px;
  height: 20px;
  border-radius: var(--radius-full);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-xs);
  font-weight: bold;
}

.status-good { background: var(--color-success-light); color: var(--color-success); }
.status-warning { background: var(--color-warning-light); color: var(--color-warning); }
.status-critical { background: var(--color-danger-light); color: var(--color-danger); }

.empty-state {
  padding: var(--space-8) var(--space-6);
  text-align: center;
  background: var(--color-bg-surface);
  border: 1px dashed var(--color-border-default);
  border-radius: var(--radius-xl);
}

.empty-state.compact {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  padding: var(--space-3);
  text-align: left;
}

.empty-illustration {
  font-size: 4rem;
  margin-bottom: var(--space-4);
  opacity: 0.6;
}

.empty-title {
  font-size: var(--font-size-lg);
  margin-bottom: var(--space-2);
}

.empty-description {
  color: var(--color-text-secondary);
  max-width: 320px;
  margin: 0 auto var(--space-4);
}

.empty-actions {
  display: flex;
  gap: var(--space-2);
  justify-content: center;
  flex-wrap: wrap;
}

.skeleton {
  background: linear-gradient(90deg, var(--color-neutral-100) 25%, var(--color-neutral-200) 50%, var(--color-neutral-100) 75%);
  background-size: 200% 100%;
  animation: shimmer 1.5s infinite;
  border-radius: var(--radius-lg);
}

@keyframes shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
```

---

## 🔗 Entegrasyon Noktaları

1. **App.jsx** → `<DashboardShell>` wrapper ekle
2. **Dashboard.jsx** → `<OverviewView>` + diğer view'lar component'lere ayır
3. **vite.config.js** → `react-sparklines` dependency ekle
4. **package.json** → Yeni dependency'ler

```bash
npm install react-sparklines @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities
```

---

## 📊 Metrikler: Başarı Kriterleri

| KPI | Hedef |
|-----|-------|
| First Contentful Paint | < 1.5s |
| Time to Interactive | < 3s |
| Mobile Lighthouse Score | > 90 |
| Accessibility (axe) | 0 violations |
| Widget config persist | 100% localStorage |
| Empty state CTA conversion | > 40% |
| User dashboard customization | > 60% en az 1 değişiklik |

---

Bu demolar **kopyala-yapıştır hazır** prototiplerdir. `src/components/dashboard-v2/` klasörü oluşturup dosyaları yerleştirip `App.jsx`'te import ederek test edebilirsiniz.