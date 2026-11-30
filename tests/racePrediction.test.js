import assert from 'node:assert/strict'
import test from 'node:test'
import {
  calculateVDOT,
  predictRaceTimeFromVDOT,
  getStandardRacePredictions,
  getRecentRoadRacePredictions,
  estimateVDOTFromRaceEfforts,
  getTrailRaceHistory,
  calculateCriticalPower,
  predictPowerFromCP,
  calculateWPrimeBalance,
  estimateCPFromActivities,
  getRacePredictions,
} from '../src/utils/racePrediction.js'

// --- VDOT Tests ---

test('calculateVDOT returns valid VDOT for known performances', () => {
  // 5K in 20:00 (1200s) 
  const vdot5k = calculateVDOT(1200, 5000)
  assert.ok(vdot5k !== null && Math.abs(vdot5k - 49.8) < 0.2)

  // Marathon in 3:30:00 (12600s)
  const vdotMarathon = calculateVDOT(12600, 42195)
  assert.ok(vdotMarathon !== null && vdotMarathon > 30 && vdotMarathon < 70)
  assert.ok(Math.abs(vdotMarathon - 44.6) < 0.2)

  // 10K in 40:00 (2400s)
  const vdot10k = calculateVDOT(2400, 10000)
  assert.ok(vdot10k !== null && vdot10k > 30 && vdot10k < 70)
  assert.ok(Math.abs(vdot10k - 51.9) < 0.2)
})

test('VDOT inverse accounts for race duration and returns the reference result', () => {
  const vdot = calculateVDOT(1200, 5000)
  const predictedTime = predictRaceTimeFromVDOT(vdot, 5000)

  assert.ok(Math.abs(predictedTime - 1200) <= 5)
  assert.equal(predictRaceTimeFromVDOT(-1, 5000), null)
  assert.equal(predictRaceTimeFromVDOT(45, 0), null)
})

test('calculateVDOT returns null for invalid inputs', () => {
  assert.equal(calculateVDOT(0, 5000), null)
  assert.equal(calculateVDOT(1200, 0), null)
  assert.equal(calculateVDOT(-100, 5000), null)
  assert.equal(calculateVDOT(null, 5000), null)
})

test('predictRaceTimeFromVDOT returns reasonable times', () => {
  const vdot = 45
  const marathonTime = predictRaceTimeFromVDOT(vdot, 42195)
  const halfTime = predictRaceTimeFromVDOT(vdot, 21097.5)
  const tenKTime = predictRaceTimeFromVDOT(vdot, 10000)
  const fiveKTime = predictRaceTimeFromVDOT(vdot, 5000)

  assert.ok(marathonTime > halfTime)
  assert.ok(halfTime > tenKTime)
  assert.ok(tenKTime > fiveKTime)

  // Just check they're positive and ordered
  assert.ok(marathonTime > 0)
  assert.ok(halfTime > 0)
})

test('getStandardRacePredictions returns all standard distances', () => {
  const predictions = getStandardRacePredictions(45)
  assert.ok(predictions['5K'])
  assert.ok(predictions['10K'])
  assert.ok(predictions['Half Marathon'])
  assert.ok(predictions['Marathon'])
  assert.ok(predictions['50K'])
  assert.ok(predictions['100K'])

  predictions['Marathon'].formatted // Should have formatted time
  predictions['Marathon'].pacePerKm // Should have pace
})

test('estimateVDOTFromRaceEfforts uses explicitly tagged road races only', () => {
  const activities = [
    { id: 'road-5k', type: 'Run', distance: 5000, moving_time: 1200, start_date_local: '2026-10-20T08:00:00' },
    { id: 'road-10k', type: 'Run', distance: 10000, moving_time: 2500, start_date_local: '2026-10-15T08:00:00' },
    { id: 'road-half', type: 'Run', distance: 21097, moving_time: 5500, start_date_local: '2026-09-01T08:00:00' },
    { type: 'Ride', distance: 50000, moving_time: 7200, start_date_local: '2026-10-18T08:00:00' }, // Non-run
    { id: 'training', type: 'Run', distance: 8000, moving_time: 3000, start_date_local: '2026-10-25T08:00:00' },
    { id: 'trail-race', type: 'TrailRun', distance: 5000, moving_time: 1500, start_date_local: '2026-10-25T08:00:00' },
  ]

  const raceTypes = {
    'road-5k': 'road',
    'road-10k': 'road',
    'road-half': 'road',
    'trail-race': 'trail',
  }
  const result = estimateVDOTFromRaceEfforts(activities, raceTypes, Date.parse('2026-11-18T12:00:00.000Z'))
  assert.ok(result.vdot !== null)
  assert.ok(result.vdot > 30 && result.vdot < 70)
  assert.ok(result.source)
  assert.ok(result.source.id.startsWith('road-'))
  assert.equal(result.confidence, 'medium')
})

test('estimateVDOTFromRaceEfforts returns null for no running activities', () => {
  const activities = [
    { type: 'Ride', distance: 50000, moving_time: 7200 },
    { type: 'Swim', distance: 2000, moving_time: 3600 },
    { type: 'Run', distance: 5000, moving_time: 1200 },
  ]
  const result = estimateVDOTFromRaceEfforts(activities)
  assert.equal(result.vdot, null)
  assert.equal(result.confidence, 'none')
})

test('recent road-race predictions weight the last 12 months by recency', () => {
  const now = Date.parse('2026-11-30T12:00:00.000Z')
  const activities = [
    { id: 'recent-road', type: 'Run', name: 'Recent 10K', distance: 10000, elapsed_time: 2400, start_date_local: '2026-11-01T10:00:00.000Z' },
    { id: 'older-road', type: 'Run', name: 'Older 10K', distance: 10000, elapsed_time: 2700, start_date_local: '2026-03-01T10:00:00.000Z' },
    { id: 'old-road', type: 'Run', distance: 10000, elapsed_time: 2100, start_date_local: '2025-10-01T10:00:00.000Z' },
    { id: 'future-road', type: 'Run', distance: 10000, elapsed_time: 2100, start_date_local: '2026-12-01T10:00:00.000Z' },
    { id: 'trail-race', type: 'TrailRun', distance: 10000, elapsed_time: 3000, start_date_local: '2026-11-10T10:00:00.000Z' },
    { id: 'training', type: 'Run', distance: 10000, elapsed_time: 2800, start_date_local: '2026-11-20T10:00:00.000Z' },
  ]
  const raceTypes = {
    'recent-road': 'road',
    'older-road': 'road',
    'old-road': 'road',
    'future-road': 'road',
    'trail-race': 'trail',
  }

  const recentDays = (now - Date.parse(activities[0].start_date_local)) / (24 * 60 * 60 * 1000)
  const olderDays = (now - Date.parse(activities[1].start_date_local)) / (24 * 60 * 60 * 1000)
  const recentWeight = Math.pow(0.5, recentDays / 90)
  const olderWeight = Math.pow(0.5, olderDays / 90)
  const recentVDOT = calculateVDOT(2400, 10000)
  const olderVDOT = calculateVDOT(2700, 10000)
  const expectedVDOT = Math.round(
    ((recentVDOT * recentWeight + olderVDOT * olderWeight) / (recentWeight + olderWeight)) * 10
  ) / 10
  const result = getRecentRoadRacePredictions(activities, raceTypes, now)

  assert.equal(result.vdot, expectedVDOT)
  assert.equal(result.source, 'race-results')
  assert.equal(result.raceCount, 2)
  assert.equal(result.confidence, 'low')
  assert.deepEqual(result.races.map(race => race.name), ['Recent 10K', 'Older 10K'])
  assert.deepEqual(Object.keys(result.predictions), ['5K', '10K', 'Half Marathon', 'Marathon'])
  assert.ok(result.predictions['5K'].timeSeconds < result.predictions['10K'].timeSeconds)
  assert.ok(result.predictions['10K'].timeSeconds < result.predictions['Half Marathon'].timeSeconds)
  assert.ok(result.predictions['Half Marathon'].timeSeconds < result.predictions.Marathon.timeSeconds)
})

test('recent best-run history supplies cautious predictions when no road races are tagged', () => {
  const now = Date.parse('2026-11-30T12:00:00.000Z')
  const activities = [
    { id: 'fast-10k', type: 'Run', name: 'Fast 10K', distance: 10000, elapsedTime: 0, movingTime: 2400, startDateLocal: '2026-11-01T10:00:00.000Z' },
    { id: 'steady-5k', type: 'Run', name: 'Steady 5K', distance: 5000, movingTime: 1200, startDateLocal: '2026-10-01T10:00:00.000Z' },
    { id: 'trail-run', type: 'TrailRun', name: 'Trail run', distance: 10000, movingTime: 2100, startDateLocal: '2026-11-10T10:00:00.000Z' },
    { id: 'old-run', type: 'Run', name: 'Old run', distance: 10000, movingTime: 2100, startDateLocal: '2025-10-01T10:00:00.000Z' },
    { id: 'marked-trail', type: 'Run', name: 'Marked trail race', distance: 10000, movingTime: 2100, startDateLocal: '2026-11-20T10:00:00.000Z' },
  ]

  const result = getRecentRoadRacePredictions(activities, { 'marked-trail': 'trail' }, now)

  assert.equal(result.source, 'best-run-history')
  assert.equal(result.raceCount, 0)
  assert.equal(result.effortCount, 2)
  assert.equal(result.confidence, 'low')
  assert.deepEqual(result.races.map(run => run.name), ['Fast 10K', 'Steady 5K'])
  assert.deepEqual(Object.keys(result.predictions), ['5K', '10K', 'Half Marathon', 'Marathon'])
})

test('recent road-race predictions return an empty model without qualifying races', () => {
  const result = getRecentRoadRacePredictions(
    [{ id: 'old-race', type: 'Run', distance: 5000, elapsed_time: 1200, start_date_local: '2024-01-01T10:00:00.000Z' }],
    { 'old-race': 'road' },
    Date.parse('2026-11-30T12:00:00.000Z')
  )

  assert.equal(result.vdot, null)
  assert.equal(result.raceCount, 0)
  assert.equal(result.confidence, 'none')
  assert.deepEqual(result.predictions, {})
})

test('trail race history remains separate and retains course elevation data', () => {
  const activities = [
    { id: 'trail-1', type: 'TrailRun', name: 'Dağ Parkuru', distance: 25000, moving_time: 14400, total_elevation_gain: 1300 },
    { id: 'road-1', type: 'Run', name: 'Road race', distance: 10000, moving_time: 2700 },
  ]

  const history = getTrailRaceHistory(activities, { 'trail-1': 'trail', 'road-1': 'road' })

  assert.equal(history.length, 1)
  assert.equal(history[0].name, 'Dağ Parkuru')
  assert.equal(history[0].elevationGainMeters, 1300)
})

// --- Critical Power Tests ---

test('calculateCriticalPower computes CP and W\' from peak powers', () => {
  const peaks = {
    peak3min: 300,
    peak5min: 280,
    peak12min: 250,
    peak20min: 230,
    peak60min: 200,
  }

  const result = calculateCriticalPower(peaks)
  assert.ok(result.cp !== null && result.cp > 150 && result.cp < 300)
  assert.ok(result.wPrime !== null && result.wPrime > 0)
  assert.ok(result.r2 !== null && result.r2 >= 0 && result.r2 <= 1)
  assert.equal(result.method, 'hyperbolic_2param')
})

test('calculateCriticalPower handles minimal data points', () => {
  const peaks = {
    peak5min: 300,
    peak20min: 240,
  }
  const result = calculateCriticalPower(peaks)
  assert.ok(result.cp !== null)
  assert.ok(result.wPrime !== null)
})

test('calculateCriticalPower returns null for insufficient data', () => {
  const peaks = { peak20min: 240 }
  const result = calculateCriticalPower(peaks)
  assert.equal(result.cp, null)
  assert.equal(result.wPrime, null)
  assert.equal(result.method, 'insufficient_data')
})

test('predictPowerFromCP returns powers for standard durations', () => {
  const cp = 250
  const wPrime = 20000
  const predictions = predictPowerFromCP(cp, wPrime)

  assert.ok(predictions['5 min'].power > cp)
  assert.ok(predictions['20 min'].power > cp && predictions['20 min'].power < predictions['5 min'].power)
  assert.ok(predictions['60 min'].power > cp && predictions['60 min'].power < predictions['20 min'].power)
  assert.ok(Math.abs(predictions['60 min'].power - cp) < 10) // 60 min should be close to CP
})

test('calculateWPrimeBalance computes W\'bal for power stream', () => {
  const cp = 250
  const wPrime = 20000
  // 5 min at 300W, then 5 min at 200W (recovery)
  const powerStream = [
    ...Array(300).fill(300), // 5 min above CP
    ...Array(300).fill(200), // 5 min below CP
  ]

  const wBal = calculateWPrimeBalance(powerStream, cp, wPrime)
  assert.equal(wBal.length, 600)
  assert.ok(wBal[0] < wPrime) // Depleted
  assert.ok(wBal[299] < wBal[0]) // More depleted at end of interval
  assert.ok(wBal[599] > wBal[299]) // Recovered during rest
  assert.ok(wBal.every(v => v >= 0 && v <= wPrime))
})

test('estimateCPFromActivities aggregates peaks from cycling activities', () => {
  const activities = [
    { type: 'Ride', peaks: { peak5min: 300, peak20min: 250, peak60min: 220 } },
    { type: 'Ride', peaks: { peak5min: 310, peak20min: 255, peak60min: 215 } },
    { type: 'Run', peaks: { peak5min: 300, peak20min: 250 } }, // Non-cycling
    { type: 'Ride', peaks: { peak5min: 290, peak20min: 245 } }, // Partial
  ]

  const result = estimateCPFromActivities(activities)
  assert.ok(result.cp !== null && result.cp > 150 && result.cp < 350)
  assert.ok(result.wPrime !== null && result.wPrime > 0)
  assert.equal(result.activityCount, 3) // Only rides
  assert.ok(result.sourcePeaks.peak5min === 310) // Best peak
})

// --- Unified Race Predictions ---

test('getRacePredictions returns both running and cycling predictions', () => {
  const activities = [
    { id: 'road-race', type: 'Run', distance: 10000, moving_time: 2400, start_date_local: '2026-10-20T08:00:00' },
    { type: 'Ride', peaks: { peak5min: 300, peak20min: 250, peak60min: 220 } },
  ]

  const result = getRacePredictions({ activities, raceTypes: { 'road-race': 'road' } })
  assert.ok(result.running.vdot !== null)
  assert.ok(Object.keys(result.running.predictions).length > 0)
  assert.equal(result.trail.status, 'insufficient_data')
  // CP might be null if peaks don't have enough data points
  if (result.cycling.cp !== null) {
    assert.ok(Object.keys(result.cycling.predictions).length > 0)
  }
  assert.ok(result.generatedAt)
})

test('getRacePredictions handles missing data gracefully', () => {
  const result = getRacePredictions({ activities: [] })
  assert.equal(result.running.vdot, null)
  assert.equal(result.cycling.cp, null)
  assert.ok(result.generatedAt)
})