import { toDateKey } from './trainingAnalysis.js'
import { getActivityLoad } from './loadModel.js'

const WINDOW_DAYS = 28
const DAY_IN_MS = 24 * 60 * 60 * 1000
const WELLNESS_KEYS = [
  'hrv',
  'hrvSDNN',
  'restingHR',
  'resting_hr',
  'avgSleepingHR',
  'sleepSecs',
  'sleepScore',
  'sleepQuality',
  'readiness',
  'fatigue',
  'soreness',
  'stress',
  'mood',
  'steps',
  'spO2',
]

function numberOrNull(value) {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function round(value, digits = 1) {
  if (!Number.isFinite(value)) return null
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

function shiftDateKey(dateKey, days) {
  const date = new Date(`${dateKey}T00:00:00`)
  date.setDate(date.getDate() + days)
  return toDateKey(date)
}

function dayDistance(laterKey, earlierKey) {
  const later = Date.parse(`${laterKey}T00:00:00Z`)
  const earlier = Date.parse(`${earlierKey}T00:00:00Z`)
  if (!Number.isFinite(later) || !Number.isFinite(earlier)) return null
  return Math.max(0, Math.round((later - earlier) / DAY_IN_MS))
}

function hasWellnessValue(row) {
  return WELLNESS_KEYS.some(key => {
    const value = row?.[key]
    return value !== null
      && value !== undefined
      && value !== ''
      && !(typeof value === 'number' && !Number.isFinite(value))
  })
}

function hasFitnessValue(row) {
  return ['ctl', 'CTL', 'atl', 'ATL', 'tsb', 'TSB', 'vo2max', 'vo2_max', 'vo2max_estimate']
    .some(key => numberOrNull(row?.[key]) !== null)
}

function getActivityDate(activity) {
  return toDateKey(activity?.start_date_local || activity?.start_date || activity?.date)
}

function getActivityHeartRate(activity) {
  const value = numberOrNull(activity?.average_heartrate ?? activity?.averageHeartRate ?? activity?.icu_average_hr)
  return value !== null && value > 0 ? value : null
}

function freshnessFraction(days) {
  if (days === null) return 0
  if (days <= 1) return 1
  if (days <= 3) return 0.8
  if (days <= 7) return 0.55
  if (days <= 14) return 0.3
  return 0
}

function qualityLabel(score) {
  if (score >= 75) return 'iyi'
  if (score >= 50) return 'orta'
  return 'zayıf'
}

export function buildDataQuality({ activities = [], fitnessData = [], wellnessData = [], today = new Date() } = {}) {
  const endKey = toDateKey(today)
  const startKey = shiftDateKey(endKey, -(WINDOW_DAYS - 1))
  const inWindow = dateKey => dateKey && dateKey >= startKey && dateKey <= endKey

  const wellnessDates = new Set(
    (Array.isArray(wellnessData) ? wellnessData : [])
      .filter(hasWellnessValue)
      .map(row => toDateKey(row?.date || row?.id))
      .filter(inWindow),
  )
  const fitnessDates = new Set(
    (Array.isArray(fitnessData) ? fitnessData : [])
      .filter(hasFitnessValue)
      .map(row => toDateKey(row?.date || row?.id))
      .filter(inWindow),
  )
  const activityRows = (Array.isArray(activities) ? activities : [])
    .map(activity => ({
      date: getActivityDate(activity),
      hasLoad: getActivityLoad(activity) !== null,
      hasHeartRate: getActivityHeartRate(activity) !== null,
    }))
    .filter(activity => inWindow(activity.date))

  const activityDates = new Set(activityRows.map(activity => activity.date))
  const loadDates = new Set(activityRows.filter(activity => activity.hasLoad).map(activity => activity.date))
  const heartRateDates = new Set(activityRows.filter(activity => activity.hasHeartRate).map(activity => activity.date))

  const wellnessRatio = wellnessDates.size / WINDOW_DAYS
  const fitnessRatio = fitnessDates.size / WINDOW_DAYS
  const loadRatio = activityDates.size ? loadDates.size / activityDates.size : 0
  const heartRateRatio = activityDates.size ? heartRateDates.size / activityDates.size : 0

  const recordedDates = [
    ...wellnessDates,
    ...fitnessDates,
    ...activityDates,
  ].filter(Boolean).sort()
  const latestRecordDate = recordedDates.at(-1) || null
  const freshnessDays = latestRecordDate ? dayDistance(endKey, latestRecordDate) : null
  const freshness = freshnessFraction(freshnessDays)

  const score = Math.round(
    wellnessRatio * 30
    + fitnessRatio * 25
    + loadRatio * 20
    + heartRateRatio * 15
    + freshness * 10,
  )

  const checklist = [
    {
      id: 'wellness',
      label: 'Wellness kapsamı',
      weight: 30,
      ok: wellnessRatio >= 0.7,
      detail: `${wellnessDates.size}/${WINDOW_DAYS} gün kayıt`,
    },
    {
      id: 'fitness',
      label: 'Fitness serisi kapsamı',
      weight: 25,
      ok: fitnessRatio >= 0.7,
      detail: `${fitnessDates.size}/${WINDOW_DAYS} gün kayıt`,
    },
    {
      id: 'load',
      label: 'Antrenman yükü kapsamı',
      weight: 20,
      ok: activityDates.size > 0 && loadRatio >= 0.8,
      detail: activityDates.size
        ? `${loadDates.size}/${activityDates.size} etkinlik gününde yük kaydı`
        : 'Son 28 günde etkinlik kaydı yok',
    },
    {
      id: 'heart-rate',
      label: 'Nabız verisi kapsamı',
      weight: 15,
      ok: activityDates.size > 0 && heartRateRatio >= 0.6,
      detail: activityDates.size
        ? `${heartRateDates.size}/${activityDates.size} etkinlik gününde nabız kaydı`
        : 'Nabız kapsamı hesaplanamadı',
    },
    {
      id: 'freshness',
      label: 'Veri tazeliği',
      weight: 10,
      ok: freshnessDays !== null && freshnessDays <= 3,
      detail: freshnessDays === null
        ? 'Kayıt bulunamadı'
        : `Son kayıt ${freshnessDays === 0 ? 'bugün' : `${freshnessDays} gün önce`}`,
    },
  ]

  return {
    score,
    label: qualityLabel(score),
    windowDays: WINDOW_DAYS,
    windowStart: startKey,
    windowEnd: endKey,
    latestRecordDate,
    freshnessDays,
    coverage: {
      wellness: { days: wellnessDates.size, ratio: round(wellnessRatio, 2) },
      fitness: { days: fitnessDates.size, ratio: round(fitnessRatio, 2) },
      load: { activityDays: activityDates.size, days: loadDates.size, ratio: round(loadRatio, 2) },
      heartRate: { activityDays: activityDates.size, days: heartRateDates.size, ratio: round(heartRateRatio, 2) },
    },
    checklist,
    caveat: 'Veri kalitesi yalnızca kayıtların kapsamını ve tazeliğini ölçer; antrenman uygunluğu, sakatlık riski veya sağlık durumu değerlendirmesi değildir.',
  }
}