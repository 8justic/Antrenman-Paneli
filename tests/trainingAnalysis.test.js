import test from 'node:test'
import assert from 'node:assert/strict'
import { filterFitnessHistory, getFitnessMetricsForDate, getLatestFitnessMetrics, getRaceReadiness, normalizeFitnessRows, formatDistance, formatMetricValue, formatPace } from '../src/utils/trainingAnalysis.js'

test('normalizes and chronologically sorts Intervals fitness data', () => {
  const rows = normalizeFitnessRows([
    { id: '2026-09-02', ctl: 24, atl: 30, tsb: -6 },
    { date: '2026-09-01', ctl: '20', atl: 18, tsb: 2 },
  ])
  assert.equal(rows[0].date, '2026-09-01')
  assert.equal(rows[0].ctl, 20)
  assert.equal(rows[1].tsb, -6)
})

test('uses the latest row with fitness metrics when newer rows only contain VO2max', () => {
  const rows = normalizeFitnessRows([
    { date: '2026-10-28', ctl: 30, atl: 35, tsb: -5 },
    { date: '2026-10-29', vo2max: 52 },
  ])
  assert.deepEqual(getLatestFitnessMetrics(rows), {
    date: '2026-10-28',
    ctl: 30,
    atl: 35,
    tsb: -5,
    vo2max: null,
  })
})

test('formats metric values to one localized decimal place without trailing zeroes', () => {
  assert.equal(formatMetricValue('37.99825'), '38')
  assert.equal(formatMetricValue('33.81818'), '33,8')
  assert.equal(formatMetricValue('4.18007000000'), '4,2')
  assert.equal(formatMetricValue(51), '51')
  assert.equal(formatMetricValue(null), '—')
  assert.equal(formatMetricValue('invalid'), '—')
})

test('formats distance and pace from raw activity units', () => {
  assert.equal(formatDistance(15000), '15.00')
  assert.equal(formatPace(305), '5:05/km')
  assert.equal(formatPace(null), '—')
})

test('provides conservative readiness with insufficient run history', () => {
  const result = getRaceReadiness({
    activities: [{ type: 'Ride', distance: 80000, start_date: new Date().toISOString() }],
    fitnessData: [{ date: '2026-10-01', ctl: 40, atl: 39, tsb: 1 }],
    wellnessData: [],
    raceDate: '2026-11-01',
  })
  assert.equal(result.runCount, 0)
  assert.equal(result.longestRecentRun, 0)
  assert.match(result.level, /veri/)
  assert.ok(result.recommendations.length > 0)
})

test('recognizes recent running volume and long run without counting cycling', () => {
  const now = new Date()
  const date = offset => new Date(now.getTime() - offset * 86400000).toISOString()
  const result = getRaceReadiness({
    activities: [
      ...[0, 3, 8, 12, 18, 25, 30, 36].map((offset, index) => ({ type: 'Run', distance: index === 7 ? 15000 : 6000, moving_time: 1800, start_date: date(offset) })),
      { type: 'Ride', distance: 90000, start_date: date(1) },
    ],
    fitnessData: [{ date: date(0), ctl: 40, atl: 42, tsb: -2 }],
    wellnessData: [],
    raceDate: '2026-11-01',
  })
  assert.equal(result.runCount, 8)
  assert.equal(result.longestRecentRun, 15)
  assert.ok(result.score > 50)
})

test('handles missing or malformed data without crashing', () => {
  const rows = normalizeFitnessRows([
    { id: null, ctl: 'bad', atl: 'value' },
    null,
    { date: new Date(2026, 8, 5, 0, 0, 0), ctl: 32, atl: 29, tsb: 3 },
    { date: '2026-09-06T00:00:00Z', vo2max: 54 },
  ])

  assert.deepEqual(rows[0], {
    date: '2026-09-05',
    ctl: 32,
    atl: 29,
    tsb: 3,
    vo2max: null,
  })

  const result = getRaceReadiness({
    activities: null,
    fitnessData: null,
    wellnessData: undefined,
    raceDate: '2026-11-01',
  })

  assert.equal(result.runCount, 0)
  assert.equal(result.longestRecentRun, 0)
  assert.equal(result.level, 'Daha fazla veri gerekli')
})

test('filters fitness history to the last six calendar months', () => {
  const now = new Date('2026-11-17T12:00:00')
  const rows = filterFitnessHistory([
    { date: '2026-11-16', ctl: 40, atl: 42, tsb: -2 },
    { date: '2026-05-18', ctl: 35, atl: 33, tsb: 2 },
    { date: '2026-05-16', ctl: 30, atl: 28, tsb: 2 },
    { id: '2026-01-05', ctl: 20, atl: 18, tsb: 2 },
    { date: '2026-12-01', ctl: 44, atl: 46, tsb: -2 },
  ], now)

  assert.deepEqual(rows.map(row => row.date || row.id), ['2026-11-16', '2026-05-18'])
})

test('filterFitnessHistory handles custom windows and malformed rows', () => {
  const now = new Date('2026-11-17T12:00:00')
  const rows = filterFitnessHistory([
    { date: '2026-09-01', ctl: 30 },
    { date: '2026-10-20', ctl: 32 },
    { date: 'gecersiz' },
    null,
  ], now, 3)

  assert.deepEqual(rows.map(row => row.date), ['2026-09-01', '2026-10-20'])
  assert.deepEqual(filterFitnessHistory(null, now), [])
})

test('getFitnessMetricsForDate uses the values at the end of a past report range', () => {
  const rows = normalizeFitnessRows([
    { date: '2026-09-01', ctl: 40, atl: 38, tsb: 2 },
    { date: '2026-09-20', ctl: 42, atl: 40, tsb: 2 },
    { date: '2026-11-16', ctl: 48, atl: 47, tsb: 1 },
  ])

  assert.deepEqual(getFitnessMetricsForDate(rows, '2026-09-30'), {
    ctl: 42,
    atl: 40,
    tsb: 2,
  })
  assert.deepEqual(getFitnessMetricsForDate(rows, '2026-11-17'), {
    ctl: 48,
    atl: 47,
    tsb: 1,
  })
  assert.equal(getFitnessMetricsForDate(rows, '2026-08-31'), null)
  assert.equal(getFitnessMetricsForDate(rows, ''), null)
})
