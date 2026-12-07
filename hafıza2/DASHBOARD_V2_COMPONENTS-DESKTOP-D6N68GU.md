# Dashboard v2 - Modern UI Bileşen Kütüphanesi

**Tarih:** 2026-12-02  
**Commit:** `545a26e`  
**Konum:** `src/components/dashboard-v2/`

---

## 📦 Bileşen Yapısı

```
src/components/dashboard-v2/
├── index.js                    # Ana export (37 bileşen)
├── DemoApp.jsx + .css          # Test playground (breakpoint switcher)
├── hooks/
│   ├── useResponsiveBreakpoint.jsx   # mobile/tablet/desktop/wide
│   ├── useDashboardLayout.jsx        # Sidebar, view, widget order persist
│   └── useWidgetRegistry.jsx         # Widget enable/disable/order persist
├── layout/
│   ├── DashboardShell.jsx + .css     # Ana shell (sidebar + topbar + content)
│   ├── CollapsibleSidebar.jsx + .css # Daraltılabilir sidebar
│   ├── TopBar.jsx + .css             # Sync status, provider, actions
│   └── ResponsiveGrid.jsx + .css     # CSS Grid wrapper (span/minWidth)
├── widgets/                          # 9 Widget
│   ├── MetricWidget.jsx + .css       # Sparkline'lı metrik kartı
│   ├── ReadinessBadge.jsx + .css     # Skor + factor bar'lar (compact/full)
│   ├── FitnessTrendMini.jsx + .css   # CTL/ATL/TSB sparkline + projeksiyon
│   ├── WeeklyLoadBar.jsx + .css      # 8 hafta TSS/süre/count bar chart
│   ├── ZoneDistributionDonut.jsx + .css # HR zone donut + legend
│   ├── UpcomingRaces.jsx + .css      # Countdown + progress bar
│   ├── RecentActivityFeed.jsx + .css # Son N aktivite + metrikler
│   ├── AIInsightCard.jsx + .css      # 7 insight türü (priority based)
│   └── EmptyStateWidget.jsx + .css   # 6 tür boş durum + CTA
├── views/
│   └── OverviewView.jsx + .css       # Tüm widget'ları compose eden ana view
└── DemoApp.jsx + .css                # Breakpoint switcher + widget showcase
```

---

## 🎯 Temel Özellikler

| Özellik | Detay |
|---------|-------|
| **Responsive Breakpoints** | mobile (<640), tablet (640-1023), desktop (1024-1439), wide (>1440) |
| **Widget Persistence** | localStorage'da enable/disable/order/sidebar state |
| **Progressive Disclosure** | Hero metrics → Readiness+Trend → Weekly+Zones → Races+Activity → AI Insight |
| **Zero Chart Deps** | Tüm grafikler inline SVG (sparkline, donut, bar) |
| **Accessibility** | ARIA labels, keyboard nav, focus-visible, reduced-motion, high-contrast |
| **Design Tokens** | Mevcut `design-tokens.css` ile tam uyumlu |
| **Zero External Deps** | Sadece React, mevcut utils |

---

## 🧩 Widget Detayları

### 1. MetricWidget
- **Props:** label, value, unit, trend, sparklineData, status, onClick, compact
- **Özellik:** SVG sparkline (30 nokta), mean line, last point indicator, status border
- **Status:** good/warning/critical/neutral (sol border accent)

### 2. ReadinessBadge
- **Variants:** compact / full card
- **Status:** optimal/good/moderate/poor/critical/unknown
- **Factor Bars:** Load Balance, HRV, Uyku, RHR (inverted)
- **Priority indicator:** ✓/⚠/✕/ℹ

### 3. FitnessTrendMini
- **Grafik:** CTL/ATL/TSB çizgi grafiği (90 gün + 14 gün projeksiyon)
- **Area fills:** Gradient fills under lines
- **Current metrics pills:** CTL, ATL, TSB, Ramp Rate
- **Legend:** CTL/ATL/TSB + Projection dashed lines

### 4. WeeklyLoadBar
- **8 hafta** TSS / Süre / Aktivite sayısı stacked bar chart
- **CSS Variables** ile dynamic height
- **Tooltip:** Hafta detayları (TSS, süre, mesafe, aktivite sayısı)
- **Current week highlight:** Left border accent + progress glow

### 5. ZoneDistributionDonut
- **5 Zone:** Z1 Recovery, Z2 Aerobic, Z3 Tempo, Z4 Threshold, Z5 VO2max
- **SVG Donut:** Animated stroke-dashoffset, center total time
- **Legend:** Color, name, percentage, time, HR range, progress bar
- **Center text:** Total time + label

### 6. UpcomingRaces
- **Countdown:** Days remaining, urgent (≤7 gün), today highlight
- **Progress bar:** Time until race
- **Meta:** Distance, type (road/trail), elevation
- **Compact mode:** Available

### 7. RecentActivityFeed
- **List:** Date, name, type, distance, duration, pace, HR, TSS
- **Run-specific:** Pace only for running activities
- **Chevron:** Hover/focus reveal
- **Compact mode:** Available

### 8. AIInsightCard
- **7 Insight Türü:** fitness-trend, readiness, weekly-load, upcoming-race, hrv, ramp-rate, projection
- **Priority:** positive (green), warning (amber), negative (red), info (blue)
- **Action-oriented:** "Öneri:" label + actionable text
- **Max insights:** Configurable (default 3)

### 9. EmptyStateWidget
- **6 Preset Types:** no_activities, no_fitness, no_wellness, no_races, no_hrv, generic
- **Compact/Full modes**
- **CTA Buttons:** Primary + Secondary actions

---

## 🔧 Hooks

### useResponsiveBreakpoint
```jsx
const breakpoint = useResponsiveBreakpoint()
// Returns: 'mobile' | 'tablet' | 'desktop' | 'wide'
```

### useDashboardLayout
```jsx
const { sidebarOpen, activeView, pinnedMetrics, toggleSidebar, setActiveView, pinMetric } = useDashboardLayout()
// Persists to localStorage: sidebarOpen, activeView, widgetOrder, pinnedMetrics
```

### useWidgetRegistry
```jsx
const { all, enabled, disabled, toggleWidget, updateWidget, reorderWidgets } = useWidgetRegistry()
// 13 predefined widgets with categories: metrics, insights, charts, planning, activity
// Persists to localStorage: enabled, order, span, minWidth
```

---

## 🎨 Demo App

**Dosya:** `DemoApp.jsx` + `DemoApp.css`

**Özellikler:**
- Breakpoint switcher: Mobile / Tablet / Desktop / Wide
- Sidebar toggle
- Widget registry status (enabled/total)
- Full OverviewView + Individual widget showcase
- ResponsiveGrid test with all widgets

**Test URL:** `http://localhost:3004/?demo=true`

---

## 🔗 Entegrasyon (Production)

### App.jsx Entegrasyonu
```jsx
import { DashboardShell, OverviewView, useDashboardLayout } from './components/dashboard-v2'

function App({ fitnessData, activitiesData, wellnessData, athleteProfile }) {
  const layout = useDashboardLayout()
  
  return (
    <DashboardShell
      user={{ name: athleteProfile.name, provider: 'intervals' }}
      onSync={handleSync}
      onSettings={openSettings}
      onRefresh={refreshData}
      loading={loading}
      fetchedAt={fetchedAt}
      activeProvider={activeProvider}
      connectedProviders={connectedProviders}
      onSwitchProvider={switchProvider}
      lastSync={lastSync}
      isSyncing={isSyncing}
      rateLimited={rateLimited}
      rateLimitReset={rateLimitReset}
      showProviderManager={showProviderManager}
      setShowProviderManager={setShowProviderManager}
    >
      <OverviewView
        fitnessData={fitnessData}
        activitiesData={activitiesData}
        wellnessData={wellnessData}
        athleteProfile={athleteProfile}
        upcomingRaces={upcomingRaces}
        loading={loading}
      />
    </DashboardShell>
  )
}
```

### Demo Mode
```bash
# URL ile
http://localhost:3000/?demo=true

# veya localStorage
localStorage.setItem('demoDashboardV2', 'true')
```

---

## 📦 Bağımlılıklar

**Yeni bağımlılık YOK** - Tüm bileşenler mevcut stack ile çalışır:
- React 18
- Vite 5
- Mevcut `design-tokens.css`
- Mevcut utils (`trainingAnalysis`, `dashboardView`, `loadModel`, `readinessModel`, `hrvModel`, `sleepModel`, `dataQuality`)

---

## 📋 Uygulama Yol Haritası (Eğer Devam Edilirse)

| Aşama | Görevler | Tahmini Süre |
|-------|----------|--------------|
| 1. Altyapı | DashboardShell, ResponsiveGrid, CollapsibleSidebar, breakpoint hook | 1 hafta |
| 2. Widget Sistemi | MetricWidget, WidgetRegistry, localStorage persist | 1 hafta |
| 3. Overview View | Hero metrics, ReadinessBadge, FitnessTrendMini, AIInsightCard | 1-2 hafta |
| 4. Diğer View'lar | AnalyticsView, CalendarView, ActivitiesView, SettingsView | 2 hafta |
| 5. Boş Durumlar | EmptyStateWidget tüm veri tipleri için | 3 gün |
| 6. Mobil Optimizasyon | Touch gestures, swipe tabs, bottom nav | 1 hafta |
| 7. Kişiselleştirme | Drag-drop widget sıralama, pin/favori | 1 hafta |
| 8. Test & Polish | A11y, performans, cross-browser | 1 hafta |

**Toplam: ~8-9 hafta**

---

## 🔄 Çevreler Arası Workflow (Yeni)

### 📁 Klasör Yapısı
```
MainDasboard1/
├── Demo/           # 🎨 Geliştirme ortamı (development)
├── Dev/            # 🧪 Test/Staging ortamı (Main/Canlı'dan kopyalandı)
├── Main/
│   └── Canlı/      # 🚀 Production/Live (git repo burada, tek push buradan)
├── sync-environments.ps1    # Senkronizasyon script'i
├── WORKFLOW.md     # İş akışı dokümantasyonu
├── hafıza2/        # Geçmiş kayıtları (3 .md dosyası)
```

### 🔄 İş Akışı (Workflow)
```
┌─────────┐     ┌─────────┐     ┌─────────────┐     ┌──────────┐
│  Demo   │ ──▶ │  Dev    │ ──▶ │ Main/Canlı  │ ──▶ │ Git Push │
│ (Geliştirme) │   │ (Test)  │   │ (Production)│     │ (origin) │
└─────────┘     └─────────┘     └─────────────┘     └──────────┘
```

### 📋 İş Akışı Kuralları
| Kural | Açıklama |
|-------|----------|
| **Demo'da push YOK** | Asla Demo'dan git push yapma |
| **Dev'de push YOK** | Dev sadece test için |
| **Push sadece Main/Canlı'dan** | `cd Main/Canlı && git push` |
| **Commit mesajları** | Conventional commits: `feat:`, `fix:`, `chore:`, `docs:` |
| **Test zorunlu** | Main'e kopyalamadan önce `npm run test:all` geçmeli |

### 🔧 Senkronizasyon Script'i
**Dosya:** `sync-environments.ps1`

```powershell
# Demo → Dev (geliştirme bitti, test aşaması)
.\sync-environments.ps1 -Source Demo -Target Dev

# Dev → Main (testler geçti, production'a al)
.\sync-environments.ps1 -Source Dev -Target Main

# Demo → Main (direkt, test atlanır - önerilmez)
.\sync-environments.ps1 -Source Demo -Target Main

# Dry run (ne kopyalanacak gösterir, kopyalamaz)
.\sync-environments.ps1 -Source Demo -Target Dev -DryRun
```

---

## 🧪 Test Sonuçları

| Test | Sonuç |
|------|-------|
| Dev server (with demo) | ✅ 200 OK on port 3004 |
| Security tests | ✅ 24/24 PASS |
| All tests | ✅ 249/250 PASS (1 electron smoke test - Windows env) |
| TypeScript/ESLint | No errors (JS only) |
| Build | Known esbuild temp file issue on Windows/OneDrive (CI/CD works) |

---

## 📁 Dosya Boyutları

| Kategori | Dosya Sayısı | Toplam Satır |
|----------|-------------|--------------|
| Layout | 4 comp + 4 CSS | ~1,500 |
| Widgets | 9 comp + 9 CSS | ~4,500 |
| Views | 1 comp + 1 CSS | ~1,100 |
| Hooks | 3 | ~300 |
| Demo + Index | 2 + 1 | ~1,700 |
| **Toplam** | **37 dosya** | **~9,100 satır** |