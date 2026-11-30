import test from 'node:test'
import assert from 'node:assert/strict'
import { buildActivityAnalysis, buildZoneDistribution, buildPeaks } from '../src/utils/activityAnalysis.js'

const stream = (type, data) => ({ type, data })

test('buildActivityAnalysis output has no power fields', () => {
  const analysis = buildActivityAnalysis({
    activityId: 'i100',
    activity: {
      icu_hr_zones: [120, 140, 160, 180, 200],
      icu_power_zones: [55, 75, 90, 105, 120, 150, 200],
      icu_ftp: 200,
    },
    streams: [
      stream('time', [0, 60, 120, 180, 240]),
      stream('distance', [0, 500, 1000, 1500, 2000]),
      stream('heartrate', [130, 140, 150, 160, 170]),
      stream('watts', [100, 200, 300, 250, 200]),
      stream('velocity_smooth', [3, 3.5, 4, 4.2, 4]),
      stream('altitude', [100, 105, 110, 108, 112]),
    ],
  })

  assert.deepEqual(Object.keys(analysis.available).sort(), [
    'altitude', 'distance', 'heartrate', 'time', 'velocity'
  ])
  assert.equal('power' in analysis.available, false)

  assert.deepEqual(Object.keys(analysis.zones), ['heartrate'])
  assert.equal('power' in analysis.zones, false)

  assert.deepEqual(Object.keys(analysis.peaks).sort(), ['heartrate', 'velocity_smooth'])
  assert.equal('watts' in analysis.peaks, false)
})

test('buildZoneDistribution with metric=power returns empty', () => {
  const result = buildZoneDistribution({
    streams: [stream('watts', [100, 200, 300])],
    bounds: [100, 200, 300],
    metric: 'power',
  })
  assert.deepEqual(result, { metric: 'power', totalSeconds: 0, zones: [], source: 'none' })
})

test('buildPeaks only includes heartrate and velocity_smooth', () => {
  const streams = [
    stream('time', [0, 1, 2, 3, 4, 5]),
    stream('heartrate', [100, 110, 120, 130, 140, 150]),
    stream('watts', [200, 300, 400, 100]),
    stream('velocity_smooth', [2, 3, 4, 5]),
  ]
  const peaks = buildPeaks({ streams, durations: [2, 3] })
  assert.ok('heartrate' in peaks)
  assert.ok('velocity_smooth' in peaks)
  assert.equal('watts' in peaks, false)
})