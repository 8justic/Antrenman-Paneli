import test from 'node:test'
import assert from 'node:assert/strict'
import { createActivityAnalysisPayload, createActivityIntervalsPayload, createDashboardPayload, getHistoryParams } from '../server/dashboardData.js'
import { formatRecordValue, getFitnessTrendInsight, getWeeklyActivityInsight, paginateRecords } from '../src/utils/dashboardView.js'
import { getActivityCoachContext } from '../src/utils/wellnessCoach.js'
import { getActivityTagKey, parseActivityTags } from '../src/utils/activityTags.js'
import { derivePaceWorkSplits, formatPacePerKm, formatSplitDuration, getRepeatedDistanceLabel, getWorkSplits } from '../src/utils/activityIntervals.js'

test('builds a full-history query range ending on the requested date', () => {
  assert.deepEqual(getHistoryParams(new Date('2026-10-29T20:00:00.000Z')), {
    oldest: '2000-01-01',
    newest: '2026-10-29',
  })
})

test('preserves all source records and derives fitness from wellness rows', () => {
  const activities = [{ id: 1 }, { id: 2 }]
  const wellness = [
    { id: '2026-10-28', ctl: 30, hrv: 55 },
    { id: '2026-10-27', tsb: 2 },
    { id: '2026-10-26', steps: 8000 },
  ]
  const fetchedAt = '2026-10-29T20:00:00.000Z'

  assert.deepEqual(createDashboardPayload({
    athlete: { id: 'athlete-1', name: 'Runner' },
    activities,
    wellness,
    fetchedAt,
  }), {
    athlete: { name: 'Runner' },
    activities,
    wellness,
    fitness: [wellness[0], wellness[1]],
    fetchedAt,
  })
})

test('limits the athlete fields sent to the browser to the display name', () => {
  const payload = createDashboardPayload({
    athlete: { id: 'athlete-1', name: 'Runner', email: 'private@example.test', icu_api_key: 'secret', settings: { private: true } },
    activities: [],
    wellness: [],
    fetchedAt: '2026-10-29T20:00:00.000Z',
  })

  assert.deepEqual(payload.athlete, { name: 'Runner' })
})

test('rejects malformed Intervals.icu collection responses', () => {
  assert.throws(() => createDashboardPayload({
    athlete: { id: 'athlete-1' },
    activities: null,
    wellness: [],
    fetchedAt: '2026-10-29T20:00:00.000Z',
  }), /activities/)
  assert.throws(() => createDashboardPayload({
    athlete: { id: 'athlete-1' },
    activities: [],
    wellness: null,
    fetchedAt: '2026-10-29T20:00:00.000Z',
  }), /wellness/)
})

test('paginates without dropping records and clamps requested pages', () => {
  const records = Array.from({ length: 41 }, (_, index) => ({ id: index }))

  assert.deepEqual(paginateRecords(records, 3, 20), {
    items: [{ id: 40 }],
    page: 3,
    pageCount: 3,
    total: 41,
  })
  assert.equal(paginateRecords(records, 99, 20).page, 3)
  assert.deepEqual(paginateRecords([], 1, 20), {
    items: [],
    page: 1,
    pageCount: 0,
    total: 0,
  })
  assert.equal(records.length, 41)
})

test('formats missing and nested record values for inspection', () => {
  assert.equal(formatRecordValue(null), '—')
  assert.equal(formatRecordValue(''), '—')
  assert.equal(formatRecordValue(12), '12')
  assert.equal(formatRecordValue({ power: [100, 120] }), '{"power":[100,120]}')
})

test('compares valid activity distance across consecutive weeks', () => {
  const now = new Date('2026-10-29T12:00:00.000Z')
  const insight = getWeeklyActivityInsight([
    { start_date: '2026-10-28T08:00:00.000Z', distance: 5000 },
    { start_date: '2026-10-25T08:00:00.000Z', distance: 3000 },
    { start_date: '2026-10-20T08:00:00.000Z', distance: 4000 },
  ], now)

  assert.equal(insight, 'Etkinlik mesafesi son 7 günde 8,0 km; önceki 7 günde 4,0 km (+100%).')
})

test('reports insufficient activity data without fabricating a comparison', () => {
  assert.equal(
    getWeeklyActivityInsight([{ start_date: 'invalid', distance: 5000 }], new Date('2026-10-29T12:00:00.000Z')),
    'Haftalık karşılaştırma için yeterli etkinlik verisi yok.',
  )
  assert.equal(
    getWeeklyActivityInsight([
      { start_date: '2026-10-28T08:00:00.000Z', distance: null },
      { start_date: '2026-10-20T08:00:00.000Z', distance: 4000 },
    ], new Date('2026-10-29T12:00:00.000Z')),
    'Haftalık karşılaştırma için yeterli etkinlik verisi yok.',
  )
})

test('compares CTL values with an earlier fitness record and labels the date range', () => {
  const result = getFitnessTrendInsight([
    { date: '2026-10-22', ctl: 30 },
    { date: '2026-10-29', ctl: 32.5 },
  ])
  assert.equal(result.verdict, 'Kondisyonunuz iyileşiyor.')
  assert.equal(result.ctlDirection, 'improving')
  assert.equal(result.ctlDelta, 2.5)
  assert.ok(result.summary.includes('+2,5'))
  assert.ok(result.summary.includes('yükseliyor'))
})

test('reports insufficient fitness history when no earlier CTL value exists', () => {
  const result = getFitnessTrendInsight([{ date: '2026-10-29', ctl: 32.5 }])
  assert.equal(result.verdict, 'Kondisyon eğilimi yorumlanamıyor. 7 günlük başlangıç kaydı yok.')
  assert.equal(result.ctlDirection, 'stable')
  assert.equal(result.ctlDelta, null)
})

test('does not interpret missing CTL values as zero', () => {
  const result = getFitnessTrendInsight([
    { date: '2026-10-22', ctl: null },
    { date: '2026-10-29', ctl: 32.5 },
  ])
  assert.equal(result.verdict, 'Kondisyon eğilimi yorumlanamıyor. 7 günlük başlangıç kaydı yok.')
  assert.equal(result.ctlDirection, 'stable')
  assert.equal(result.ctlDelta, null)
})

test('matches an activity to same-day wellness and comments on explicit interval training', () => {
  const wellness = { id: '2026-10-29', hrvSDNN: 45, sleepSecs: 25200, irrelevantPrivateField: 'omit' }
  const wellnessHistory = [
    wellness,
    { id: '2026-10-28', hrvSDNN: 50, sleepSecs: 28800 },
    { id: '2026-10-27', hrvSDNN: 50, sleepSecs: 28800 },
    { id: '2026-10-26', hrvSDNN: 50, sleepSecs: 28800 },
  ]
  const activities = [
    { id: 1, name: 'Intervals 6x800m', type: 'Run', start_date_local: '2026-10-29T13:00:00', start_date: '2026-10-28T22:00:00Z' },
    { id: 2, name: 'Easy Run', type: 'Run', start_date_local: '2026-10-28T08:00:00' },
  ]
  const result = getActivityCoachContext(activities[0], activities, wellnessHistory)

  assert.equal(result.workoutType, 'interval')
  assert.deepEqual(result.recoveryMetrics.map(metric => metric.key), ['sleepSecs', 'hrvSDNN'])
  assert.match(result.comment, /interval/i)
  assert.match(result.comment, /HRV.*%10/)
  assert.doesNotMatch(JSON.stringify(result.recoveryMetrics), /irrelevantPrivateField/)
})

test('lets a selected activity tag override automatic classification for the coach note', () => {
  const result = getActivityCoachContext(
    { id: 'tagged-run', name: 'Lunch Koşu', type: 'Run', start_date_local: '2026-10-29T08:00:00' },
    [],
    [],
    'interval',
  )

  assert.equal(result.workoutType, 'interval')
  assert.match(result.comment, /interval olarak etiketlendi/i)
  assert.doesNotMatch(result.comment, /hız değişimli çalışma olarak sınıflandırıldı/i)
})

test('parses persisted activity tags and rejects invalid stored values', () => {
  assert.deepEqual(parseActivityTags('{"run-1":"easy"}'), { 'run-1': 'easy' })
  assert.deepEqual(parseActivityTags(null), {})
  assert.throws(() => parseActivityTags('{"run-1":"unknown"}'), /geçersiz değer/)
  assert.throws(() => parseActivityTags('[]'), /geçersiz biçimde/)
  assert.equal(getActivityTagKey({ id: 12 }), '12')
  assert.equal(getActivityTagKey({ name: 'Morning Run', start_date_local: '2026-10-29' }), '2026-10-29|Morning Run|')
})

test('sanitizes activity lap data to work durations, distance, and heart rate', () => {
  const result = createActivityIntervalsPayload({
    activityId: 'i123',
    intervalData: {
      id: 'i123',
      icu_intervals: [
        { type: 'WORK', distance: 401.4, moving_time: 94, elapsed_time: 96, average_heartrate: 170, private_field: 'omit' },
        { type: 'RECOVERY', distance: 120, moving_time: 65, average_heartrate: 140 },
        { type: 'WORK', distance: 398.2, moving_time: 91, average_heartrate: 172 },
      ],
      private_field: 'omit',
    },
  })

  assert.deepEqual(result, {
    activityId: 'i123',
    source: 'recorded',
    intervals: [
      { type: 'WORK', distance: 401.4, movingTime: 94, elapsedTime: 96, averageHeartRate: 170 },
      { type: 'RECOVERY', distance: 120, movingTime: 65, elapsedTime: null, averageHeartRate: 140 },
      { type: 'WORK', distance: 398.2, movingTime: 91, elapsedTime: null, averageHeartRate: 172 },
    ],
  })
  assert.throws(() => createActivityIntervalsPayload({ activityId: 'i123', intervalData: {} }), /interval array/)
})

test('extracts work split durations and summarizes repeated distance accurately', () => {
  const splits = getWorkSplits({
    intervals: [
      { type: 'WORK', distance: 398.2, movingTime: 91, averageHeartRate: 172 },
      { type: 'RECOVERY', distance: 120, movingTime: 65 },
      { type: 'WORK', distance: 401.4, movingTime: 94, elapsedTime: 96, averageHeartRate: 170 },
      { type: 'WORK', distance: null, elapsedTime: 96 },
    ],
  })

  assert.deepEqual(splits, [
    { distance: 398.2, duration: 91, averageHeartRate: 172 },
    { distance: 401.4, duration: 94, averageHeartRate: 170 },
    { distance: null, duration: 96, averageHeartRate: null },
  ])
  assert.equal(getRepeatedDistanceLabel(splits.slice(0, 2)), '2 × ~400 m')
  assert.equal(getRepeatedDistanceLabel([{ distance: 400 }, { distance: 800 }]), '')
  assert.equal(formatSplitDuration(94), '1:34')
  assert.equal(formatSplitDuration(3661), '1:01:01')
  assert.equal(formatPacePerKm(400, 94), '3:55/km')
  assert.equal(formatPacePerKm(null, 94), '—')
})

test('derives repeated work splits from pace changes when lap data is missing', () => {
  const times = []
  const speeds = []
  const heartRates = []
  let elapsed = 0
  for (let repetition = 0; repetition < 8; repetition += 1) {
    for (let sample = 0; sample < 20; sample += 1) {
      times.push(elapsed)
      speeds.push(3.9)
      heartRates.push(160 + repetition)
      elapsed += 5
    }
    for (let sample = 0; sample < 12; sample += 1) {
      times.push(elapsed)
      speeds.push(2.1)
      heartRates.push(150)
      elapsed += 5
    }
  }
  const splits = derivePaceWorkSplits([
    { type: 'time', data: times },
    { type: 'velocity_smooth', data: speeds },
    { type: 'heartrate', data: heartRates },
  ])
  const payload = createActivityIntervalsPayload({
    activityId: 'i123',
    intervalData: { icu_intervals: [{ type: 'UNKNOWN' }] },
    streams: [
      { type: 'time', data: times },
      { type: 'velocity_smooth', data: speeds },
      { type: 'heartrate', data: heartRates },
    ],
  })

  assert.equal(splits.length, 8)
  assert.equal(getRepeatedDistanceLabel(splits), '8 × ~400 m')
  assert.equal(splits[0].movingTime, 95)
  assert.equal(splits[0].averageHeartRate, 160)
  assert.equal(payload.source, 'pace-estimate')
  assert.equal(payload.intervals.length, 8)
})

test('does not infer pace repetitions from steady-paced runs', () => {
  const result = derivePaceWorkSplits([
    { type: 'time', data: Array.from({ length: 60 }, (_, index) => index * 5) },
    { type: 'velocity_smooth', data: Array.from({ length: 60 }, (_, index) => 2.8 + (index % 2) * 0.1) },
  ])

  assert.deepEqual(result, [])
})

test('classifies low-zone runs as easy and unusually long runs against recent history', () => {
  const easy = getActivityCoachContext(
    { id: 'easy', type: 'Run', name: 'Morning Run', start_date_local: '2026-10-29T08:00:00', icu_hr_zone_times: [80, 10, 5, 3, 1, 1, 0] },
    [],
    [],
  )
  assert.equal(easy.workoutType, 'easy')

  const longActivities = [
    { id: 'today', type: 'Run', name: 'Morning Run', start_date_local: '2026-10-29T08:00:00', distance: 10000 },
    ...[7000, 6000, 6000, 5000].map((distance, index) => ({
        id: `prior-${index}`,
        type: 'Run',
        start_date_local: `2026-10-${String(28 - index).padStart(2, '0')}T08:00:00`,
        distance,
      })),
  ]
  const long = getActivityCoachContext(longActivities[0], longActivities, [])
  assert.equal(long.workoutType, 'long')
  assert.match(long.comment, /son dönemdeki koşularından belirgin uzun/)
})

test('does not guess workout type from average pace or heart rate alone', () => {
  const result = getActivityCoachContext(
    {
      name: 'Morning Run',
      type: 'Run',
      start_date_local: '2026-10-29T08:00:00',
      average_heartrate: 180,
      average_speed: 5,
    },
    [],
    [],
  )

  assert.equal(result.workoutType, 'unknown')
  assert.match(result.comment, /ayırt edilemiyor/i)
})

test('does not label non-running activities easy solely from low heart-rate zones', () => {
  const result = getActivityCoachContext({
    name: 'Night Antrenman',
    type: 'Workout',
    start_date_local: '2026-10-29T08:00:00',
    icu_hr_zone_times: [80, 10, 5, 3, 1, 1, 0],
  }, [], [])

  assert.equal(result.workoutType, 'unknown')
})

test('uses structured interval summaries to identify interval workouts', () => {
  const result = getActivityCoachContext(
    {
      type: 'Run',
      name: 'Training',
      start_date_local: '2026-10-29T08:00:00',
      interval_summary: { intervals: [{ duration: 300 }, { duration: 300 }, { duration: 300 }] },
      icu_hr_zone_times: [60, 30, 10, 0, 0, 0, 0],
    },
    [],
    [],
  )

  assert.equal(result.workoutType, 'interval')
  assert.equal(result.intervalCount, 3)
  assert.match(result.heartRateZones, /Z1 %60/)
})

test('reports activities without same-day wellness without making up recovery data', () => {
  const result = getActivityCoachContext(
    { id: 1, name: 'Intervals 5x1km', type: 'Run', start_date_local: '2026-10-29T08:00:00' },
    [],
    [],
  )

  assert.equal(result.wellness, null)
  assert.equal(result.workoutType, 'interval')
  assert.match(result.comment, /wellness ölçümü eşleşmedi/i)
})

test('sanitizes the activity analysis payload to display fields', () => {
  const payload = createActivityAnalysisPayload({
    activityId: 'i100',
    activity: {
      id: 'i100',
      name: `${'Uzun koşu '.repeat(40)}`,
      type: 'Run',
      start_date_local: '2026-10-29T08:00:00',
      distance: 5000,
      moving_time: 1500,
      icu_hr_zones: [120, 140, 160, 180, 200],
      icu_api_key: 'must-not-leak',
      private_note: 'must-not-leak',
    },
    streams: [
      { type: 'time', data: [0, 1, 2, 3, 4] },
      { type: 'distance', data: [0, 250, 500, 750, 1000] },
      { type: 'heartrate', data: [110, 130, 150, 170, 190] },
      { type: 'watts', data: [100, 200, 300, 400, 500] },
      { type: 'velocity_smooth', data: [2, 2.5, 3, 3.5, 4] },
    ],
  })

  assert.deepEqual(payload.activity, {
    id: 'i100',
    name: payload.activity.name,
    type: 'Run',
    startDate: '2026-10-29T08:00:00',
    distance: 5000,
    movingTime: 1500,
  })
  assert.equal(payload.activity.name.length, 200)
  assert.equal(JSON.stringify(payload).includes('must-not-leak'), false)
  assert.equal(payload.zones.heartrate.zones.length, 5)
  assert.equal('power' in payload.zones, false)
  assert.equal(payload.splits.length, 1)
  assert.equal(payload.peaks.heartrate.length, 5)
  assert.equal('watts' in payload.peaks, false)
})

test('rejects malformed analysis inputs and keeps empty streams explicit', () => {
  assert.throws(() => createActivityAnalysisPayload({
    activityId: 'bad-id',
    activity: {},
    streams: [],
  }), /kimliği/i)
  assert.throws(() => createActivityAnalysisPayload({
    activityId: 'i100',
    activity: null,
    streams: [],
  }), /activity/i)
  assert.throws(() => createActivityAnalysisPayload({
    activityId: 'i100',
    activity: {},
    streams: {},
  }), /streams/i)

  const empty = createActivityAnalysisPayload({
    activityId: 'i100',
    activity: { id: 'i100' },
    streams: [],
  })
  assert.deepEqual(empty.available, {
    time: false,
    heartrate: false,
    distance: false,
    velocity: false,
    altitude: false,
  })
  assert.equal('power' in empty.available, false)
  assert.deepEqual(empty.zones.heartrate.zones, [])
  assert.equal('power' in empty.zones, false)
  assert.deepEqual(empty.splits, [])
})
