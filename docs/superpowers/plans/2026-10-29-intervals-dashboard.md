# Intervals.icu Dashboard Implementation Plan

> **For agentic workers:** Implement each task in order and use the project's existing test and build commands. This workspace has no Git repository, so do not create a worktree or commit.

**Goal:** Show all available history from the four existing Intervals.icu sources in a concise, interpreted, tabbed dashboard.

**Architecture:** Extend the server's existing all-history wellness query to activities and derive fitness rows from those wellness records. Keep display logic in the React dashboard and a small set of pure view helpers; show record-specific fields in paginated details.

**Tech Stack:** React 18, Vite, Express, Node.js built-in test runner, existing CSS and Recharts.

**Spec:** [2026-10-29-intervals-dashboard.md](../specs/2026-10-29-intervals-dashboard.md)

## Global Constraints

- Use only athlete profile, activities, fitness history, and wellness.
- Use the full history returned by Intervals.icu; do not cap the client-side record list.
- Keep the API key server-side and retain explicit loading, empty, and error states.
- Keep the dashboard concise; do not show invented values or generic training recommendations.
- Do not add dependencies.

## Review Focus

- Empty history: tabs must show a useful empty state instead of failing.
- Partial or irregular API records: available fields must remain inspectable and missing fields must not crash rendering.
- Large histories: render only the current page while keeping all records reachable.
- API failure: preserve the existing explicit error and retry behavior.
- Dates and metric values: sorting and interpretation must handle missing or malformed values without inventing data.

---

### Task 1: Request and prepare full history

**Files:**
- Create: `server/dashboardData.js`
- Modify: `server/index.js`
- Test: `tests/dashboardData.test.js`

**Interfaces:**
- `getHistoryParams(today = new Date())` returns `{ oldest: '2000-01-01', newest: 'YYYY-MM-DD' }`.
- `createDashboardPayload({ athlete, activities, wellness, fetchedAt })` returns the existing dashboard response shape, with activities and wellness preserved and fitness derived from wellness rows containing `ctl`, `atl`, `tsb`, or `vo2max`.

- [x] **Step 1: Write failing tests** for the history query range, preservation of all activity/wellness records, and fitness-row filtering.
- [x] **Step 2: Run `node --test tests/dashboardData.test.js`** and confirm the new helper imports or assertions fail.
- [x] **Step 3: Implement the two helpers** in `server/dashboardData.js`.
- [x] **Step 4: Update `/api/dashboard`** to request activities and wellness with the shared full-history range, remove the duplicate wellness request, and use `createDashboardPayload`.
- [x] **Step 5: Run `node --test tests/dashboardData.test.js`** and confirm it passes.

### Task 2: Add testable dashboard view helpers

**Files:**
- Create: `src/utils/dashboardView.js`
- Modify: `tests/dashboardData.test.js`

**Interfaces:**
- `paginateRecords(records, page, pageSize)` returns `{ items, page, pageCount, total }`, clamps out-of-range pages, and does not mutate `records`.
- `formatRecordValue(value)` renders nullish or empty values as `—`, primitive values as readable text, and nested objects/arrays as JSON.
- `getWeeklyActivityInsight(activities, now = new Date())` returns a concise Turkish comparison of the last seven days with the preceding seven days, or an explicit insufficient-data message when dates or distances are unavailable.
- `getFitnessTrendInsight(fitnessRows)` compares the latest CTL value with the most recent earlier value at least seven days before it, labels the actual date range, and returns an explicit insufficient-history message when no comparison is possible.

- [x] **Step 1: Add failing tests** for page boundaries, nested values, and missing/valid weekly activity data.
- [x] **Step 2: Run `node --test tests/dashboardData.test.js`** and verify expected failures.
- [x] **Step 3: Implement only the helper behavior specified above.**
- [x] **Step 4: Rerun `node --test tests/dashboardData.test.js`** and confirm it passes.

### Task 3: Add reusable historical record tables

**Files:**
- Create: `src/components/RecordTable.jsx`
- Modify: `src/Dashboard.css`

**Interfaces:**
- `RecordTable({ records, columns, emptyMessage, pageSize = 20 })` renders the provided table columns, a page of records, and an expandable detail listing all top-level API fields using `formatRecordValue`.
- Search filters records by their available field values; pagination updates from the filtered result count.

- [x] **Step 1: Implement the table using the tested view helpers**, with accessible search, page controls, row details, and empty state.
- [x] **Step 2: Add responsive styles** for horizontal overflow, readable details, and disabled page controls.
- [x] **Step 3: Run `npm run build`** and resolve any component or CSS integration errors.

### Task 4: Rebuild the dashboard around concise tabs

**Files:**
- Modify: `src/components/Dashboard.jsx`
- Modify: `src/components/FitnessChart.jsx`
- Delete: `src/components/FitnessChart.css`
- Modify: `src/Dashboard.css`
- Modify: `README.md`

- [x] **Step 1: Replace the race-specific content** with Overview, Activities, Fitness, and Wellness navigation tabs.
- [x] **Step 2: Keep overview content to athlete identity, key current metrics, the fitness chart, and concise data-derived activity/fitness interpretations.**
- [x] **Step 3: Show all activity, fitness, and wellness history through `RecordTable`; keep all meaningful wellness/fitness fields available in row details.**
- [x] **Step 4: Remove obsolete race-readiness and compact/expanded UI usage where no longer needed, while retaining other still-used exports and styles.**
- [x] **Step 5: Update the README** to describe the tabs and full-history behavior.
- [x] **Step 6: Run `npm run test:analysis` and `npm run build`**; confirm both exit successfully.
