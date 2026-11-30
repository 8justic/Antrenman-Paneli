# Activity Workout Coach Implementation Plan

> **For agentic workers:** Follow the repository's TDD skill; execute tasks in order. This workspace has no Git repository, so do not create a worktree or commit.

**Goal:** Put local workout-type coaching notes on activities and keep wellness history details focused on useful recovery metrics.

**Architecture:** Add pure helpers for matching same-day wellness with activities, classifying only evidence-supported workout types, selecting recovery metrics, and composing factual Turkish notes. Let `RecordTable` accept a detail renderer and support full-width detail rows; use it for the activity coach and curated wellness metrics. Allow per-activity browser-local tags to override automatic classification. Prefer recorded interval splits and fall back to explicitly labeled pace-derived estimates on demand for interval-tagged activities. Minimize athlete profile data in the server response.

**Tech Stack:** React 18, Express, Node.js built-in test runner.

**Spec:** [2026-10-29-wellness-coach.md](../specs/2026-10-29-wellness-coach.md)

## Global Constraints

- The coach works locally and sends no workout or wellness data to an external AI provider.
- Use only activity evidence present in the returned API records.
- Never infer a workout type when automatic evidence is ambiguous; honor an explicit user-selected activity tag.
- Do not produce medical claims or generic training prescriptions.
- Keep all activity fields inspectable in Activities using a collapsed secondary detail disclosure.
- Wellness details show only the approved recovery metrics, without coach notes or all raw API fields.
- Return only the athlete display name to the browser.
- Do not add dependencies.

## Review Focus

- Activities around midnight are matched by `start_date_local`, falling back to `start_date` and `date`.
- Missing wellness and incomplete recovery values produce explicit, non-invented notes.
- Turkish and English activity labels/description keywords are recognized consistently.
- Empty interval arrays and malformed activity details do not cause false classifications or crashes.
- Low HR-zone time does not classify strength/generic workouts as easy running.
- Private athlete fields are not present in the dashboard payload.

---

### Task 1: Add testable local workout and wellness analysis

**Files:**
- Create: `src/utils/wellnessCoach.js`
- Modify: `tests/dashboardData.test.js`

**Interfaces:**
- `getActivityCoachContext(activity, activities, wellnessHistory)` returns `{ wellness, workoutType, evidence, intervalCount, heartRateZones, recoveryMetrics, comment }`.
- Match same-day wellness using the activity's local start date, falling back to start date and activity date.
- Supported workout types: `interval`, `easy`, `tempo`, `long`, `recovery`, `strength`, `other`, `unknown`.
- Explicit name/description/tag wording and structured interval evidence may classify a workout; HR-zone easy classification applies only to endurance sports; aggregate average pace/heart rate alone may not classify interval/easy.
- Return only allowlisted recovery metrics: sleep, HRV, resting/sleeping heart rate, readiness, fatigue, soreness, stress, and mood.

- [x] **Step 1: Write failing tests** for same-day matching from an activity, supported and ambiguous workout evidence, allowlisted recovery fields, and missing-data comments.
- [x] **Step 2: Run `node --test tests/dashboardData.test.js`** and confirm the new helper import/assertions fail.
- [x] **Step 3: Implement only the helper behavior above** in `src/utils/wellnessCoach.js`.
- [x] **Step 4: Run `node --test tests/dashboardData.test.js`** and confirm the new tests pass.

### Task 2: Render activity coach and curated wellness details

**Files:**
- Modify: `src/components/RecordTable.jsx`
- Create: `src/components/ActivityCoachDetails.jsx`
- Create: `src/components/WellnessMetricsDetails.jsx`
- Modify: `src/components/Dashboard.jsx`
- Modify: `src/Dashboard.css`

- [x] **Step 1: Add an optional `renderDetails(record)` prop** to `RecordTable`; keep the current all-fields detail as the default for fitness.
- [x] **Step 2: Add `ActivityCoachDetails`** with a workout summary, same-day allowlisted recovery metrics, and one concise local coach note; render clear no-wellness/type-unknown states.
- [x] **Step 3: Add `WellnessMetricsDetails`** to show only selected recovery measurements, without coach notes or all raw API fields.
- [x] **Step 4: Wire activity and wellness records through their respective custom detail renderers.**
- [x] **Step 5: Add focused responsive styles** for the custom activity and wellness detail panels.
- [x] **Step 6: Expand activity details across the table and keep the coach comment in a horizontal row; add one browser-local workout tag selector per activity.**
- [x] **Step 7: Test manual tag precedence and stored-tag parsing; verify selection persists across page reloads.**
- [x] **Step 8: Add a same-athlete-checked API route for activity interval details; prefer recorded work splits and fall back to pace-derived estimates when needed. Test response sanitization, split formatting, and conservative pace detection.**

### Task 3: Minimize athlete profile response and verify

**Files:**
- Modify: `server/dashboardData.js`
- Modify: `tests/dashboardData.test.js`
- Modify: `README.md`

- [x] **Step 1: Add a failing test** that verifies API-key-like fields, email, and settings are omitted from the dashboard athlete object while the display name remains.
- [x] **Step 2: Sanitize athlete response** to the display name only and verify the test passes.
- [x] **Step 3: Document** that workout coach notes run locally and are not generated by an external AI provider.
- [x] **Step 4: Run `npm run test:analysis` and `npm run build`** and verify both exit successfully.
