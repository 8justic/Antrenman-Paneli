import { toDateKey } from './trainingAnalysis.js'

const CURRENT_WINDOW_DAYS = 7
const BASELINE_WINDOW_DAYS = 28
const MIN_CURRENT_DAYS = 4
const MIN_BASELINE_DAYS = 10

function shiftDateKey(dateKey, days) {
  const date = new Date(`${dateKey}T00:00:00`)
  date.setDate(date.getDate() + days)
  return toDateKey(date)
}

function numberOrNull(value) {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null
}

function round(value, digits = 2) {
  if (!Number.isFinite(value)) return null
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

function average(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null
}

function standardDeviation(values) {
  const mean = average(values)
  if (mean === null || values.length < 2) return null
  const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length
  return Math.sqrt(variance)
}

function getHrvRecord(record) {
  const date = toDateKey(record?.date || record?.id)
  const source = numberOrNull(record?.hrvSDNN) !== null ? 'hrvSDNN' : 'hrv'
  const value = numberOrNull(record?.[source])
  return date && value !== null ? { date, value, source } : null
}

export function buildHrvBaseline(wellnessData = []) {
  const records = (Array.isArray(wellnessData) ? wellnessData : [])
    .map(getHrvRecord)
    .filter(Boolean)
    .sort((a, b) => a.date.localeCompare(b.date))

  if (!records.length) {
    return {
      status: 'insufficient',
      source: null,
      latestDate: null,
      currentMean: null,
      baselineMean: null,
      changePercent: null,
      swc: null,
      currentCount: 0,
      baselineCount: 0,
      detail: 'HRV kaydı bulunamadı.',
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
    source: latest.source,
    latestDate: latest.date,
    currentCount,
    baselineCount,
  }

  if (currentCount < MIN_CURRENT_DAYS || baselineCount < MIN_BASELINE_DAYS) {
    return {
      ...baseResult,
      status: 'insufficient',
      currentMean: null,
      baselineMean: null,
      changePercent: null,
      swc: null,
      detail: `HRV tabanı için en az ${MIN_CURRENT_DAYS} güncel ve ${MIN_BASELINE_DAYS} geçmiş ölçüm gerekir; şu an ${currentCount} güncel, ${baselineCount} geçmiş ölçüm var.`,
    }
  }

  const currentLogs = currentValues.map(Math.log)
  const baselineLogs = baselineValues.map(Math.log)
  const currentLogMean = average(currentLogs)
  const baselineLogMean = average(baselineLogs)
  const baselineLogSd = standardDeviation(baselineLogs)
  const swc = baselineLogSd !== null ? baselineLogSd * 0.5 : null
  const delta = currentLogMean - baselineLogMean
  const threshold = Math.max(swc ?? 0, 1e-9)
  const status = Math.abs(delta) <= threshold
    ? 'normal'
    : delta < 0 ? 'below' : 'above'

  return {
    ...baseResult,
    status,
    currentMean: round(Math.exp(currentLogMean)),
    baselineMean: round(Math.exp(baselineLogMean)),
    changePercent: round((Math.exp(delta) - 1) * 100, 1) || 0,
    swc: round(swc),
    detail: `7 günlük ortalama ${currentCount} ölçüm, ${BASELINE_WINDOW_DAYS} günlük taban ${baselineCount} ölçüm üzerinden hesaplandı.`,
  }
}