# Fitness Dashboard — Implementation Plan (Items 2, 3, 4, 5)

## Overview
Implement 4 major feature areas using existing repo assets:
- **Item 2**: Analytics Deepening (projections, distributions, predictions, LLM coach)
- **Item 3**: Sharing & Collaboration (import/export, share links, PDF templates)
- **Item 4**: Desktop Improvements (tray widget, auto-sync, offline-first)
- **Item 5**: New Visualizations (heatmap, violin plots, scatter plots)

---

## Phase 1: Analytics Deepening (Item 2) — Week 1-2

### 1.1 CTL/ATL/TSB Future Projections
**Files**: `src/utils/loadModel.js`, `src/components/Dashboard.jsx`, `src/components/FitnessChart.jsx`
- Add `projectFutureLoad(days: 14)` function returning projected CTL/ATL/TSB
- Assumption: no new activities, exponential decay continues
- Display as dashed lines on FitnessChart with confidence bands

### 1.2 Weekly/Monthly Load Distribution (Polarized/Pyramidal/Threshold)
**Files**: `src/utils/trainingDistribution.js`, `src/components/TrainingDistribution.jsx`
- Enhance existing `classifyIntensityDistribution()` with:
  - Polarized: ≥80% low, ≤5% high, rest moderate
  - Pyramidal: decreasing low→moderate→high
  - Threshold: >20% moderate
- Visual indicator badges on dashboard

### 1.3 Race Performance Prediction (VDOT / Critical Power)
**Files**: `src/utils/readinessModel.js` (new: `racePrediction.js`)
- **VDOT** (running): from recent race or best 5k/10k/HM effort
- **Critical Power / W'bal** (cycling): from peak 3/5/12/20 min power
- Predict: 5k, 10k, HM, Marathon / 20min, 40min, 60min power
- Display in `RaceReadiness.jsx` and new `RacePredictions.jsx`

### 1.4 LLM Coach Notes (Local/Remote)
**Files**: `src/utils/coachNotes.js` (new), `src/components/CoachNotes.jsx` (new)
- Integrate with `freellmapi-main` (local Ollama/vLLM) or remote OpenAI-compatible
- Input: weekly summary + fitness trends + wellness + race calendar
- Output: structured markdown (focus areas, risk flags, suggested sessions)
- Cache responses, allow manual refresh

---

## Phase 2: Sharing & Collaboration (Item 3) — Week 2-3

### 2.1 Training Plan Import/Export
**Files**: `src/utils/planImportExport.js` (new), `src/components/PlanManager.jsx` (new)
- **Import**: `.fit` (guizang parser), `.tcx`, `.json` (custom schema)
- **Export**: `.fit` (via FIT generation), `.json` (full plan + metadata)
- Schema: weeks → days → sessions (type, duration, intensity, structure)
- UI: drag-drop import, calendar view, edit before save

### 2.2 Coach/Team Read-Only Share Links
**Files**: `server/app.js` (new routes), `src/utils/shareLinks.js` (new), `src/components/ShareDialog.jsx` (new)
- Generate signed JWT token (expires in 7/30/90 days)
- Route: `/api/shared/:token/dashboard` → read-only Dashboard
- Token stores: athleteId, allowed routes, expiresAt
- No credential exposure; uses server's stored credentials

### 2.3 PDF Report Templates
**Files**: `src/utils/pdfReports.js` (new), extend `weeklySummary.js`
- Templates: Weekly, Monthly, Pre-Race, Season Review
- Use `@react-pdf/renderer` or `puppeteer` (desktop)
- Include: charts, tables, coach notes, race predictions
- CLI: `npm run build:report -- --template=monthly --athlete=i123`

---

## Phase 3: Desktop Improvements (Item 4) — Week 3-4

### 3.1 System Tray Widget
**Files**: `electron/main.mjs`, `electron/tray.mjs` (new), `src/components/TrayWidget.jsx` (new)
- Tray icon with CTL/TSB tooltip
- Click → mini popup (today's TSS, CTL, ATL, TSB, next race)
- Right-click: Sync Now, Open Dashboard, Settings, Quit
- Auto-start on login (optional)

### 3.2 Auto-Sync Background Service
**Files**: `electron/main.mjs`, `electron/syncService.mjs` (new)
- Configurable interval: 15m, 30m, 1h, 4h, manual
- Sync: activities, wellness, fitness, races
- Respect rate limits; exponential backoff on errors
- Notify on new data (toast + tray badge)

### 3.3 Offline-First (IndexedDB + Service Worker)
**Files**: `vite.config.js` (PWA plugin), `src/sw.ts` (new), `src/utils/offlineCache.js` (new)
- Cache: dashboard data, activities, wellness, charts
- `workbox` for service worker; `idb` for IndexedDB
- Background sync when online
- "Offline" badge on UI; queue mutations

---

## Phase 4: New Visualizations (Item 5) — Week 1-2 (parallel)

### 4.1 Heatmap Calendar (GitHub-style)
**Files**: `src/components/ActivityHeatmap.jsx` (new), port from `running_page-master/src/components/ContributionHeatmap.tsx`
- Year view: 52 weeks × 7 days, color by TSS/duration/count
- Hover tooltip: date, activities, total TSS
- Click → filter dashboard to that week
- Theme-aware (dark/light from design-tokens)

### 4.2 HR/Power Violin Plots
**Files**: `src/components/ViolinPlot.jsx` (new), `src/utils/violinData.js` (new)
- Distribution of HR/power across activities or within activity
- Kernel density estimation (KDE) via `d3-kde` or custom
- Overlay: median, quartiles, user zones
- Use in `ActivityCoachDetails.jsx` and new `AnalysisDetails.jsx`

### 4.3 Cadence-Power Scatter (Efficiency Analysis)
**Files**: `src/components/CadencePowerScatter.jsx` (new), `src/utils/efficiencyAnalysis.js` (new)
- X: cadence, Y: power, color: HR zone / gradient
- Trend line: optimal cadence for power
- Quadrant labels: high power/low cadence (grinding), etc.
- Filter by: sport, date range, terrain

---

## Repo Asset Mapping

| Feature | Source Repo | Asset |
|---------|-------------|-------|
| Heatmap | `running_page-master` | `ContributionHeatmap.tsx` → React port |
| FIT/KML Parse | `guizang-sports-skill-main` | `src/data.js` → `parseFitFile`, `parseKmlFile`, `analyzeActivity` |
| Plan Schema | `guizang-sports-skill-main` | Session derivation, sport normalization |
| LLM Proxy | `freellmapi-main` | Server API patterns, provider abstraction |
| CP/W'bal Ref | `GoldenCheetah-master` | `src/CPModel.cpp` (reference only, port formulas) |
| Static Export | `running_page-master` | Shareable HTML generation patterns |

---

## Technical Notes

### Dependencies to Add
```json
{
  "dependencies": {
    "idb": "^8.0.0",           // IndexedDB
    "workbox-window": "^7.0.0", // Service worker
    "d3-kde": "^1.0.0",        // Violin KDE
    "jwt-simple": "^0.5.6",    // Share tokens
    "@react-pdf/renderer": "^3.4.0", // PDF reports
    "fit-file-parser": "^1.1.0",     // FIT parsing (guizang uses this)
    "fast-xml-parser": "^4.3.0"      // TCX parsing
  },
  "devDependencies": {
    "@types/jwt-simple": "^0.5.30",
    "vite-plugin-pwa": "^0.20.0"
  }
}
```

### Electron Dependencies (already in package.json)
- `electron` — tray, auto-start, notifications
- `electron-builder` — packaging

---

## Testing Strategy
- Each phase: unit tests in `tests/` (follow existing patterns)
- Integration: `test:all` must pass before merge
- Visual: Storybook or manual review for new charts
- Desktop: `npm run test:desktop` + manual smoke test

---

## Rollout Order
1. **Phase 4** (visualizations) — low risk, high visibility, parallelizable
2. **Phase 1** (analytics) — core value, builds on existing utils
3. **Phase 2** (sharing) — needs server routes, security review
4. **Phase 3** (desktop) — Electron-specific, test on Windows

---

## Success Criteria
- All existing 141 tests pass
- New tests ≥ 80% coverage for new utils/components
- Build size increase < 15%
- Desktop app starts < 3s, tray responds < 200ms
- Offline mode loads last cached dashboard < 1s