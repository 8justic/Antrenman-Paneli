import { toDateKey } from './trainingAnalysis.js'
import { getActivityLoad } from './loadModel.js'

const DAY_IN_MS = 24 * 60 * 60 * 1000
const WINDOW_DAYS = 28
const CURRENT_DAYS = 7
const BASELINE_DAYS = 28
const TREND_DAYS = 30
const RECENT_ACTIVITY_LIMIT = 8

export const WATCH_METRIC_DEFINITIONS = [
  {
    id: 'sleep',
    label: 'Uyku süresi',
    keys: ['sleepSecs'],
    unit: 'sa',
    decimals: 1,
    transform: value => value / 3600,
    min: 0,
    band: 0.5,
    minCurrent: 4,
    minBaseline: 10,
    higherIsBetter: true,
  },
  {
    id: 'sleepScore',
    label: 'Uyku skoru',
    keys: ['sleepScore'],
    unit: 'puan',
    decimals: 0,
    min: 0,
    band: 5,
    minCurrent: 3,
    minBaseline: 7,
    higherIsBetter: true,
  },
  {
    id: 'sleepQuality',
    label: 'Uyku kalitesi',
    keys: ['sleepQuality'],
    unit: '/ 5',
    decimals: 0,
    min: 0,
    band: 0.5,
    minCurrent: 3,
    minBaseline: 7,
    higherIsBetter: true,
  },
  {
    id: 'hrv',
    label: 'HRV',
    keys: ['hrvSDNN', 'hrv'],
    unit: 'ms',
    decimals: 0,
    min: 1,
    useLog: true,
    minCurrent: 4,
    minBaseline: 10,
    higherIsBetter: true,
  },
  {
    id: 'restingHr',
    label: 'Dinlenik nabız',
    keys: ['restingHR', 'resting_hr'],
    unit: 'bpm',
    decimals: 0,
    min: 20,
    band: 3,
    minCurrent: 3,
    minBaseline: 7,
    higherIsBetter: false,
  },
  {
    id: 'spo2',
    label: 'SpO₂',
    keys: ['spO2'],
    unit: '%',
    decimals: 0,
    min: 50,
    band: 1,
    minCurrent: 3,
    minBaseline: 7,
    higherIsBetter: true,
  },
  {
    id: 'steps',
    label: 'Adım',
    keys: ['steps'],
    unit: 'adım',
    decimals: 0,
    min: 0,
    percentBand: 0.15,
    minCurrent: 3,
    minBaseline: 7,
    higherIsBetter: true,
  },
  {
    id: 'vo2max',
    label: 'VO₂max',
    keys: ['vo2max', 'vo2_max', 'vo2max_estimate'],
    unit: 'ml/kg/dk',
    decimals: 1,
    min: 1,
    band: 1,
    minCurrent: 2,
    minBaseline: 5,
    higherIsBetter: true,
  },
]

const ACTIVITY_METRIC_DEFINITIONS = [
  {
    id: 'heart-rate',
    label: 'Nabız',
    has: activity => hasNumeric(activity, ['average_heartrate', 'averageHeartRate', 'max_heartrate', 'maxHeartRate']),
  },
  {
    id: 'pace',
    label: 'Hız / pace',
    has: activity => hasNumeric(activity, ['average_speed', 'gap', 'gap_model']),
  },
  {
    id: 'cadence',
    label: 'Kadans',
    has: activity => hasNumeric(activity, ['average_cadence']),
  },
  {
    id: 'stride',
    label: 'Adım uzunluğu',
    has: activity => hasNumeric(activity, ['average_stride']),
  },
  {
    id: 'elevation',
    label: 'Tırmanış',
    has: activity => hasNumeric(activity, ['total_elevation_gain', 'icu_elevation_gain']),
  },
  {
    id: 'temperature',
    label: 'Sıcaklık',
    has: activity => hasNumeric(activity, ['average_temp']),
  },
  {
    id: 'power',
    label: 'Güç',
    has: activity => hasNumeric(activity, ['icu_average_watts', 'average_power', 'icu_weighted_avg_watts']),
  },
  {
    id: 'hr-zones',
    label: 'Nabız bölgeleri',
    has: activity => Array.isArray(activity?.icu_hr_zone_times)
      && activity.icu_hr_zone_times.some(value => Number(value) > 0),
  },
  {
    id: 'efficiency',
    label: 'Verimlilik / decoupling',
    has: activity => hasNumeric(activity, ['icu_efficiency_factor', 'decoupling']),
  },
  {
    id: 'running-dynamics',
    label: 'Gelişmiş koşu dinamiği',
    has: activity => hasNumeric(activity, [
      'average_vertical_oscillation',
      'average_stance_time',
      'average_stance_time_percent',
      'average_vertical_ratio',
      'average_leg_spring_stiffness',
      'average_impact_loading_rate',
    ]),
  },
]

const SIGNAL_ORDER = ['sleep', 'hrv', 'restingHr', 'spo2', 'steps', 'sleepScore']

const SIGNAL_NOTES = {
  sleep: 'Uyku süresi kişisel tabanla karşılaştırılır; tek gece sapması normaldir.',
  hrv: 'HRV cihaz ve ölçüm koşullarına duyarlıdır; kişisel tabanla birlikte değerlendirilir.',
  restingHr: 'Dinlenik nabız yüksekliği sıvı kaybı, sıcak, uykusuzluk veya hastalıkla ilişkili olabilir; tek ölçümle yorumlanmaz.',
  spo2: 'Tek okuma tanı değildir; %95 altındaki okumaları dinlenirken tekrarlayın.',
  steps: 'Adım sayısı antrenman yükünün yerine geçmez; günlük hareketlilik göstergesidir.',
  sleepScore: 'Uyku skoru cihazın kendi algoritmasıdır; ham uyku süresiyle birlikte okunmalıdır.',
}

function numberOrNull(value) {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function hasNumeric(record, keys) {
  return keys.some(key => numberOrNull(record?.[key]) !== null)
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

function formatNumber(value, decimals = 1) {
  if (!Number.isFinite(value)) return '—'
  return value.toLocaleString('tr-TR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}

function getWellnessDate(row) {
  return toDateKey(row?.date || row?.id)
}

function getActivityDate(activity) {
  return toDateKey(activity?.start_date_local || activity?.start_date || activity?.date)
}

function getMetricValue(row, definition) {
  for (const key of definition.keys) {
    const raw = numberOrNull(row?.[key])
    if (raw === null || raw < definition.min) continue
    const value = definition.transform ? definition.transform(raw) : raw
    if (Number.isFinite(value)) return value
  }
  return null
}

function buildMetricRecords(wellnessData, definition) {
  return (Array.isArray(wellnessData) ? wellnessData : [])
    .map(row => {
      const date = getWellnessDate(row)
      const value = date ? getMetricValue(row, definition) : null
      return date && value !== null ? { date, value } : null
    })
    .filter(Boolean)
    .sort((a, b) => a.date.localeCompare(b.date))
}

function formatDifference(definition, difference, differencePercent) {
  if (definition.id === 'sleep') return `${formatNumber(Math.abs(difference) * 60, 0)} dk`
  if (definition.id === 'steps') return `%${formatNumber(Math.abs(differencePercent), 0)}`
  if (definition.id === 'hrv' && Number.isFinite(differencePercent)) {
    return `${formatNumber(Math.abs(differencePercent), 1)}%`
  }
  return `${formatNumber(Math.abs(difference), definition.decimals)} ${definition.unit}`
}

function buildMetricBaseline(records, definition) {
  if (!records.length) {
    return {
      id: definition.id,
      label: definition.label,
      status: 'insufficient',
      latest: null,
      latestDate: null,
      currentMean: null,
      baselineMean: null,
      difference: null,
      differencePercent: null,
      currentCount: 0,
      baselineCount: 0,
      detail: `${definition.label} kaydı bulunamadı.`,
    }
  }

  const latest = records.at(-1)
  const currentStartKey = shiftDateKey(latest.date, -(CURRENT_DAYS - 1))
  const baselineStartKey = shiftDateKey(latest.date, -(BASELINE_DAYS + CURRENT_DAYS - 1))
  const baselineEndKey = shiftDateKey(latest.date, -CURRENT_DAYS)

  const currentValues = records
    .filter(record => record.date >= currentStartKey && record.date <= latest.date)
    .map(record => record.value)
  const baselineValues = records
    .filter(record => record.date >= baselineStartKey && record.date <= baselineEndKey)
    .map(record => record.value)

  const currentCount = currentValues.length
  const baselineCount = baselineValues.length
  const baseResult = {
    id: definition.id,
    label: definition.label,
    latest: round(latest.value, definition.decimals),
    latestDate: latest.date,
    currentCount,
    baselineCount,
  }

  if (currentCount < definition.minCurrent || baselineCount < definition.minBaseline) {
    return {
      ...baseResult,
      status: 'insufficient',
      currentMean: null,
      baselineMean: null,
      difference: null,
      differencePercent: null,
      detail: `${definition.label} tabanı için en az ${definition.minCurrent} güncel ve ${definition.minBaseline} geçmiş ölçüm gerekir; şu an ${currentCount} güncel, ${baselineCount} geçmiş ölçüm var.`,
    }
  }

  if (definition.useLog) {
    const currentLogs = currentValues.map(Math.log)
    const baselineLogs = baselineValues.map(Math.log)
    const currentLogMean = average(currentLogs)
    const baselineLogMean = average(baselineLogs)
    const baselineLogSd = standardDeviation(baselineLogs)
    const swc = baselineLogSd !== null ? baselineLogSd * 0.5 : null
    const delta = currentLogMean - baselineLogMean
    const threshold = Math.max(swc ?? 0, 1e-9)
    const currentMean = Math.exp(currentLogMean)
    const baselineMean = Math.exp(baselineLogMean)
    const difference = currentMean - baselineMean
    const differencePercent = (Math.exp(delta) - 1) * 100
    const status = Math.abs(delta) <= threshold ? 'in-range' : delta < 0 ? 'below' : 'above'
    const relation = status === 'in-range' ? 'benzer' : status === 'below' ? 'altında' : 'üzerinde'

    return {
      ...baseResult,
      status,
      currentMean: round(currentMean, definition.decimals),
      baselineMean: round(baselineMean, definition.decimals),
      difference: round(difference, definition.decimals),
      differencePercent: round(differencePercent, 1),
      swc: round(swc),
      detail: `7 günlük ortalama ${formatNumber(currentMean, definition.decimals)} ${definition.unit}; 28 günlük taban ${formatNumber(baselineMean, definition.decimals)} ${definition.unit}. Fark ${formatDifference(definition, difference, differencePercent)} (${relation}).`,
    }
  }

  const currentMean = average(currentValues)
  const baselineMean = average(baselineValues)
  const difference = currentMean - baselineMean
  const differencePercent = baselineMean ? difference / baselineMean * 100 : null
  const baselineSd = standardDeviation(baselineValues)
  const threshold = definition.band !== undefined
    ? definition.band
    : definition.percentBand !== undefined
      ? Math.abs(baselineMean) * definition.percentBand
      : Math.max((baselineSd ?? 0) * 0.5, 1e-9)
  const status = Math.abs(difference) <= threshold ? 'in-range' : difference < 0 ? 'below' : 'above'
  const relation = status === 'in-range' ? 'benzer' : status === 'below' ? 'altında' : 'üzerinde'

  return {
    ...baseResult,
    status,
    currentMean: round(currentMean, definition.decimals),
    baselineMean: round(baselineMean, definition.decimals),
    difference: round(difference, definition.decimals),
    differencePercent: round(differencePercent, 1),
    detail: `7 günlük ortalama ${formatNumber(currentMean, definition.decimals)} ${definition.unit}; 28 günlük taban ${formatNumber(baselineMean, definition.decimals)} ${definition.unit}. Fark ${formatDifference(definition, difference, differencePercent)} (${relation}).`,
  }
}

function getSignalStatus(definition, baseline) {
  if (baseline.status === 'insufficient') return 'insufficient'
  if (baseline.status === 'in-range') return 'good'
  if (definition.higherIsBetter) {
    return baseline.status === 'below' ? 'watch' : 'good'
  }
  return baseline.status === 'above' ? 'watch' : 'good'
}

function buildSignals(baselines) {
  return SIGNAL_ORDER.flatMap(id => {
    const baseline = baselines[id]
    const definition = WATCH_METRIC_DEFINITIONS.find(metric => metric.id === id)
    if (!baseline || !definition) return []
    const status = getSignalStatus(definition, baseline)

    return [{
      id,
      label: definition.label,
      status,
      statusLabel: status === 'good' ? 'Dengeli' : status === 'watch' ? 'İzle' : 'Yetersiz',
      valueLabel: baseline.currentMean === null
        ? baseline.latest === null ? '—' : `Son: ${formatNumber(baseline.latest, definition.decimals)} ${definition.unit}`
        : `7 gün: ${formatNumber(baseline.currentMean, definition.decimals)} ${definition.unit}`,
      baselineLabel: baseline.baselineMean === null
        ? 'Taban için yeterli veri yok'
        : `28 gün taban: ${formatNumber(baseline.baselineMean, definition.decimals)} ${definition.unit}`,
      detail: baseline.detail,
      note: SIGNAL_NOTES[id] || '',
    }]
  })
}

function buildCoverage(wellnessData, activities, todayKey) {
  const startKey = shiftDateKey(todayKey, -(WINDOW_DAYS - 1))
  const rows = (Array.isArray(wellnessData) ? wellnessData : [])
    .filter(row => {
      const date = getWellnessDate(row)
      return date >= startKey && date <= todayKey
    })
  const activityRows = (Array.isArray(activities) ? activities : [])
    .filter(activity => {
      const date = getActivityDate(activity)
      return date >= startKey && date <= todayKey
    })

  const metricCoverage = WATCH_METRIC_DEFINITIONS.map(definition => {
    const dates = new Set(
      rows
        .filter(row => getMetricValue(row, definition) !== null)
        .map(getWellnessDate),
    )
    return {
      id: definition.id,
      label: definition.label,
      days: dates.size,
      total: WINDOW_DAYS,
      ratio: round(dates.size / WINDOW_DAYS, 2),
    }
  })

  const watchDates = new Set(
    metricCoverage.flatMap(metric => {
      const definition = WATCH_METRIC_DEFINITIONS.find(item => item.id === metric.id)
      return rows
        .filter(row => getMetricValue(row, definition) !== null)
        .map(getWellnessDate)
    }),
  )

  const activityMetrics = ACTIVITY_METRIC_DEFINITIONS.map(definition => {
    const count = activityRows.filter(definition.has).length
    return {
      id: definition.id,
      label: definition.label,
      days: count,
      total: activityRows.length,
      ratio: activityRows.length ? round(count / activityRows.length, 2) : 0,
    }
  })

  return {
    windowDays: WINDOW_DAYS,
    windowStart: startKey,
    windowEnd: todayKey,
    wellness: {
      days: watchDates.size,
      total: WINDOW_DAYS,
      ratio: round(watchDates.size / WINDOW_DAYS, 2),
      metrics: metricCoverage,
    },
    activities: {
      count: activityRows.length,
      metrics: activityMetrics,
    },
  }
}

function buildDailyTrend(wellnessData, activities, todayKey) {
  const startKey = shiftDateKey(todayKey, -(TREND_DAYS - 1))
  const wellnessByDate = new Map()
  for (const row of Array.isArray(wellnessData) ? wellnessData : []) {
    const date = getWellnessDate(row)
    if (date) wellnessByDate.set(date, row)
  }

  const activitiesByDate = new Map()
  for (const activity of Array.isArray(activities) ? activities : []) {
    const date = getActivityDate(activity)
    if (!date) continue
    const rows = activitiesByDate.get(date) || []
    rows.push(activity)
    activitiesByDate.set(date, rows)
  }

  return Array.from({ length: TREND_DAYS }, (_, index) => {
    const date = shiftDateKey(startKey, index)
    const wellness = wellnessByDate.get(date) || {}
    const dayActivities = activitiesByDate.get(date) || []
    const distanceMeters = dayActivities.reduce((sum, activity) => {
      const distance = numberOrNull(activity?.distance ?? activity?.icu_distance)
      return sum + (distance !== null && distance > 0 ? distance : 0)
    }, 0)
    const load = dayActivities.reduce((sum, activity) => sum + (getActivityLoad(activity) ?? 0), 0)
    const sleepSeconds = numberOrNull(wellness.sleepSecs)

    return {
      date,
      sleepHours: sleepSeconds !== null && sleepSeconds > 0 ? round(sleepSeconds / 3600, 2) : null,
      sleepScore: numberOrNull(wellness.sleepScore),
      hrv: numberOrNull(wellness.hrvSDNN ?? wellness.hrv),
      restingHr: numberOrNull(wellness.restingHR ?? wellness.resting_hr),
      spo2: numberOrNull(wellness.spO2),
      steps: numberOrNull(wellness.steps),
      load: round(load, 0),
      distanceKm: round(distanceMeters / 1000, 2),
      activityCount: dayActivities.length,
    }
  })
}

function getActivityPaceSeconds(activity) {
  const speed = numberOrNull(activity?.average_speed)
  if (speed !== null && speed > 0) return round(1000 / speed, 1)
  const distance = numberOrNull(activity?.distance ?? activity?.icu_distance)
  const duration = numberOrNull(activity?.moving_time ?? activity?.elapsed_time)
  if (distance !== null && distance > 0 && duration !== null && duration > 0) {
    return round(duration / (distance / 1000), 1)
  }
  return null
}

function buildRecentActivities(activities) {
  return [...(Array.isArray(activities) ? activities : [])]
    .sort((a, b) => getActivityDate(b).localeCompare(getActivityDate(a)))
    .slice(0, RECENT_ACTIVITY_LIMIT)
    .map(activity => ({
      id: activity?.id ?? `${getActivityDate(activity)}-${activity?.name || activity?.type || 'activity'}`,
      date: getActivityDate(activity),
      name: activity?.name || activity?.type || 'Antrenman',
      type: activity?.type || activity?.sport || '',
      device: activity?.device_name || '',
      source: activity?.source || '',
      distanceKm: (() => {
        const distance = numberOrNull(activity?.distance ?? activity?.icu_distance)
        return distance !== null && distance > 0 ? round(distance / 1000, 2) : null
      })(),
      durationSeconds: numberOrNull(activity?.moving_time ?? activity?.elapsed_time),
      paceSeconds: getActivityPaceSeconds(activity),
      averageHeartRate: numberOrNull(activity?.average_heartrate ?? activity?.averageHeartRate),
      maxHeartRate: numberOrNull(activity?.max_heartrate ?? activity?.maxHeartRate),
      cadence: numberOrNull(activity?.average_cadence),
      stride: numberOrNull(activity?.average_stride),
      elevationGain: numberOrNull(activity?.total_elevation_gain),
      calories: numberOrNull(activity?.calories),
      load: getActivityLoad(activity),
    }))
}

function buildSyncInfo(wellnessData, activities, todayKey) {
  const wellnessRows = (Array.isArray(wellnessData) ? wellnessData : [])
    .filter(row => getWellnessDate(row))
    .sort((a, b) => getWellnessDate(a).localeCompare(getWellnessDate(b)))
  const activityRows = (Array.isArray(activities) ? activities : [])
    .filter(activity => getActivityDate(activity))
    .sort((a, b) => getActivityDate(a).localeCompare(getActivityDate(b)))
  const latestWellness = wellnessRows.at(-1) || null
  const latestActivity = activityRows.at(-1) || null
  const latestWellnessDate = latestWellness ? getWellnessDate(latestWellness) : null
  const latestActivityDate = latestActivity ? getActivityDate(latestActivity) : null
  const recentActivityRows = activityRows.filter(activity => {
    const date = getActivityDate(activity)
    return date >= shiftDateKey(todayKey, -90) && date <= todayKey
  })
  const recentFirst = [...recentActivityRows].reverse()
  const devices = [...new Set(recentFirst.map(activity => activity?.device_name).filter(Boolean))]
  const sources = [...new Set(recentFirst.map(activity => activity?.source).filter(Boolean))]
  const watchDevices = devices.filter(device => /watch|huawei|garmin|apple|polar|coros|suunto|amazfit/i.test(device))

  return {
    latestWellnessDate,
    latestWellnessUpdatedAt: latestWellness?.updated || null,
    latestActivityDate,
    latestActivity: latestActivity
      ? {
          id: latestActivity.id,
          date: latestActivityDate,
          name: latestActivity.name || latestActivity.type || 'Antrenman',
          type: latestActivity.type || latestActivity.sport || '',
          device: latestActivity.device_name || '',
          source: latestActivity.source || '',
        }
      : null,
    daysSinceWellness: latestWellnessDate ? dayDistance(todayKey, latestWellnessDate) : null,
    daysSinceActivity: latestActivityDate ? dayDistance(todayKey, latestActivityDate) : null,
    devices,
    sources,
    watchDevices,
  }
}

export function buildWatchDashboard({ wellnessData = [], activitiesData = [], today = new Date() } = {}) {
  const todayKey = toDateKey(today)
  const wellnessRows = Array.isArray(wellnessData) ? wellnessData : []
  const activityRows = Array.isArray(activitiesData) ? activitiesData : []

  const baselines = Object.fromEntries(
    WATCH_METRIC_DEFINITIONS.map(definition => {
      const records = buildMetricRecords(wellnessRows, definition)
      return [definition.id, buildMetricBaseline(records, definition)]
    }),
  )

  const snapshot = Object.fromEntries(
    WATCH_METRIC_DEFINITIONS.map(definition => {
      const baseline = baselines[definition.id]
      if (!baseline.latestDate) return [definition.id, null]
      return [definition.id, {
        date: baseline.latestDate,
        value: baseline.latest,
        daysSince: dayDistance(todayKey, baseline.latestDate),
      }]
    }),
  )

  const signals = buildSignals(baselines)
  const coverage = buildCoverage(wellnessRows, activityRows, todayKey)
  const sync = buildSyncInfo(wellnessRows, activityRows, todayKey)
  const dailyTrend = buildDailyTrend(wellnessRows, activityRows, todayKey)
  const recentActivities = buildRecentActivities(activityRows)
  const watchDates = new Set(
    WATCH_METRIC_DEFINITIONS.flatMap(definition => (
      buildMetricRecords(wellnessRows, definition).map(record => record.date)
    )),
  )
  const latestWatchDate = [...watchDates].sort().at(-1) || null
  const watchSignalCount = signals.filter(signal => signal.status === 'watch').length
  const assessedSignalCount = signals.filter(signal => signal.status !== 'insufficient').length

  return {
    assessmentDate: todayKey,
    latestWatchDate,
    summary: assessedSignalCount
      ? `${assessedSignalCount} saat sinyali değerlendirildi; ${watchSignalCount} sinyal izleme gerektiriyor.`
      : 'Saat verilerinden karşılaştırma üretmek için yeterli ölçüm yok.',
    snapshot,
    baselines,
    signals,
    coverage,
    sync,
    dailyTrend,
    recentActivities,
    caveat: 'Bu paneller saat ve wellness kayıtlarının betimsel özetidir; tıbbi tanı, sakatlık riski tahmini veya kesin performans göstergesi değildir. Cihaz algoritmaları ve ölçüm koşulları sonuçları etkileyebilir.',
  }
}