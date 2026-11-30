import { derivePaceWorkSplits } from '../src/utils/activityIntervals.js'
import { buildActivityAnalysis } from '../src/utils/activityAnalysis.js'

export function getHistoryParams(today = new Date()) {
  return {
    oldest: '2000-01-01',
    newest: today.toISOString().slice(0, 10),
  }
}

export function createDashboardPayload({ athlete, activities, wellness, fetchedAt }) {
  if (!athlete || typeof athlete !== 'object' || Array.isArray(athlete)) {
    throw new TypeError('Intervals.icu athlete response must be an object.')
  }
  if (!Array.isArray(activities)) {
    throw new TypeError('Intervals.icu activities response must be an array.')
  }
  if (!Array.isArray(wellness)) {
    throw new TypeError('Intervals.icu wellness response must be an array.')
  }

  const activityRows = activities
  const wellnessRows = wellness
  const hasFitnessValue = row => [
    row?.ctl,
    row?.CTL,
    row?.atl,
    row?.ATL,
    row?.tsb,
    row?.TSB,
    row?.vo2max,
    row?.vo2_max,
    row?.vo2max_estimate,
  ].some(value => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value)))

  return {
    athlete: { name: athlete.name || '' },
    activities: activityRows,
    wellness: wellnessRows,
    fitness: wellnessRows.filter(hasFitnessValue),
    fetchedAt,
  }
}

export function createActivityIntervalsPayload({ activityId, intervalData, streams = [] }) {
  if (!intervalData || typeof intervalData !== 'object' || Array.isArray(intervalData)) {
    throw new TypeError('Intervals.icu interval response must be an object.')
  }
  if (!Array.isArray(intervalData.icu_intervals)) {
    throw new TypeError('Intervals.icu interval response must include an interval array.')
  }

  const recordedIntervals = intervalData.icu_intervals.map(interval => ({
    type: typeof interval?.type === 'string' ? interval.type : 'UNKNOWN',
    distance: toFiniteNumber(interval?.distance),
    movingTime: toFiniteNumber(interval?.moving_time),
    elapsedTime: toFiniteNumber(interval?.elapsed_time),
    averageHeartRate: toFiniteNumber(interval?.average_heartrate),
  }))
  const recordedWorkCount = recordedIntervals.filter(interval => interval.type.toUpperCase() === 'WORK').length
  const paceIntervals = recordedWorkCount >= 2 ? [] : derivePaceWorkSplits(streams)
  const useRecordedIntervals = recordedWorkCount >= 2

  return {
    activityId,
    source: useRecordedIntervals ? 'recorded' : paceIntervals.length ? 'pace-estimate' : 'none',
    intervals: useRecordedIntervals ? recordedIntervals : paceIntervals,
  }
}

function toFiniteNumber(value) {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export function createActivityAnalysisPayload({ activityId, activity, streams } = {}) {
  if (!/^i\d+$/.test(String(activityId || ''))) {
    throw new TypeError('Etkinlik kimliği geçersiz.')
  }
  if (!activity || typeof activity !== 'object' || Array.isArray(activity)) {
    throw new TypeError('Intervals.icu activity response must be an object.')
  }
  if (!Array.isArray(streams)) {
    throw new TypeError('Intervals.icu streams response must be an array.')
  }

  return {
    ...buildActivityAnalysis({ activityId, activity, streams }),
    activity: {
      id: sanitizeText(activity.id || activityId, 64),
      name: sanitizeText(activity.name, 200),
      type: sanitizeText(activity.type, 80),
      startDate: sanitizeText(activity.start_date_local || activity.start_date || activity.date, 80),
      distance: toFiniteNumber(activity.distance),
      movingTime: toFiniteNumber(activity.moving_time ?? activity.elapsed_time),
    },
  }
}

function sanitizeText(value, maxLength) {
  if (value === null || value === undefined) return ''
  return String(value)
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .trim()
    .slice(0, maxLength)
}
