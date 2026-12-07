import { toDateKey } from './trainingAnalysis.js'

const DAY_IN_MS = 24 * 60 * 60 * 1000
const WINDOW_DAYS = 7
const RAMP_BASELINE_DAYS = 7

function shiftDateKey(dateKey, days) {
  const date = new Date(`${dateKey}T00:00:00`)
  date.setDate(date.getDate() + days)
  return toDateKey(date)
}

function dayDistance(laterKey, earlierKey) {
  const later = Date.parse(`${laterKey}T00:00:00Z`)
  const earlier = Date.parse(`${earlierKey}T00:00:00Z`)
  if (!Number.isFinite(later) || !Number.isFinite(earlier)) return null
  return Math.round((later - earlier) / DAY_IN_MS)
}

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

function average(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null
}

function standardDeviation(values) {
  const mean = average(values)
  if (mean === null || values.length < 2) return null
  const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length
  return Math.sqrt(variance)
}

function getActivityDate(activity) {
  return toDateKey(activity?.start_date_local || activity?.start_date || activity?.date)
}

export function getActivityLoad(activity) {
  for (const key of ['icu_training_load', 'training_load', 'hr_load']) {
    const value = numberOrNull(activity?.[key])
    if (value !== null) return value
  }
  return null
}

export function getActivityLoadSource(activities = []) {
  const rows = Array.isArray(activities) ? activities : []
  if (rows.some(activity => numberOrNull(activity?.icu_training_load) !== null)) return 'Intervals antrenman yükü'
  if (rows.some(activity => numberOrNull(activity?.training_load) !== null)) return 'Antrenman yükü'
  if (rows.some(activity => numberOrNull(activity?.hr_load) !== null)) return 'Nabız yükü'
  return null
}

export function buildLoadModel(activities = [], fitnessData = []) {
  const rows = (Array.isArray(fitnessData) ? fitnessData : [])
    .map(row => ({
      date: toDateKey(row?.date || row?.id),
      ctl: numberOrNull(row?.ctl ?? row?.CTL),
      atl: numberOrNull(row?.atl ?? row?.ATL),
      tsb: numberOrNull(row?.tsb ?? row?.TSB),
    }))
    .filter(row => row.date)
    .sort((a, b) => a.date.localeCompare(b.date))

  const latest = [...rows].reverse().find(row => row.ctl !== null || row.atl !== null || row.tsb !== null) || null
  if (!latest) {
    return {
      latest: null,
      baseline: null,
      rampRate: null,
      monotony: null,
      strain: null,
      weeklyLoad: null,
      loadSource: null,
      dailyLoads: [],
      trainingDays: 0,
    }
  }

  const baselineCutoffKey = shiftDateKey(latest.date, -RAMP_BASELINE_DAYS)
  const baseline = rows
    .filter(row => row.ctl !== null && row.date <= baselineCutoffKey)
    .at(-1) || null

  let rampRate = null
  if (latest.ctl !== null && baseline && baseline.ctl !== null) {
    const dayGap = dayDistance(latest.date, baseline.date)
    if (Number.isFinite(dayGap) && dayGap > 0) {
      rampRate = round((latest.ctl - baseline.ctl) / dayGap * 7)
    }
  }

  const activityRows = Array.isArray(activities) ? activities : []
  const dailyLoads = Array.from({ length: WINDOW_DAYS }, (_, index) => {
    const dateKey = shiftDateKey(latest.date, -(WINDOW_DAYS - 1 - index))
    const load = activityRows
      .filter(activity => getActivityDate(activity) === dateKey)
      .reduce((sum, activity) => sum + (getActivityLoad(activity) ?? 0), 0)
    return { date: dateKey, load: round(load) }
  })
  const values = dailyLoads.map(day => day.load)
  const weeklyLoad = round(values.reduce((sum, value) => sum + value, 0))
  const meanLoad = average(values)
  const loadSd = standardDeviation(values)
  const monotony = meanLoad !== null && meanLoad > 0 && loadSd !== null && loadSd > 0
    ? round(meanLoad / loadSd, 2)
    : null
  const strain = monotony !== null ? round(weeklyLoad * monotony) : null
  const windowActivities = activityRows.filter(activity => {
    const dateKey = getActivityDate(activity)
    return dateKey >= dailyLoads[0]?.date && dateKey <= latest.date
  })

  const result = {
    latest: {
      date: latest.date,
      ctl: latest.ctl,
      atl: latest.atl,
      tsb: latest.tsb ?? (latest.ctl !== null && latest.atl !== null ? round(latest.ctl - latest.atl) : null),
    },
    baseline,
    rampRate,
    monotony,
    strain,
    weeklyLoad,
    loadSource: getActivityLoadSource(windowActivities),
    dailyLoads,
    trainingDays: values.filter(value => value > 0).length,
  }

  return result
}

/**
 * Project future CTL/ATL/TSB assuming no new training load
 * Uses exponential decay: CTL(t) = CTL0 * exp(-t/tau_CTL) + ATL0 * (1 - exp(-t/tau_ATL))
 * Standard time constants: tau_CTL = 42 days, tau_ATL = 7 days
 */
export function projectFutureLoad(loadModel, days = 14, dailyTSS = 0) {
  const { latest, rampRate } = loadModel
  if (!latest || latest.ctl === null || latest.atl === null) return null

  const TAU_CTL = 42
  const TAU_ATL = 7
  const projections = []

  let ctl = latest.ctl
  let atl = latest.atl

  for (let d = 1; d <= days; d++) {
    // Exponential decay
    const decayCTL = Math.exp(-1 / TAU_CTL)
    const decayATL = Math.exp(-1 / TAU_ATL)

    ctl = ctl * decayCTL + dailyTSS * (1 - decayCTL)
    atl = atl * decayATL + dailyTSS * (1 - decayATL)

    projections.push({
      day: d,
      date: shiftDateKey(latest.date, d),
      ctl: round(ctl),
      atl: round(atl),
      tsb: round(ctl - atl),
    })
  }

  // Confidence bands based on ramp rate variability
  const confidence = rampRate !== null ? Math.abs(rampRate) * 0.5 : 5

  return {
    projections,
    confidence: round(confidence),
    assumptions: {
      dailyTSS,
      tauCTL: TAU_CTL,
      tauATL: TAU_ATL,
      note: dailyTSS === 0 ? 'Yeni antrenman yükü yok (sadece decay)' : `Günlük ${dailyTSS} TSS varsayımı`,
    },
  }
}

/**
 * Calculate time to reach target CTL given current ramp rate
 */
export function timeToTargetCTL(loadModel, targetCTL) {
  const { latest, rampRate } = loadModel
  if (!latest || latest.ctl === null || rampRate === null || rampRate <= 0) return null
  if (latest.ctl >= targetCTL) return 0
  const weeks = (targetCTL - latest.ctl) / rampRate
  return Math.ceil(weeks * 7)
}