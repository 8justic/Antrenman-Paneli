import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildActivityAnalysis,
  buildDistanceSplits,
  buildPeaks,
  buildZoneDistribution,
  normalizeHeartRateBounds,
} from '../src/utils/activityAnalysis.js'

const stream = (type, data) => ({ type, data })

test('builds heart-rate zone distribution from stream seconds', () => {
  const streams = [
    stream('time', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]),
    stream('heartrate', [110, 130, 150, 170, 190, 110, 130, 150, 170, 190]),
  ]
  const distribution = buildZoneDistribution({
    streams,
    bounds: [120, 140, 160, 180, 200],
    metric: 'heartrate',
  })

  assert.equal(distribution.source, 'stream')
  assert.equal(distribution.totalSeconds, 10)
  assert.equal(distribution.zones.length, 5)
  assert.deepEqual(distribution.zones.map(zone => zone.seconds), [2, 2, 2, 2, 2])
  assert.deepEqual(distribution.zones.map(zone => zone.percent), [20, 20, 20, 20, 20])
  assert.deepEqual(distribution.zones.map(zone => [zone.min, zone.max]), [
    [0, 120], [120, 140], [140, 160], [160, 180], [180, 200],
  ])
})

test('weights zone samples by time deltas instead of assuming one second', () => {
  const streams = [
    stream('time', [0, 1, 4, 6]),
    stream('heartrate', [110, 110, 170, 170]),
  ]
  const distribution = buildZoneDistribution({
    streams,
    bounds: [120, 200],
    metric: 'heartrate',
  })

  assert.equal(distribution.totalSeconds, 8)
  assert.deepEqual(distribution.zones.map(zone => zone.seconds), [4, 4])
})

test('keeps values above the highest zone in the last zone', () => {
  const streams = [
    stream('time', [0, 1, 2]),
    stream('heartrate', [100, 210, 215]),
  ]
  const distribution = buildZoneDistribution({
    streams,
    bounds: [120, 140, 160, 180, 200],
    metric: 'heartrate',
  })

  assert.equal(distribution.zones.at(-1).seconds, 2)
})

test('buildZoneDistribution with unknown metric returns empty', () => {
  const result = buildZoneDistribution({
    streams: [stream('watts', [100, 200, 300])],
    bounds: [100, 200, 300],
    metric: 'power',
  })
  assert.deepEqual(result, { metric: 'power', totalSeconds: 0, zones: [], source: 'none' })
})

test('computes best average peaks over fixed durations', () => {
  const streams = [
    stream('time', [0, 1, 2, 3, 4, 5]),
    stream('heartrate', [100, 110, 120, 130, 140, 150]),
    stream('watts', [200, 300, 400, 100]),
    stream('velocity_smooth', [2, 3, 4, 5]),
  ]
  const peaks = buildPeaks({ streams, durations: [2, 3] })

  assert.equal(peaks.heartrate.find(peak => peak.duration === 2).value, 145)
  assert.equal(peaks.heartrate.find(peak => peak.duration === 3).value, 140)
  assert.equal('watts' in peaks, false)
  const speedPeak = peaks.velocity_smooth.find(peak => peak.duration === 2)
  assert.equal(speedPeak.value, 4.5)
  assert.equal(Math.round(speedPeak.paceSecondsPerKm), 222)
})

test('returns null peaks when the stream is shorter than the duration', () => {
  const peaks = buildPeaks({
    streams: [stream('heartrate', [100, 110])],
    durations: [5],
  })

  assert.equal(peaks.heartrate[0].duration, 5)
  assert.equal(peaks.heartrate[0].value, null)
})

test('builds full and partial kilometre splits with pace and heart rate', () => {
  const streams = [
    stream('distance', [0, 250, 500, 750, 1000, 1250, 1500, 1750, 2000]),
    stream('time', [0, 60, 120, 180, 240, 300, 360, 420, 480]),
    stream('heartrate', [140, 141, 142, 143, 144, 145, 146, 147, 148]),
  ]
  const splits = buildDistanceSplits({ streams, splitMeters: 1000 })

  assert.equal(splits.length, 2)
  assert.deepEqual(splits.map(split => split.distanceMeters), [1000, 1000])
  assert.deepEqual(splits.map(split => split.durationSeconds), [240, 240])
  assert.deepEqual(splits.map(split => split.paceSecondsPerKm), [240, 240])
  assert.equal(splits[0].averageHeartRate > 140, true)
})

test('adds a partial final split and interpolates exact boundaries', () => {
  const streams = [
    stream('distance', [0, 400, 800, 1200, 1600, 2000, 2400]),
    stream('time', [0, 120, 240, 360, 480, 600, 720]),
  ]
  const splits = buildDistanceSplits({ streams, splitMeters: 1000 })

  assert.equal(splits.length, 3)
  assert.equal(splits[2].distanceMeters, 400)
  assert.equal(splits[2].durationSeconds, 120)
  assert.equal(splits[2].paceSecondsPerKm, 300)
})

test('returns no splits when distance or time streams are missing', () => {
  assert.deepEqual(buildDistanceSplits({ streams: [] }), [])
  assert.deepEqual(buildDistanceSplits({
    streams: [stream('distance', [0, 1000])],
  }), [])
})

test('normalizes heart-rate zone boundaries without inventing values', () => {
  assert.deepEqual(normalizeHeartRateBounds({ icu_hr_zones: [120, 140, 160] }), [120, 140, 160])
  assert.deepEqual(normalizeHeartRateBounds({}), [])
})

test('builds a complete activity analysis and reports unavailable streams', () => {
  const analysis = buildActivityAnalysis({
    activityId: 'i100',
    activity: {
      icu_hr_zones: [120, 140, 160, 180, 200],
      icu_power_zones: [55, 75, 90, 105, 120, 150, 200],
      icu_ftp: 200,
    },
    streams: [
      stream('time', [0, 1, 2, 3]),
      stream('distance', [0, 300, 700, 1000]),
      stream('heartrate', [110, 130, 170, 190]),
      stream('watts', [100, 200, 300, 400]),
      stream('velocity_smooth', [2, 2.5, 3, 3.5]),
      stream('altitude', [10, 12, 11, 15]),
    ],
  })

  assert.equal(analysis.activityId, 'i100')
  assert.deepEqual(analysis.available, {
    time: true,
    heartrate: true,
    distance: true,
    velocity: true,
    altitude: true,
  })
  assert.equal('power' in analysis.available, false)
  assert.equal(analysis.zones.heartrate.zones.length, 5)
  assert.equal('power' in analysis.zones, false)
  assert.equal(analysis.splits.length, 1)
  assert.equal(analysis.peaks.heartrate.length > 0, true)
  assert.equal('watts' in analysis.peaks, false)
})

test('does not fabricate zones or splits when streams and bounds are absent', () => {
  const analysis = buildActivityAnalysis({ activityId: 'i101', activity: {}, streams: [] })

  assert.deepEqual(analysis.available, {
    time: false,
    heartrate: false,
    distance: false,
    velocity: false,
    altitude: false,
  })
  assert.equal('power' in analysis.available, false)
  assert.deepEqual(analysis.zones.heartrate.zones, [])
  assert.equal('power' in analysis.zones, false)
  assert.deepEqual(analysis.splits, [])
  assert.deepEqual(analysis.peaks.heartrate.map(peak => peak.value), [null, null, null, null, null])
  assert.equal('watts' in analysis.peaks, false)
})