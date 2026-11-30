import { getActivityTagKey } from './activityTags.js'

const DAY_IN_MS = 24 * 60 * 60 * 1000
export const DEFAULT_DISTRIBUTION_WEEKS = 6

export const SESSION_TYPE_LABELS = {
  interval: 'Interval',
  easy: 'Easy',
  tempo: 'Tempo / eşik',
  long: 'Long run',
  recovery: 'Toparlanma',
  strength: 'Kuvvet',
  other: 'Diğer',
  unknown: 'Tür belirsiz',
}

const LOW_TYPES = new Set(['easy', 'long', 'recovery'])
const HIGH_TYPES = new Set(['interval'])

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .toLowerCase()
}

function toSeconds(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
}

function parseDate(value) {
  if (!value) return null
  const parsed = new Date(value)
  return Number.isNaN(parsed.valueOf()) ? null : parsed
}

function bucketForType(type) {
  if (LOW_TYPES.has(type)) return 'low'
  if (type === 'tempo') return 'moderate'
  if (HIGH_TYPES.has(type)) return 'high'
  if (type === 'strength') return 'strength'
  return 'unknown'
}

/**
 * Intervals.icu `icu_hr_zone_times` (saniye) dizisini düşük/orta/yüksek
 * yoğunluk sürelerine ayırır. Z1+Z2 düşük, Z3 orta, Z4+ yüksektir.
 */
export function getHrZoneSplit(activity) {
  const zones = activity?.icu_hr_zone_times
  if (!Array.isArray(zones) || zones.length < 3) return null

  const seconds = zones.map(toSeconds)
  const total = seconds.reduce((sum, value) => sum + value, 0)
  if (total <= 0) return null

  const low = seconds[0] + (seconds[1] || 0)
  const moderate = seconds[2] || 0
  const high = seconds.slice(3).reduce((sum, value) => sum + value, 0)

  return { low, moderate, high, total }
}

/**
 * Bir aktiviteyi antrenman türüne ve yoğunluk kovasına sınıflandırır.
 * Öncelik: kullanıcı etiketi → ad/açıklama → aralık kaydı → nabız bölgeleri.
 */
export function classifySession(activity, selectedTag = '') {
  if (selectedTag && SESSION_TYPE_LABELS[selectedTag] && selectedTag !== 'unknown') {
    return {
      type: selectedTag,
      bucket: bucketForType(selectedTag),
      evidence: 'etiket',
    }
  }

  const text = normalizeText([
    activity?.name,
    activity?.description,
    activity?.type,
    activity?.sport,
    activity?.sub_type,
    ...(Array.isArray(activity?.tags) ? activity.tags : []),
  ].join(' '))

  if (/\b(intervals?|repeats?|repetitions?|fartlek|tekrar)\b/.test(text)) {
    return { type: 'interval', bucket: 'high', evidence: 'ad/açıklama' }
  }
  if (/\b(tempo|threshold|esik)\b/.test(text)) {
    return { type: 'tempo', bucket: 'moderate', evidence: 'ad/açıklama' }
  }
  if (/\b(recovery|toparlanma)\b/.test(text)) {
    return { type: 'recovery', bucket: 'low', evidence: 'ad/açıklama' }
  }
  if (/\b(easy|kolay|rahat)\b/.test(text)) {
    return { type: 'easy', bucket: 'low', evidence: 'ad/açıklama' }
  }
  if (/\b(long|uzun)\b/.test(text)) {
    return { type: 'long', bucket: 'low', evidence: 'ad/açıklama' }
  }
  if (/\b(strength|gym|kuvvet|agirlik|weights?)\b/.test(text)) {
    return { type: 'strength', bucket: 'strength', evidence: 'ad/açıklama' }
  }

  if (Array.isArray(activity?.icu_intervals) && activity.icu_intervals.length >= 2) {
    return { type: 'interval', bucket: 'high', evidence: 'aralık kayıtları' }
  }
  const intervalSummary = activity?.interval_summary
  if (Array.isArray(intervalSummary) && intervalSummary.length >= 2) {
    return { type: 'interval', bucket: 'high', evidence: 'aralık özeti' }
  }
  if (
    intervalSummary && typeof intervalSummary === 'object' &&
    Array.isArray(intervalSummary.intervals) && intervalSummary.intervals.length >= 2
  ) {
    return { type: 'interval', bucket: 'high', evidence: 'aralık özeti' }
  }
  if (typeof intervalSummary === 'string' && /\b\d+\s*[x×]\s*\d+/.test(normalizeText(intervalSummary))) {
    return { type: 'interval', bucket: 'high', evidence: 'aralık özeti' }
  }

  const split = getHrZoneSplit(activity)
  if (split) {
    const lowShare = split.low / split.total
    const moderateShare = split.moderate / split.total
    const highShare = split.high / split.total
    if (lowShare >= 0.8) return { type: 'easy', bucket: 'low', evidence: 'nabız bölgeleri' }
    if (highShare >= 0.4) return { type: 'interval', bucket: 'high', evidence: 'nabız bölgeleri' }
    if (moderateShare >= 0.35) return { type: 'tempo', bucket: 'moderate', evidence: 'nabız bölgeleri' }
  }

  return { type: 'unknown', bucket: 'unknown', evidence: '' }
}

function startOfWeek(value) {
  const startOfDay = new Date(value.getFullYear(), value.getMonth(), value.getDate())
  const mondayOffset = (startOfDay.getDay() + 6) % 7
  return new Date(startOfDay.getFullYear(), startOfDay.getMonth(), startOfDay.getDate() - mondayOffset)
}

function formatWeekLabel(date) {
  return date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })
}

function toDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function getActivityDurationSeconds(activity) {
  return toSeconds(activity?.moving_time ?? activity?.elapsed_time)
}

function pct(part, total) {
  return total > 0 ? (part / total) * 100 : 0
}

function roundPct(value) {
  return Math.round(value * 10) / 10
}

/**
 * Son N takvim haftası için antrenman yoğunluk dağılımını ve seans türü
 * karışımını hesaplar. Yüzdeler önce nabız bölgelerinden, bölge verisi
 * yoksa seans sınıflandırması + süreden tahmin edilir.
 */
export function buildTrainingDistribution({
  activities = [],
  tags = {},
  now = new Date(),
  weeks = DEFAULT_DISTRIBUTION_WEEKS,
} = {}) {
  const weekCount = Number.isInteger(weeks) && weeks > 0 ? Math.min(weeks, 26) : DEFAULT_DISTRIBUTION_WEEKS
  const currentMonday = startOfWeek(now.valueOf() ? now : new Date())
  const weekStarts = Array.from({ length: weekCount }, (_, index) => {
    const start = new Date(currentMonday)
    start.setDate(start.getDate() - (weekCount - 1 - index) * 7)
    return start
  })
  const periodStartMs = weekStarts[0].valueOf()
  const nowMs = now.valueOf()

  const weekly = weekStarts.map(start => {
    const end = new Date(start)
    end.setDate(end.getDate() + 7)
    return {
      startKey: toDateKey(start),
      label: formatWeekLabel(start),
      rangeLabel: `${formatWeekLabel(start)} – ${formatWeekLabel(new Date(end.valueOf() - DAY_IN_MS))}`,
      lowSec: 0,
      moderateSec: 0,
      highSec: 0,
      totalSec: 0,
      sessions: 0,
    }
  })

  const totals = { lowSec: 0, moderateSec: 0, highSec: 0, totalSec: 0, sessions: 0, strengthSec: 0 }
  const bucketSessions = { low: 0, moderate: 0, high: 0, strength: 0, unknown: 0 }
  const sessionMix = new Map()
  let zoneDataActivities = 0
  let estimatedActivities = 0
  let unclassifiedActivities = 0

  for (const activity of Array.isArray(activities) ? activities : []) {
    const date = parseDate(activity?.start_date_local || activity?.start_date || activity?.date)
    if (!date) continue
    const dateMs = date.valueOf()
    if (dateMs < periodStartMs || dateMs > nowMs) continue

    let weekIndex = -1
    for (let index = weekStarts.length - 1; index >= 0; index -= 1) {
      if (dateMs >= weekStarts[index].valueOf()) {
        weekIndex = index
        break
      }
    }
    if (weekIndex < 0) continue

    const selectedTag = tags[getActivityTagKey(activity)] || ''
    const session = classifySession(activity, selectedTag)
    const split = getHrZoneSplit(activity)
    const duration = getActivityDurationSeconds(activity)

    totals.sessions += 1
    weekly[weekIndex].sessions += 1
    bucketSessions[session.bucket] = (bucketSessions[session.bucket] || 0) + 1
    sessionMix.set(session.type, (sessionMix.get(session.type) || 0) + 1)

    if (split) {
      zoneDataActivities += 1
      weekly[weekIndex].lowSec += split.low
      weekly[weekIndex].moderateSec += split.moderate
      weekly[weekIndex].highSec += split.high
      weekly[weekIndex].totalSec += split.total
      totals.lowSec += split.low
      totals.moderateSec += split.moderate
      totals.highSec += split.high
      totals.totalSec += split.total
    } else if (session.bucket === 'low' || session.bucket === 'moderate' || session.bucket === 'high') {
      if (duration > 0) {
        estimatedActivities += 1
        const key = session.bucket === 'high' ? 'highSec' : session.bucket === 'moderate' ? 'moderateSec' : 'lowSec'
        weekly[weekIndex][key] += duration
        weekly[weekIndex].totalSec += duration
        totals[key] += duration
        totals.totalSec += duration
      } else {
        unclassifiedActivities += 1
      }
    } else if (session.bucket === 'strength') {
      totals.strengthSec += duration
    } else {
      unclassifiedActivities += 1
    }
  }

  const lowPct = roundPct(pct(totals.lowSec, totals.totalSec))
  const moderatePct = roundPct(pct(totals.moderateSec, totals.totalSec))
  const highPct = roundPct(pct(totals.highSec, totals.totalSec))

  let verdict = 'insufficient'
  let title = 'Dağılım için yeterli veri yok'
  let note = 'Nabız bölgesi veya süre bilgisi olan en az birkaç antrenman gerekiyor.'

  if (totals.totalSec >= 3600) {
    if (lowPct >= 75) {
      verdict = 'polarized'
      title = 'Polarize dağılım'
      note = `Sürenin %${Math.round(lowPct)} kadarı düşük yoğunlukta. 80/20 yaklaşımına uygun görünüyor.`
    } else if (lowPct >= 60) {
      verdict = 'balanced'
      title = 'Dengeli dağılım'
      note = `Sürenin %${Math.round(lowPct)} kadarı düşük yoğunlukta. Düşük yoğunluk payını %80'e yaklaştırmak toparlanmayı destekler.`
    } else {
      verdict = 'too_hard'
      title = 'Düşük yoğunluk payı düşük'
      note = `Sürenin yalnızca %${Math.round(lowPct)} kadarı düşük yoğunlukta; yüksek yoğunluk payı yüksek. Kolay günleri artırmayı değerlendirin.`
    }

    if (highPct > 30 && verdict !== 'too_hard') {
      note += ` Yüksek yoğunluk payı %${Math.round(highPct)} ile yüksek seyrediyor.`
    }
  }

  const mix = [...sessionMix.entries()]
    .map(([type, count]) => ({
      type,
      label: SESSION_TYPE_LABELS[type] || SESSION_TYPE_LABELS.unknown,
      count,
      sharePct: roundPct(pct(count, totals.sessions)),
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'tr'))

  let basis = 'none'
  if (zoneDataActivities > 0 && estimatedActivities > 0) basis = 'mixed'
  else if (zoneDataActivities > 0) basis = 'zones'
  else if (estimatedActivities > 0) basis = 'session-estimate'

  return {
    weeks: weekly,
    totals,
    bucketSessions,
    sessionMix: mix,
    polarization: {
      lowPct,
      moderatePct,
      highPct,
      verdict,
      title,
      note,
    },
    coverage: {
      totalActivities: totals.sessions,
      zoneDataActivities,
      estimatedActivities,
      unclassifiedActivities,
      basis,
    },
    period: {
      startKey: toDateKey(weekStarts[0]),
      endKey: toDateKey(new Date(nowMs)),
      weekCount,
    },
  }
}
