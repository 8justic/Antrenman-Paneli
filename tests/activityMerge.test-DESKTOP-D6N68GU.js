import test from 'node:test'
import assert from 'node:assert/strict'
import { mergeActivities } from '../src/activities/merge.js'

test('merges same activity from Strava and intervals by external ID', () => {
  const activities = [
    { id: 'strava_1', externalId: '1', provider: 'strava', name: 'Run', distance: 5000, movingTime: 1800, averageHeartrate: 145 },
    { id: 'intervals_1', externalId: '1', provider: 'intervals', name: 'Run', distance: 5000, movingTime: 1800 }
  ]
  const merged = mergeActivities(activities)
  assert.equal(merged.length, 1)
  assert.equal(merged[0].provider, 'strava')
  assert.equal(merged[0].averageHeartrate, 145)
})

test('merges by date+distance+name when no external ID', () => {
  const activities = [
    { id: 'strava_2', externalId: '2', provider: 'strava', name: 'Morning Run', startDateLocal: '2026-11-13T07:00:00+03:00', distance: 5000, movingTime: 1800 },
    { id: 'intervals_2', externalId: '3', provider: 'intervals', name: 'Morning Run', startDateLocal: '2026-11-13T07:00:00Z', distance: 5000, movingTime: 1800 }
  ]
  const merged = mergeActivities(activities)
  assert.equal(merged.length, 1)
})

test('keeps separate activities when date+distance+name differ', () => {
  const activities = [
    { id: 'strava_1', provider: 'strava', name: 'Run', startDateLocal: '2026-11-13T07:00:00', distance: 5000, movingTime: 1800 },
    { id: 'intervals_1', provider: 'intervals', name: 'Ride', startDateLocal: '2026-11-13T07:00:00', distance: 20000, movingTime: 3600 }
  ]
  const merged = mergeActivities(activities)
  assert.equal(merged.length, 2)
})

test('merges three providers - keeps Strava as priority', () => {
  const activities = [
    { id: 'strava_1', externalId: '1', provider: 'strava', name: 'Run', distance: 5000, movingTime: 1800, averageHeartrate: 145 },
    { id: 'intervals_1', externalId: '1', provider: 'intervals', name: 'Run', distance: 5000, movingTime: 1800 },
    { id: 'tp_1', externalId: '1', provider: 'trainingpeaks', name: 'Run', distance: 5000, movingTime: 1800, averageWatts: 200 }
  ]
  const merged = mergeActivities(activities)
  assert.equal(merged.length, 1)
  assert.equal(merged[0].provider, 'strava')
  assert.equal(merged[0].averageHeartrate, 145)
  assert.equal(merged[0].averageWatts, 200) // merged from TP
})