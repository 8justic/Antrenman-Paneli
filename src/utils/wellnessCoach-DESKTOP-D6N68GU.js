const DAY_IN_MS = 24 * 60 * 60 * 1000

const recoveryFieldDefinitions = [
  { key: 'sleepSecs', label: 'Uyku süresi', format: value => formatDuration(value) },
  { key: 'sleepScore', label: 'Uyku skoru', format: value => `${value} puan` },
  { key: 'sleepQuality', label: 'Uyku kalitesi' },
  { key: 'hrvSDNN', label: 'HRV SDNN' },
  { key: 'hrv', label: 'HRV' },
  { key: 'restingHR', label: 'Dinlenik nabız', unit: 'bpm' },
  { key: 'avgSleepingHR', label: 'Uykuda ort. nabız', unit: 'bpm' },
  { key: 'readiness', label: 'Hazır oluş' },
  { key: 'fatigue', label: 'Yorgunluk' },
  { key: 'soreness', label: 'Kas ağrısı' },
  { key: 'stress', label: 'Stres' },
  { key: 'mood', label: 'Ruh hali' },
]

const workoutLabels = {
  interval: 'interval',
  easy: 'kolay',
  tempo: 'tempo/eşik',
  long: 'uzun',
  recovery: 'toparlanma',
  strength: 'kuvvet',
  other: 'diğer',
  unknown: 'belirsiz',
}

function getDateKey(value) {
  if (typeof value === 'string') {
    const datePart = value.match(/^\d{4}-\d{2}-\d{2}/)?.[0]
    if (datePart) return datePart
  }
  if (!value) return ''
  const parsed = new Date(value)
  return Number.isNaN(parsed.valueOf()) ? '' : parsed.toISOString().slice(0, 10)
}

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .toLowerCase()
}

function getActivityDate(activity) {
  return getDateKey(activity?.start_date_local || activity?.start_date || activity?.date)
}

function findSameDayWellness(activity, wellnessHistory) {
  const date = getActivityDate(activity)
  if (!date) return null

  return (Array.isArray(wellnessHistory) ? wellnessHistory : [])
    .find(wellness => getDateKey(wellness?.date || wellness?.id) === date) || null
}

function getExplicitWorkoutType(activity) {
  const labels = normalizeText([
    activity?.name,
    activity?.description,
    ...(Array.isArray(activity?.tags) ? activity.tags : []),
    activity?.sub_type,
  ].join(' '))

  if (/\b(intervals?|repeats?|repetitions?|fartlek|tekrar)\b/.test(labels)) {
    return { type: 'interval', evidence: 'antrenman adı/açıklaması' }
  }
  if (/\b(easy|kolay|rahat)\b/.test(labels)) {
    return { type: 'easy', evidence: 'antrenman adı/açıklaması' }
  }
  if (/\b(long|uzun)\b/.test(labels)) {
    return { type: 'long', evidence: 'antrenman adı/açıklaması' }
  }
  if (/\b(tempo|threshold|esik)\b/.test(labels)) {
    return { type: 'tempo', evidence: 'antrenman adı/açıklaması' }
  }
  if (/\b(recovery|toparlanma)\b/.test(labels)) {
    return { type: 'recovery', evidence: 'antrenman adı/açıklaması' }
  }
  if (/\b(strength|gym|kuvvet|agirlik|weights?)\b/.test(labels)) {
    return { type: 'strength', evidence: 'antrenman adı/açıklaması' }
  }

  const intervalSummary = activity?.interval_summary
  if (Array.isArray(activity?.icu_intervals) && activity.icu_intervals.length >= 2) {
    return { type: 'interval', evidence: 'Intervals.icu aralık kayıtları' }
  }
  if (Array.isArray(intervalSummary) && intervalSummary.length >= 2) {
    return { type: 'interval', evidence: 'aralık özeti' }
  }
  if (intervalSummary && typeof intervalSummary === 'object' && Array.isArray(intervalSummary.intervals) && intervalSummary.intervals.length >= 2) {
    return { type: 'interval', evidence: 'aralık özeti' }
  }
  if (typeof intervalSummary === 'string' && /\b\d+\s*[x×]\s*\d+/.test(normalizeText(intervalSummary))) {
    return { type: 'interval', evidence: 'aralık özeti' }
  }

  return null
}

function getIntervalCount(activity) {
  if (Array.isArray(activity?.icu_intervals) && activity.icu_intervals.length >= 2) {
    return activity.icu_intervals.length
  }
  if (Array.isArray(activity?.interval_summary) && activity.interval_summary.length >= 2) {
    return activity.interval_summary.length
  }
  if (Array.isArray(activity?.interval_summary?.intervals) && activity.interval_summary.intervals.length >= 2) {
    return activity.interval_summary.intervals.length
  }
  const summary = typeof activity?.interval_summary === 'string' ? activity.interval_summary : ''
  const repetitions = normalizeText(summary).match(/\b(\d+)\s*[x×]\s*\d+/)
  return repetitions ? Number(repetitions[1]) : null
}

function getHeartRateZoneSummary(activity) {
  const zones = activity?.icu_hr_zone_times
  if (!Array.isArray(zones)) return ''
  const values = zones.map(Number)
  const total = values.reduce((sum, value) => sum + (Number.isFinite(value) && value > 0 ? value : 0), 0)
  if (!total) return ''
  const percentValues = values.map((v) => Number.isFinite(v) && v > 0 ? Math.round(v / total * 100) : 0)
  const active = percentValues.filter((p) => p > 0)
  return active.length ? active.map((p, i) => `Z${i + 1} %${p}`).join(' · ') : ''
}

function getDistanceMeters(activity) {
  const distance = Number(activity?.distance ?? activity?.icu_distance)
  return Number.isFinite(distance) && distance > 0 ? distance : null
}

function formatDuration(seconds) {
  const duration = Number(seconds)
  if (!Number.isFinite(duration) || duration < 0) return '—'
  const totalMinutes = Math.round(duration / 60)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return hours ? `${hours} sa ${minutes} dk` : `${minutes} dk`
}

function detectWorkoutTypeWithLocal(activity, activities, localAnalysis) {
  // Try standard Intervals.icu detection first
  const explicitType = getExplicitWorkoutType(activity)
  if (explicitType) return explicitType

  const isRun = /run|running|koşu/i.test(activity?.type || '') ||
                /run|running|koşu/i.test(localAnalysis?.sport || '')

  if (isRun) {
    // Check HR zones for easy run: low zones (Zone 1 + Zone 2) high percentage
    const zones = activity?.icu_hr_zone_times
    if (Array.isArray(zones) && zones.length >= 2) {
      const values = zones.map(Number)
      const total = values.reduce((sum, val) => sum + (Number.isFinite(val) && val > 0 ? val : 0), 0)
      if (total > 0) {
        const lowZoneTime = (values[0] || 0) + (values[1] || 0)
        if (lowZoneTime / total >= 0.75) {
          return { type: 'easy', evidence: 'düşük nabız bölgeleri ağırlıklı' }
        }
      }
    }

    // Check distance against recent history for long run
    const currentDistance = getDistanceMeters(activity)
    if (currentDistance && Array.isArray(activities) && activities.length > 1) {
      const priorRuns = activities
        .filter(a => a.id !== activity.id && (/run/i.test(a.type || '')))
        .map(a => getDistanceMeters(a))
        .filter(d => Number.isFinite(d) && d > 0)

      if (priorRuns.length >= 3) {
        const avgPrior = priorRuns.reduce((sum, d) => sum + d, 0) / priorRuns.length
        if (currentDistance >= avgPrior * 1.3 && currentDistance > 8000) {
          return { type: 'long', evidence: 'son dönem ortalamasından belirgin uzun mesafe' }
        }
      }
    }
  }

  // If we have local analysis data, use it for type detection
  if (localAnalysis && localAnalysis.sport && localAnalysis.totalDistance) {
    const sport = localAnalysis.sport || 'other'
    const distance = localAnalysis.totalDistance
    const timerTime = localAnalysis.timerTime || 0
    const hasTimeData = localAnalysis.hasTimeData
    const cadenceCoverage = localAnalysis.cadenceCoveragePercent || 0
    const hasHeartRate = localAnalysis.hasHeartRate
    const hasPower = localAnalysis.hasPower

    // Running detection
    if (/run|running|koşu|yürüyüş/i.test(sport || '')) {
      if (timerTime && timerTime > 0) {
        return { type: 'running', evidence: 'antrenman adı/açıklaması' }
      }
      if (hasTimeData && cadenceCoverage > 10) {
        return { type: 'running', evidence: 'antrenman adı/açıklaması' }
      }
    }

    // Cycling detection
    if (/cycle|cycling|bisiklet|bone|骑行/i.test(sport || '')) {
      return { type: 'cycling', evidence: 'antrenman adı/açıklaması' }
    }

    // Hiking detection
    if (/hike|trek|yürü|bağlama/i.test(sport || '')) {
      const ascent = localAnalysis.ascent || 0
      if (ascent && ascent / distance > 0.05) {
        return { type: 'hiking', evidence: 'yüksek çıkış oranı' }
      }
      return { type: 'hiking', evidence: 'antrenman adı/açıklaması' }
    }

    // Generic distance-based detection
    if (distance > 5000) { // > 5km
      if (timerTime && timerTime / 60 > 30) { // > 30 min
        return { type: 'long', evidence: 'mesafe ve süre uyarınca' }
      }
      return { type: 'easy', evidence: 'mesafe yeterli' }
    }
  }

  return null
}

function getIntervalCountWithLocal(activity, localAnalysis) {
  // Standard Intervals.icu intervals
  if (Array.isArray(activity?.icu_intervals) && activity.icu_intervals.length >= 2) {
    return activity.icu_intervals.length
  }
  if (Array.isArray(activity?.interval_summary) && activity.interval_summary.length >= 2) {
    return activity.interval_summary.length
  }
  if (Array.isArray(activity?.interval_summary?.intervals) && activity.interval_summary.intervals.length >= 2) {
    return activity.interval_summary.intervals.length
  }
  if (Array.isArray(localAnalysis?.climbs) && localAnalysis.climbs.length >= 2) {
    return localAnalysis.climbs.length
  }
  if (localAnalysis && localAnalysis.metrics) {
    const { cadence } = localAnalysis.metrics
    if (cadence && cadence.cruise > 0) {
      return Math.round(cadence.cruise / 60)
    }
  }
  // Fallback: estimate from activity name
  const name = (activity?.name || '').toLowerCase()
  const repMatch = name.match(/(\d+)\s*[x×]\s*(\d+)/)
  if (repMatch) return Number(repMatch[1])
  return null
}

function getHeartRateZoneSummaryWithLocal(activity, localAnalysis) {
  // Try Standard Intervals.icu zones first
  const zones = activity?.icu_hr_zone_times
  if (Array.isArray(zones) && zones.length >= 5) {
    const values = zones.map(Number)
    const total = values.reduce((sum, value) => sum + (Number.isFinite(value) && value > 0 ? value : 0), 0)
    if (total > 0) {
      const percentValues = values.map((v) => Number.isFinite(v) && v > 0 ? Math.round(v / total * 100) : 0)
      const active = percentValues.filter((p) => p > 0)
      if (active.length > 0) {
        return active.map((p, i) => `Z${i + 1} %${p}`).join(' · ')
      }
    }
  }

  // Local analysis heart rate zones from cadence distribution (fallback)
  if (localAnalysis && localAnalysis.metrics) {
    const { cadence, averageHeartRate, maxHeartRate } = localAnalysis.metrics
    if (cadence && cadence.cruise > 0) {
      const hrText = averageHeartRate || maxHeartRate
        ? `${Math.round(averageHeartRate || 0)}–${Math.round(maxHeartRate || 0)} bpm`
        : ''
      return `Kadans: ${cadence.low.toFixed(0)}–${cadence.high.toFixed(0)} rpm, ${hrText}`
    }
    if (averageHeartRate) {
      return `Ort. nabız: ${Math.round(averageHeartRate)} bpm`
    }
  }

  return ''
}

export function getActivityCoachContext(activity, activities, wellnessHistory = [], selectedTag = '') {
  // Local activity analysis data mapping
  const localAnalysis = activity?.analysisMetadata
  const hasLocalAnalysis = !!(localAnalysis && localAnalysis.sport && localAnalysis.totalDistance)

  // Extract key fields from local analysis if available
  const localSport = localAnalysis?.sport || activity?.sport
  const localDistance = localAnalysis?.totalDistance ?? activity?.distance
  const localTimerTime = localAnalysis?.timerTime ?? activity?.timerTime
  const localElapsedTime = localAnalysis?.elapsedTime ?? activity?.elapsedTime
  const localMaxHeartRate = localAnalysis?.maxHeartRate ?? activity?.maxHeartRate
  const localAvgHeartRate = localAnalysis?.averageHeartRate ?? activity?.averageHeartRate
  const localMaxCadence = localAnalysis?.maxCadence ?? activity?.maxCadence
  const localAvgCadence = localAnalysis?.effectiveCadence ?? activity?.average_cadence
  const localPace = localAnalysis?.averagePaceSeconds ?? activity?.averagePaceSecondsPerKm
  const localAscent = localAnalysis?.ascent ?? activity?.ascent
  const localDescent = localAnalysis?.descent ?? activity?.descent

  // Enhanced workout type detection with local analysis support
  const category = selectedTag && workoutLabels[selectedTag]
    ? { type: selectedTag, evidence: 'senin etkinlik etiketin', selected: true }
    : detectWorkoutTypeWithLocal(activity, activities, localAnalysis)

  // Handle case where category is null (no workout type detected)
  if (!category) {
    const title = activity?.name || localSport || 'Antrenman'
    return {
      wellness: findSameDayWellness(activity, wellnessHistory),
      workoutType: 'unknown',
      evidence: '',
      intervalCount: getIntervalCount(activity),
      heartRateZones: getHeartRateZoneSummary(activity),
      recoveryMetrics: getRecoveryMetrics(findSameDayWellness(activity, wellnessHistory)),
      // Pass local analysis metadata for downstream use
      analysisMetadata: localAnalysis,
      comment: `“${title}” kaydı var, ancak antrenman türü mevcut kayıttan güvenle ayırt edilemiyor.`,
    }
  }

  const title = activity?.name || localSport || 'Antrenman'
  const intervalCount = getIntervalCountWithLocal(activity, localAnalysis)
  const heartRateZones = getHeartRateZoneSummaryWithLocal(activity, localAnalysis)

  const workoutComment = category.type === 'unknown'
    ? `“${title}” kaydı var, ancak antrenman türü mevcut kayıttan güvenle ayırt edilemiyor.`
    : getWorkoutComment(title, category, intervalCount, heartRateZones, activity, localAnalysis)

  const wellness = findSameDayWellness(activity, wellnessHistory)
  const comparisons = getRecoveryComparison(wellness, wellnessHistory)
  const recoveryComment = !wellness
    ? 'Bu tarihle wellness ölçümü eşleşmedi; toparlanma durumu hakkında yorum yapılmadı.'
    : comparisons.length
      ? `${capitalize(comparisons.join('; '))}.`
      : 'Toparlanma karşılaştırması için yeterli geçmiş wellness ölçümü yok.'

  const loadComment = wellness && ['interval', 'tempo', 'long'].includes(category.type) && hasRecoverySignal(comparisons)
    ? 'Yoğun antrenman sonrası ölçümlerde kişisel ortalamadan sapma var; yük ve toparlanma dengesini takip et.'
    : ''

  return {
    wellness,
    workoutType: category.type,
    evidence: category.evidence,
    intervalCount,
    heartRateZones,
    recoveryMetrics: getRecoveryMetrics(wellness),
    // Pass local analysis metadata for downstream use
    analysisMetadata: localAnalysis,
    comment: [workoutComment, recoveryComment, loadComment].filter(Boolean).join(' '),
  }
}

export function getWellnessMetrics(wellness) {
  return getRecoveryMetrics(wellness)
}

function getWorkoutComment(title, category, intervalCount, heartRateZones, activity, localAnalysis) {
  const distance = localAnalysis?.totalDistance ?? getDistanceMeters(activity)
  const distanceText = distance ? ` (${(distance / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} km)` : ''

  if (category.selected) {
    return `“${title}” ${workoutLabels[category.type]} olarak etiketlendi${distanceText}.`
  }
  if (category.type === 'interval') {
    const reps = intervalCount ? ` ${intervalCount} çalışma aralığı kayıtlı.` : ''
    return `“${title}” interval seansı${distanceText}; hız değişimli çalışma olarak sınıflandırıldı.${reps}`
  }
  if (category.type === 'easy') {
    const zones = heartRateZones ? ` Nabız dağılımı: ${heartRateZones}.` : ''
    return `“${title}” kolay seans olarak değerlendirildi; yük düşük yoğunluk ağırlıklı.${zones}`
  }
  if (category.type === 'long') {
    return `“${title}” uzun koşu olarak değerlendirildi; mesafesi son dönemdeki koşularından belirgin uzun${distanceText}.`
  }
  if (category.type === 'tempo') return `“${title}” tempo/eşik seansı olarak değerlendirildi${distanceText}.`
  if (category.type === 'recovery') return `“${title}” toparlanma seansı olarak değerlendirildi${distanceText}.`
  if (category.type === 'strength') return `“${title}” kuvvet antrenmanı olarak değerlendirildi.`
  return `“${title}” antrenmanı ${workoutLabels[category.type]} olarak değerlendirildi (${category.evidence}).`
}

function hasRecoverySignal(comparisons) {
  return comparisons.some(comparison => /HRV.*düşük|nabız.*yüksek|uyku süresi.*kısa/i.test(comparison))
}

function getRecoveryComparison(wellness, wellnessHistory) {
  if (!wellness || !Array.isArray(wellnessHistory) || wellnessHistory.length <= 1) return []

  const currentKey = getDateKey(wellness?.date || wellness?.id)
  const prior = wellnessHistory.filter(w => {
    const key = getDateKey(w?.date || w?.id)
    return key && key !== currentKey
  })

  if (!prior.length) return []

  const comparisons = []

  // HRV comparison
  const currentHrv = Number(wellness.hrvSDNN ?? wellness.hrv)
  if (Number.isFinite(currentHrv) && currentHrv > 0) {
    const priorHrvs = prior
      .map(w => Number(w.hrvSDNN ?? w.hrv))
      .filter(v => Number.isFinite(v) && v > 0)
    if (priorHrvs.length >= 1) {
      const avgHrv = priorHrvs.reduce((a, b) => a + b, 0) / priorHrvs.length
      const diffPct = Math.round(((currentHrv - avgHrv) / avgHrv) * 100)
      if (diffPct <= -5) {
        comparisons.push(`HRV son günlere göre %${Math.abs(diffPct)} düşük`)
      } else if (diffPct >= 5) {
        comparisons.push(`HRV son günlere göre %${diffPct} yüksek`)
      }
    }
  }

  // Resting HR comparison
  const currentRHR = Number(wellness.restingHR)
  if (Number.isFinite(currentRHR) && currentRHR > 0) {
    const priorRHRs = prior
      .map(w => Number(w.restingHR))
      .filter(v => Number.isFinite(v) && v > 0)
    if (priorRHRs.length >= 1) {
      const avgRHR = priorRHRs.reduce((a, b) => a + b, 0) / priorRHRs.length
      const diff = Math.round(currentRHR - avgRHR)
      if (diff >= 3) {
        comparisons.push(`dinlenik nabız ortalamadan ${diff} bpm yüksek`)
      } else if (diff <= -3) {
        comparisons.push(`dinlenik nabız ortalamadan ${Math.abs(diff)} bpm düşük`)
      }
    }
  }

  // Sleep duration comparison
  const currentSleep = Number(wellness.sleepSecs)
  if (Number.isFinite(currentSleep) && currentSleep > 0) {
    const priorSleeps = prior
      .map(w => Number(w.sleepSecs))
      .filter(v => Number.isFinite(v) && v > 0)
    if (priorSleeps.length >= 1) {
      const avgSleep = priorSleeps.reduce((a, b) => a + b, 0) / priorSleeps.length
      const diffMinutes = Math.round((currentSleep - avgSleep) / 60)
      if (diffMinutes <= -30) {
        comparisons.push(`uyku süresi ortalamadan ${Math.abs(diffMinutes)} dk kısa`)
      }
    }
  }

  return comparisons
}

function getRecoveryMetrics(wellness) {
  if (!wellness) return []
  const metrics = []
  const defaultMetrics = [
    { key: 'sleepSecs', label: 'Uyku süresi' },
    { key: 'sleepScore', label: 'Uyku skoru' },
    { key: 'sleepQuality', label: 'Uyku kalitesi' },
    { key: 'hrvSDNN', label: 'HRV SDNN' },
    { key: 'hrv', label: 'HRV' },
    { key: 'restingHR', label: 'Dinlenik nabız', unit: 'bpm' },
    { key: 'avgSleepingHR', label: 'Uykuda ort. nabız', unit: 'bpm' },
    { key: 'readiness', label: 'Hazır oluş' },
    { key: 'fatigue', label: 'Yorgunluk' },
    { key: 'soreness', label: 'Kas ağrısı' },
    { key: 'stress', label: 'Stres' },
    { key: 'mood', label: 'Ruh hali' },
  ]
  for (const def of defaultMetrics) {
    const value = wellness[def.key]
    if (value !== undefined && value !== null) {
      metrics.push({
        key: def.key,
        label: def.label,
        value: typeof def.format === 'function' ? def.format(value) : value,
      })
    }
  }
  return metrics
}

function capitalize(value) {
  return value ? value[0].toLocaleUpperCase('tr-TR') + value.slice(1) : value
}