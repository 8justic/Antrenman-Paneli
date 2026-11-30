import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeStrava } from '../src/activities/adapter/strava.js'
import { normalizeIntervals } from '../src/activities/adapter/intervals.js'
import { normalizeTP } from '../src/activities/adapter/trainingpeaks.js'
import { mergeActivities } from '../src/activities/merge.js'

test('normalizes Strava activity to standard format', () => {
  const raw = { id: 123, name: 'Morning Run', type: 'Run', start_date_local: '2026-11-13T07:00:00+03:00', distance: 10000, moving_time: 3600, average_heartrate: 145, average_speed: 2.78 }
  const norm = normalizeStrava(raw)
  assert.equal(norm.id, 'strava_123')
  assert.equal(norm.externalId, '123')
  assert.equal(norm.provider, 'strava')
  assert.equal(norm.name, 'Morning Run')
  assert.equal(norm.distance, 10000)
  assert.equal(norm.movingTime, 3600)
  assert.equal(norm.averageHeartrate, 145)
})

test('normalizes intervals.icu activity', () => {
  const raw = { id: 'i123', name: 'Ride', type: 'Ride', start_date_local: '2026-11-13T08:00:00Z', distance: 30000, moving_time: 5400 }
  const norm = normalizeIntervals(raw)
  assert.equal(norm.id, 'intervals_i123')
  assert.equal(norm.provider, 'intervals')
})

test('normalizes TrainingPeaks activity (stub)', () => {
  const raw = { workoutId: 'tp456', name: 'Swim', workoutType: 'Swim', startTime: '2026-11-13T09:00:00Z', distanceMeters: 2000, durationSeconds: 3600 }
  const norm = normalizeTP(raw)
  assert.equal(norm.id, 'trainingpeaks_tp456')
  assert.equal(norm.provider, 'trainingpeaks')
})