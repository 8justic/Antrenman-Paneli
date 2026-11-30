import { toDateKey } from './trainingAnalysis.js'

const CURRENT_WINDOW_DAYS = 7
const BASELINE_WINDOW_DAYS = 28
const MIN_CURRENT_NIGHTS = 4
const MIN_BASELINE_NIGHTS = 10
const COMPARISON_BAND_MINUTES = 30
const GENERAL_SHORT_SLEEP_HOURS = 7

function numberOrNull(value) {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null
}

function round(value, digits = 1) {
  if (!Number.isFinite(value)) return null
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

function average(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null
}

function shiftDateKey(dateKey, days) {
  const date = new Date(`${dateKey}T00:00:00`)
  date.setDate(date.getDate() + days)
  return toDateKey(date)
}

function getSleepRecord(record) {
  const date = toDateKey(record?.date || record?.id)
  const value = numberOrNull(record?.sleepSecs)
  return date && value !== null ? { date, value } : null
}

export function buildSleepBaseline(wellnessData = []) {
  const records = (Array.isArray(wellnessData) ? wellnessData : [])
    .map(getSleepRecord)
    .filter(Boolean)
    .sort((a, b) => a.date.localeCompare(b.date))

  if (!records.length) {
    return {
      status: 'insufficient',
      latestDate: null,
      currentMeanHours: null,
      baselineMeanHours: null,
      differenceMinutes: null,
      currentCount: 0,
      baselineCount: 0,
      belowSevenHours: null,
      detail: 'Uyku süresi kaydı bulunamadı.',
    }
  }

  const latest = records.at(-1)
  const currentStartKey = shiftDateKey(latest.date, -(CURRENT_WINDOW_DAYS - 1))
  const baselineStartKey = shiftDateKey(latest.date, -(BASELINE_WINDOW_DAYS + CURRENT_WINDOW_DAYS - 1))
  const baselineEndKey = shiftDateKey(latest.date, -CURRENT_WINDOW_DAYS)

  const currentValues = records
    .filter(record => record.date >= currentStartKey && record.date <= latest.date)
    .map(record => record.value)
  const baselineValues = records
    .filter(record => record.date >= baselineStartKey && record.date <= baselineEndKey)
    .map(record => record.value)

  const currentCount = currentValues.length
  const baselineCount = baselineValues.length
  const baseResult = {
    latestDate: latest.date,
    currentCount,
    baselineCount,
  }

  if (currentCount < MIN_CURRENT_NIGHTS || baselineCount < MIN_BASELINE_NIGHTS) {
    return {
      ...baseResult,
      status: 'insufficient',
      currentMeanHours: null,
      baselineMeanHours: null,
      differenceMinutes: null,
      belowSevenHours: null,
      detail: `Uyku tabanı için en az ${MIN_CURRENT_NIGHTS} güncel ve ${MIN_BASELINE_NIGHTS} geçmiş gece kaydı gerekir; şu an ${currentCount} güncel, ${baselineCount} geçmiş kayıt var.`,
    }
  }

  const currentMeanSeconds = average(currentValues)
  const baselineMeanSeconds = average(baselineValues)
  const differenceMinutes = (currentMeanSeconds - baselineMeanSeconds) / 60
  const status = Math.abs(differenceMinutes) <= COMPARISON_BAND_MINUTES
    ? 'in-range'
    : differenceMinutes < 0 ? 'short' : 'long'
  const currentMeanHours = currentMeanSeconds / 3600
  const differenceLabel = Math.abs(Math.round(differenceMinutes))

  return {
    ...baseResult,
    status,
    currentMeanHours: round(currentMeanHours),
    baselineMeanHours: round(baselineMeanSeconds / 3600),
    differenceMinutes: round(differenceMinutes),
    belowSevenHours: currentMeanHours < GENERAL_SHORT_SLEEP_HOURS,
    detail: status === 'in-range'
      ? `7 günlük uyku ortalaması kişisel ${BASELINE_WINDOW_DAYS} günlük tabanla benzer (±${COMPARISON_BAND_MINUTES} dk bandı).`
      : `7 günlük uyku ortalaması kişisel ${BASELINE_WINDOW_DAYS} günlük tabanın ${differenceLabel} dk ${status === 'short' ? 'altında' : 'üzerinde'}.`,
  }
}