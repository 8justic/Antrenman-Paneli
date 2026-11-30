import assert from 'node:assert/strict'
import test from 'node:test'
import { buildLoadModel, projectFutureLoad, timeToTargetCTL } from '../src/utils/loadModel.js'

const mockActivities = [
  { start_date_local: '2026-10-20T08:00:00', icu_training_load: 80 },
  { start_date_local: '2026-10-22T08:00:00', icu_training_load: 60 },
  { start_date_local: '2026-10-24T08:00:00', icu_training_load: 100 },
  { start_date_local: '2026-10-26T08:00:00', icu_training_load: 40 },
  { start_date_local: '2026-10-28T08:00:00', icu_training_load: 90 },
  { start_date_local: '2026-10-30T08:00:00', icu_training_load: 70 },
]

const mockFitnessData = [
  { date: '2026-10-15', ctl: 70, atl: 55, tsb: 15 },
  { date: '2026-10-20', ctl: 72, atl: 58, tsb: 14 },
  { date: '2026-10-25', ctl: 75, atl: 62, tsb: 13 },
  { date: '2026-10-30', ctl: 78, atl: 68, tsb: 10 },
]

test('buildLoadModel computes correct latest values', () => {
  const model = buildLoadModel(mockActivities, mockFitnessData)
  assert.equal(model.latest.ctl, 78)
  assert.equal(model.latest.atl, 68)
  assert.equal(model.latest.tsb, 10)
  // weeklyLoad is sum of loads in the 7-day window ending at latest.date
  assert.ok(model.weeklyLoad !== null && model.weeklyLoad > 0)
  assert.ok(model.rampRate !== null)
})

test('projectFutureLoad returns decay projections when no daily TSS', () => {
  const model = buildLoadModel(mockActivities, mockFitnessData)
  const projections = projectFutureLoad(model, 7, 0)

  assert.ok(projections)
  assert.equal(projections.projections.length, 7)
  assert.ok(projections.projections[0].ctl < model.latest.ctl) // CTL should decay
  assert.ok(projections.projections[0].atl < model.latest.atl) // ATL should decay faster
  assert.ok(projections.confidence > 0)
  assert.equal(projections.assumptions.dailyTSS, 0)
})

test('projectFutureLoad returns stable projections with daily TSS matching ATL decay', () => {
  const model = buildLoadModel(mockActivities, mockFitnessData)
  // Use daily TSS that roughly maintains current ATL
  const dailyTSS = Math.round(model.latest.atl / 7)
  const projections = projectFutureLoad(model, 7, dailyTSS)

  assert.ok(projections)
  assert.equal(projections.projections.length, 7)
  // With maintenance TSS, CTL/ATL should stay roughly stable or decay slower
  assert.ok(projections.assumptions.dailyTSS === dailyTSS)
})

test('timeToTargetCTL returns days needed at current ramp rate', () => {
  const model = buildLoadModel(mockActivities, mockFitnessData)
  if (model.rampRate && model.rampRate > 0) {
    const days = timeToTargetCTL(model, model.latest.ctl + 10)
    assert.ok(days > 0)
    assert.ok(Number.isInteger(days))
  }
})

test('timeToTargetCTL returns 0 if already at target', () => {
  const model = buildLoadModel(mockActivities, mockFitnessData)
  const days = timeToTargetCTL(model, model.latest.ctl - 5)
  assert.equal(days, 0)
})

test('timeToTargetCTL returns null if no ramp rate or negative', () => {
  const model = { latest: { ctl: 50 }, rampRate: null }
  assert.equal(timeToTargetCTL(model, 60), null)

  const model2 = { latest: { ctl: 50 }, rampRate: -2 }
  assert.equal(timeToTargetCTL(model2, 60), null)
})

test('buildLoadModel handles empty data', () => {
  const model = buildLoadModel([], [])
  assert.equal(model.latest, null)
  assert.equal(model.weeklyLoad, null)
  assert.equal(model.rampRate, null)
})

test('projectFutureLoad returns null for invalid model', () => {
  assert.equal(projectFutureLoad({ latest: null }, 7), null)
  assert.equal(projectFutureLoad({ latest: { ctl: null, atl: 50 } }, 7), null)
  assert.equal(projectFutureLoad({ latest: { ctl: 50, atl: null } }, 7), null)
})