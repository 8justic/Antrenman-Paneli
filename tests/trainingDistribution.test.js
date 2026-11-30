import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildTrainingDistribution,
  classifySession,
  getHrZoneSplit,
} from '../src/utils/trainingDistribution.js'

// 15 Kasım 2026 Pazar → takvim haftası Pazartesi 9 Kasım'da başlar.
const testNow = new Date('2026-11-15T12:00:00')

function activity(overrides = {}) {
  return {
    id: overrides.id || `a-${Math.random()}`,
    start_date_local: '2026-11-10T08:00:00',
    type: 'Run',
    name: 'Koşu',
    distance: 10000,
    moving_time: 3600,
    ...overrides,
  }
}

describe('trainingDistribution utilities', () => {
  it('splits HR zone seconds into low, moderate and high intensity', () => {
    const split = getHrZoneSplit({ icu_hr_zone_times: [2700, 900, 600, 300, 0] })
    assert.deepEqual(split, { low: 3600, moderate: 600, high: 300, total: 4500 })
  })

  it('returns no zone split for malformed or empty zone data', () => {
    assert.equal(getHrZoneSplit({}), null)
    assert.equal(getHrZoneSplit({ icu_hr_zone_times: [0, 0, 0] }), null)
    assert.equal(getHrZoneSplit({ icu_hr_zone_times: 'invalid' }), null)
  })

  it('classifies sessions from the selected tag first', () => {
    const session = classifySession(activity({ name: 'Easy Run' }), 'interval')
    assert.equal(session.type, 'interval')
    assert.equal(session.bucket, 'high')
    assert.equal(session.evidence, 'etiket')
  })

  it('classifies sessions from the activity name', () => {
    assert.equal(classifySession(activity({ name: '6x400m Intervals' })).type, 'interval')
    assert.equal(classifySession(activity({ name: 'Tempo Run' })).type, 'tempo')
    assert.equal(classifySession(activity({ name: 'Easy Run' })).type, 'easy')
    assert.equal(classifySession(activity({ name: 'Long Run' })).type, 'long')
    assert.equal(classifySession(activity({ name: 'Recovery Jog' })).type, 'recovery')
    assert.equal(classifySession(activity({ name: 'Gym Strength' })).type, 'strength')
  })

  it('classifies sessions from HR zones when the name is neutral', () => {
    const session = classifySession(activity({
      name: 'Sabah koşusu',
      icu_hr_zone_times: [3000, 900, 300, 0, 0],
    }))
    assert.equal(session.type, 'easy')
    assert.equal(session.bucket, 'low')
    assert.equal(session.evidence, 'nabız bölgeleri')
  })

  it('keeps unknown sessions out of the intensity buckets', () => {
    const session = classifySession(activity({ name: 'Sabah aktivitesi', type: 'Run' }))
    assert.equal(session.type, 'unknown')
    assert.equal(session.bucket, 'unknown')
  })

  it('uses zone times for the distribution when available', () => {
    const distribution = buildTrainingDistribution({
      activities: [
        activity({ id: 'z1', icu_hr_zone_times: [2700, 900, 600, 300, 0] }),
      ],
      now: testNow,
    })
    assert.equal(distribution.totals.lowSec, 3600)
    assert.equal(distribution.totals.moderateSec, 600)
    assert.equal(distribution.totals.highSec, 300)
    assert.equal(distribution.totals.totalSec, 4500)
    assert.equal(distribution.coverage.zoneDataActivities, 1)
    assert.equal(distribution.coverage.basis, 'zones')
  })

  it('falls back to session duration when zones are missing', () => {
    const distribution = buildTrainingDistribution({
      activities: [
        activity({ id: 'easy', name: 'Easy Run', moving_time: 3600 }),
        activity({ id: 'int', name: 'Intervals', moving_time: 1800 }),
      ],
      now: testNow,
    })
    assert.equal(distribution.totals.lowSec, 3600)
    assert.equal(distribution.totals.highSec, 1800)
    assert.equal(distribution.coverage.basis, 'session-estimate')
  })

  it('applies activity tags to the distribution', () => {
    const tagged = activity({ id: 'tagged', name: 'Easy Run', moving_time: 3600 })
    const distribution = buildTrainingDistribution({
      activities: [tagged],
      tags: { tagged: 'interval' },
      now: testNow,
    })
    assert.equal(distribution.totals.highSec, 3600)
    assert.equal(distribution.totals.lowSec, 0)
    assert.equal(distribution.bucketSessions.high, 1)
  })

  it('marks a mostly low-intensity load as polarized', () => {
    const dates = ['2026-10-06', '2026-10-13', '2026-10-20', '2026-10-27', '2026-11-03', '2026-11-10']
    const activities = dates.map((date, index) => activity({
      id: `low-${index}`,
      name: 'Easy Run',
      start_date_local: `${date}T08:00:00`,
      moving_time: 3600,
    }))
    const distribution = buildTrainingDistribution({ activities, now: testNow })
    assert.equal(distribution.polarization.verdict, 'polarized')
    assert.equal(distribution.polarization.lowPct, 100)
  })

  it('flags a mostly high-intensity load as too hard', () => {
    const distribution = buildTrainingDistribution({
      activities: [
        activity({ id: 'i1', name: 'Intervals', moving_time: 3600 }),
        activity({ id: 'i2', name: 'Intervals', moving_time: 3600 }),
      ],
      now: testNow,
    })
    assert.equal(distribution.polarization.verdict, 'too_hard')
    assert.equal(distribution.polarization.highPct, 100)
  })

  it('reports a balanced distribution between 60 and 75 percent low intensity', () => {
    const distribution = buildTrainingDistribution({
      activities: [
        activity({ id: 'low', name: 'Easy Run', moving_time: 7200 }),
        activity({ id: 'tempo', name: 'Tempo Run', moving_time: 1800 }),
        activity({ id: 'int', name: 'Intervals', moving_time: 900 }),
      ],
      now: testNow,
    })
    assert.equal(distribution.polarization.verdict, 'balanced')
    assert.equal(Math.round(distribution.polarization.lowPct), 73)
  })

  it('excludes strength sessions from intensity percentages but counts them', () => {
    const distribution = buildTrainingDistribution({
      activities: [
        activity({ id: 'run', name: 'Easy Run', moving_time: 3600 }),
        activity({ id: 'gym', name: 'Gym Strength', moving_time: 2700, type: 'WeightTraining' }),
      ],
      now: testNow,
    })
    assert.equal(distribution.totals.lowSec, 3600)
    assert.equal(distribution.totals.strengthSec, 2700)
    assert.equal(distribution.bucketSessions.strength, 1)
    assert.equal(distribution.totals.sessions, 2)
  })

  it('buckets activities into the last six calendar weeks and excludes out-of-range rows', () => {
    const distribution = buildTrainingDistribution({
      activities: [
        activity({ id: 'current', start_date_local: '2026-11-10T08:00:00', name: 'Easy Run' }),
        activity({ id: 'oldest', start_date_local: '2026-10-06T08:00:00', name: 'Easy Run' }),
        activity({ id: 'before-period', start_date_local: '2026-10-04T08:00:00', name: 'Easy Run' }),
        activity({ id: 'future', start_date_local: '2026-11-16T08:00:00', name: 'Easy Run' }),
      ],
      now: testNow,
    })
    assert.equal(distribution.period.weekCount, 6)
    assert.equal(distribution.period.startKey, '2026-10-05')
    assert.equal(distribution.totals.sessions, 2)
    const totalSessions = distribution.weeks.reduce((sum, week) => sum + week.sessions, 0)
    assert.equal(totalSessions, 2)
    assert.equal(distribution.weeks[0].startKey, '2026-10-05')
    assert.equal(distribution.weeks.at(-1).startKey, '2026-11-09')
  })

  it('builds a session type mix with percentages', () => {
    const distribution = buildTrainingDistribution({
      activities: [
        activity({ id: 'e1', name: 'Easy Run' }),
        activity({ id: 'e2', name: 'Easy Run' }),
        activity({ id: 'i1', name: 'Intervals' }),
      ],
      now: testNow,
    })
    const easy = distribution.sessionMix.find(item => item.type === 'easy')
    const interval = distribution.sessionMix.find(item => item.type === 'interval')
    assert.equal(easy.count, 2)
    assert.equal(Math.round(easy.sharePct), 67)
    assert.equal(interval.count, 1)
  })

  it('reports insufficient data without fabricating a distribution', () => {
    const empty = buildTrainingDistribution({ activities: [], now: testNow })
    assert.equal(empty.polarization.verdict, 'insufficient')
    assert.equal(empty.totals.totalSec, 0)
    assert.equal(empty.coverage.basis, 'none')

    const noDuration = buildTrainingDistribution({
      activities: [activity({ id: 'no-data', name: 'Sabah aktivitesi', moving_time: undefined, elapsed_time: undefined })],
      now: testNow,
    })
    assert.equal(noDuration.polarization.verdict, 'insufficient')
    assert.equal(noDuration.coverage.unclassifiedActivities, 1)
  })

  it('handles malformed activity rows without throwing', () => {
    const distribution = buildTrainingDistribution({
      activities: [null, undefined, {}, { start_date_local: 'not-a-date' }, 'invalid'],
      now: testNow,
    })
    assert.equal(distribution.totals.sessions, 0)
    assert.equal(distribution.polarization.verdict, 'insufficient')
  })
})