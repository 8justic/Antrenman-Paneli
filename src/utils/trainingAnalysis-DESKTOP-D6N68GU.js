const numberOrNull = value => {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

const asArray = value => Array.isArray(value) ? value : []

export function toDateKey(value) {
  if (!value && value !== 0) return ''

  const parsed = new Date(value)
  if (Number.isNaN(parsed.valueOf())) {
    const asString = String(value)
    return asString.length >= 10 ? asString.slice(0, 10) : ''
  }

  const year = parsed.getFullYear()
  const month = String(parsed.getMonth() + 1).padStart(2, '0')
  const day = String(parsed.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function normalizeFitnessRows(rows = []) {
  return asArray(rows).map(row => {
    const ctl = numberOrNull(row?.ctl ?? row?.CTL)
    const atl = numberOrNull(row?.atl ?? row?.ATL)
    return {
      date: toDateKey(row?.date || row?.id),
      ctl,
      atl,
      tsb: numberOrNull(row?.tsb ?? row?.TSB) ?? (ctl !== null && atl !== null ? ctl - atl : null),
      vo2max: numberOrNull(row?.vo2max ?? row?.vo2_max ?? row?.vo2max_estimate),
    }
  }).filter(row => row.date).sort((a, b) => a.date.localeCompare(b.date))
}

export function getLatestFitnessMetrics(rows = []) {
  return [...asArray(rows)].reverse().find(row => (
    row?.ctl != null || row?.atl != null || row?.tsb != null
  )) || {}
}

/**
 * Seçilen günün sonundaki (o tarihe kadarki en güncel) fitness değerlerini döndürür.
 * Geçmiş bir rapor dönemi için bugünkü CTL/ATL/TSB değerlerinin kullanılmasını engeller.
 */
export function getFitnessMetricsForDate(rows = [], endKey = '') {
  const key = toDateKey(endKey)
  if (!key) return null

  const row = [...asArray(rows)].reverse().find(item => {
    const rowKey = toDateKey(item?.date || item?.id)
    return rowKey && rowKey <= key && (
      item?.ctl != null || item?.atl != null || item?.tsb != null
    )
  })

  return row
    ? { ctl: row.ctl ?? null, atl: row.atl ?? null, tsb: row.tsb ?? null }
    : null
}

/**
 * Fitness kayıtlarını son N takvim ayına daraltır.
 * Tarihi okunamayan veya aralık dışında kalan satırlar atılır.
 */
export function filterFitnessHistory(rows = [], now = new Date(), months = 6) {
  const safeNow = now instanceof Date && !Number.isNaN(now.valueOf()) ? now : new Date()
  const monthCount = Number.isInteger(months) && months > 0 ? months : 6
  const cutoff = new Date(safeNow.getFullYear(), safeNow.getMonth() - monthCount, safeNow.getDate())
  const cutoffKey = toDateKey(cutoff)
  const nowKey = toDateKey(safeNow)

  return asArray(rows).filter(row => {
    const key = toDateKey(row?.date || row?.id)
    return key && key >= cutoffKey && key <= nowKey
  })
}

export function formatMetricValue(value) {
  const metric = numberOrNull(value)
  return metric === null ? '—' : metric.toLocaleString('tr-TR', { maximumFractionDigits: 1 })
}

export function normalizeWellnessRows(rows = []) {
  return [...asArray(rows)].sort((a, b) => toDateKey(b?.date || b?.id).localeCompare(toDateKey(a?.date || a?.id)))
}

export function normalizeActivities(rows = []) {
  return [...asArray(rows)].sort((a, b) => new Date(b?.start_date_local || b?.start_date || b?.date || 0) - new Date(a?.start_date_local || a?.start_date || a?.date || 0))
}

export function formatDistance(meters) {
  const distance = numberOrNull(meters)
  return distance === null ? '—' : (distance / 1000).toFixed(2)
}

export function formatDuration(seconds) {
  const duration = numberOrNull(seconds)
  if (duration === null) return '—'
  const minutes = Math.round(duration / 60)
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`
}

export function formatPace(secondsPerKm) {
  const pace = numberOrNull(secondsPerKm)
  if (pace === null || pace <= 0) return '—'
  const rounded = Math.round(pace)
  return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, '0')}/km`
}

const average = values => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null
export function getRaceReadiness({ activities = [], fitnessData = [], wellnessData = [], raceDate }) {
  const now = new Date()
  const race = new Date(`${raceDate}T00:00:00`)
  const daysToRace = Math.ceil((race - new Date(`${toDateKey(now)}T00:00:00`)) / 86400000)
  const runs = normalizeActivities(activities).filter(activity => /run|treadmill|trail/i.test(activity.type || activity.sport || activity.activity_type || ''))
  const safeFitness = normalizeFitnessRows(Array.isArray(fitnessData) ? fitnessData : [])
  const safeWellness = normalizeWellnessRows(Array.isArray(wellnessData) ? wellnessData : [])
  const recentRuns = runs.filter(activity => {
    const date = new Date(activity.start_date_local || activity.start_date || activity.date)
    const ageDays = (now - date) / 86400000
    return !Number.isNaN(date.valueOf()) && ageDays >= 0 && ageDays <= 42
  })
  const distanceInKm = activity => numberOrNull(activity.distance) === null ? 0 : Number(activity.distance) / 1000
  const longestRecentRun = Math.max(0, ...recentRuns.map(distanceInKm))
  const weeklyKm = Array.from({ length: 6 }, (_, index) => {
    const end = new Date(now)
    end.setDate(end.getDate() - index * 7)
    const start = new Date(end)
    start.setDate(start.getDate() - 7)
    return recentRuns.filter(activity => {
      const date = new Date(activity.start_date_local || activity.start_date || activity.date)
      return date <= end && date > start
    }).reduce((sum, activity) => sum + distanceInKm(activity), 0)
  })
  const currentWeeklyKm = weeklyKm[0] || 0
  const previousWeeklyKm = weeklyKm[1] || 0
  const recentLoad = safeFitness.at(-1) || {}
  const latestWellness = safeWellness[0] || {}
  const ctl = numberOrNull(recentLoad.ctl ?? latestWellness.ctl)
  const atl = numberOrNull(recentLoad.atl ?? latestWellness.atl)
  const tsb = numberOrNull(recentLoad.tsb ?? latestWellness.tsb) ?? (ctl !== null && atl !== null ? ctl - atl : null)
  const vo2max = numberOrNull(recentLoad.vo2max ?? latestWellness.vo2max)
  const loadRatio = ctl && atl ? atl / ctl : null
  const sleepScore = numberOrNull(latestWellness.sleep_score ?? latestWellness.sleepScore)
  const restingHr = numberOrNull(latestWellness.resting_hr ?? latestWellness.restingHR)
  const runCount = recentRuns.length
  let score = 0
  if (longestRecentRun >= 15) score += 40
  else if (longestRecentRun >= 12) score += 32
  else if (longestRecentRun >= 9) score += 24
  else if (longestRecentRun >= 6) score += 15
  else if (longestRecentRun > 0) score += 7
  if (runCount >= 12) score += 20
  else if (runCount >= 8) score += 16
  else if (runCount >= 4) score += 11
  else if (runCount > 0) score += 5
  if (currentWeeklyKm >= 25) score += 20
  else if (currentWeeklyKm >= 18) score += 16
  else if (currentWeeklyKm >= 10) score += 11
  else if (currentWeeklyKm > 0) score += 5
  if (loadRatio !== null) score += loadRatio <= 1.1 ? 10 : loadRatio <= 1.3 ? 6 : 2
  if (tsb !== null) score += tsb >= -10 && tsb <= 15 ? 10 : 5
  else score = Math.max(0, score - 10)
  score = Math.min(100, score)

  let level = 'Daha fazla veri gerekli'
  if (recentRuns.length >= 3) {
    level = score >= 80 ? 'Çok iyi hazırlanmış' : score >= 60 ? 'İyi yolda' : score >= 40 ? 'Gelişim gerekiyor' : 'Yetersiz veri/yük'
  }

  const recommendations = []
  if (!runs.length) recommendations.push('Koşu antrenmanı kaydı bulunamadı; Intervals.icu etkinlik türlerinin senkronize olduğunu doğrulayın.')
  else if (longestRecentRun < 12) recommendations.push('Son 6 haftada 12 km+ uzun koşu görünmüyor. Yarışa yeterli süre varsa, toparlanma odaklı ilerleyerek uzun koşuyu kademeli artırın.')
  else recommendations.push(`Son 6 haftadaki en uzun koşunuz ${longestRecentRun.toFixed(1)} km; 15K mesafesine özgü dayanıklılık temeli mevcut.`)
  if (currentWeeklyKm > 0 && previousWeeklyKm > 0 && currentWeeklyKm > previousWeeklyKm * 1.3) recommendations.push('Haftalık koşu hacmi önceki haftaya göre %30’dan fazla artmış; yükü kontrollü artırıp toparlanmaya öncelik verin.')
  if (loadRatio !== null && loadRatio > 1.3) recommendations.push('Kısa dönem yükü (ATL), uzun dönem kondisyonun (CTL) belirgin üzerinde; yoğunluğu azaltın ve yorgunluk belirtilerini izleyin.')
  else if (tsb !== null && tsb < -15) recommendations.push('TSB belirgin negatif; zor antrenmanlar yerine toparlanma günleri planlayın.')
  else if (tsb !== null && tsb > 15) recommendations.push('TSB yüksek ve yakın dönemde yük düşük olabilir; yarışa hâlâ zaman varsa düzenli, kademeli antrenman sürdürün.')
  if (sleepScore !== null && sleepScore < 65) recommendations.push('Son uyku skoru düşük; antrenman kararında uyku ve öznel yorgunluğu dikkate alın.')
  if (restingHr !== null) recommendations.push(`Son kaydedilen dinlenik nabız: ${restingHr} bpm; bunu kişisel bazal değerinizle karşılaştırın.`)
  if (vo2max !== null) recommendations.push(`Intervals.icu VO₂max kaydı: ${vo2max} ml/kg/dk; bunu tek başına 15K yarış temposu tahmini olarak yorumlamayın.`)
  if (daysToRace < 0) recommendations.push('Belirtilen yarış tarihi geçmiş. Bir sonraki 1 Kasım yarış yılını seçin.')
  if (ctl === null || atl === null) recommendations.push('Intervals.icu yanıtında CTL/ATL fitness serisi yer almıyor; antrenman yükü bölümünü Intervals.icu fitness-model-events veya aktivite yüklerinden tamamlamak gerekir.')
  else if (daysToRace <= 14) recommendations.push('Yarış yaklaşıyor: hacmi azaltın, kısa ve tanıdık canlılık çalışmaları yapın; yeni antrenman denemeyin.')

  const paceSamples = recentRuns.map(activity => {
    const distance = numberOrNull(activity.distance)
    const duration = numberOrNull(activity.moving_time)
    return distance > 0 && duration > 0 ? duration / (distance / 1000) : null
  }).filter(value => value !== null && value < 900)

  return {
    score,
    level,
    daysToRace,
    longestRecentRun,
    currentWeeklyKm,
    previousWeeklyKm,
    runCount,
    ctl,
    atl,
    tsb,
    vo2max,
    loadRatio,
    sleepScore,
    restingHr,
    estimatedPace: average(paceSamples),
    recommendations,
    caveat: 'Bu gösterge yalnızca yük ve kayıtlı koşu hacmine dayalı yaklaşık bir planlama yardımcısıdır; yarış sonucu, sakatlık riski veya tıbbi uygunluk tahmini değildir.',
  }
}
