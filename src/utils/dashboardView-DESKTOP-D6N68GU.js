const DAY_IN_MS = 24 * 60 * 60 * 1000
const INSUFFICIENT_ACTIVITY_DATA = 'Haftalık karşılaştırma için yeterli etkinlik verisi yok.'

export function paginateRecords(records, requestedPage, pageSize) {
  if (!Number.isInteger(pageSize) || pageSize < 1) {
    throw new RangeError('pageSize must be a positive integer')
  }

  const rows = Array.isArray(records) ? records : []
  const pageCount = Math.ceil(rows.length / pageSize)
  const page = pageCount
    ? Math.max(1, Math.min(pageCount, Math.trunc(Number(requestedPage)) || 1))
    : 1
  const start = (page - 1) * pageSize

  return {
    items: rows.slice(start, start + pageSize),
    page,
    pageCount,
    total: rows.length,
  }
}

export function formatRecordValue(value) {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

/**
 * CTL/ATL/TSB eğilimini insan diliyle yorumlar.
 * Dönen nesne: { ctlDelta, ctlDirection, ctlChangePct, atlDelta, tsbDelta, verdict, summary }
 * - ctlDirection: 'improving' | 'declining' | 'stable'
 * - verdict: kısa Türkçe cümle (ör. "Kondisyonunuz iyileşiyor.")
 * - summary: CTL/ATL/TSB'deki değişikliklerin ne anlama geldiği açıklaması
 */
export function getFitnessTrendInsight(fitnessRows) {
  const rows = (Array.isArray(fitnessRows) ? fitnessRows : [])
    .map(row => ({
      date: row?.date,
      ctl: row?.ctl === null || row?.ctl === undefined || row?.ctl === '' ? null : Number(row.ctl),
      atl: row?.atl === null || row?.atl === undefined || row?.atl === '' ? null : Number(row.atl),
      tsb:
        row?.tsb === null || row?.tsb === undefined || row?.tsb === ''
          ? null
          : Number(row.tsb),
    }))
    .filter(row => row.date && Number.isFinite(new Date(row.date).valueOf()))
    .sort((a, b) => a.date.localeCompare(b.date))

  const latest = rows.at(-1)
  if (!latest || latest.ctl === null) {
    return {
      ctlDelta: null,
      ctlDirection: 'stable',
      ctlChangePct: null,
      atlDelta: null,
      tsbDelta: null,
      verdict: 'Kondisyon eğilimi yorumlanamıyor. Henüz yeterli CTL kaydı yok.',
      summary: 'CTL (kalıcı kondisyon) veriniz henüz yetersiz. Daha fazla etkinlik senkronize edildikçe eğilim görünür.',
    }
  }

  const cutoff = new Date(new Date(latest.date).valueOf() - 7 * DAY_IN_MS).toISOString().slice(0, 10)
  const baseline = rows.filter(row => row.date <= cutoff).at(-1)
  if (!baseline || baseline.ctl === null) {
    return {
      ctlDelta: null,
      ctlDirection: 'stable',
      ctlChangePct: null,
      atlDelta: null,
      tsbDelta: null,
      verdict: 'Kondisyon eğilimi yorumlanamıyor. 7 günlük başlangıç kaydı yok.',
      summary: 'CTL karşılaştırması için en az 7 günlük geçmiş kayıt gereklidir.',
    }
  }

  const ctlDelta = latest.ctl - baseline.ctl
  const ctlBase = Math.abs(baseline.ctl)
  const ctlChangePct = ctlBase > 0 ? (ctlDelta / ctlBase) * 100 : 0

  let ctlDirection = 'stable'
  if (ctlDelta > 1) ctlDirection = 'improving'
  else if (ctlDelta < -1) ctlDirection = 'declining'

  const atlLatest = latest.atl ?? null
  const atlBaseline = baseline.atl ?? null
  const atlDelta = atlLatest !== null && atlBaseline !== null ? atlLatest - atlBaseline : null

  const tsbLatest = latest.tsb ?? null
  const tsbBaseline = baseline.tsb ?? null
  const tsbDelta = tsbLatest !== null && tsbBaseline !== null ? tsbLatest - tsbBaseline : null

  const formattedDelta = Math.abs(ctlDelta).toLocaleString('tr-TR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  const sign = ctlDelta >= 0 ? '+' : '−'

  let verdict = ''
  let summary = ''

  if (ctlDirection === 'improving') {
    verdict = 'Kondisyonunuz iyileşiyor.'
    summary = `Son 7 günde CTL'nız ${sign}${formattedDelta} puan artarak ${latest.ctl.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} seviyesine ulaştı. Kalıcı kondisyonunuz yükseliyor; bu genellikle düzenli antrenman yükünün pozitif etki gösterdiği anlamına gelir.`
    if (atlDelta !== null && atlDelta > 0) {
      summary += ` Kısa dönem yükünüz (ATL) da ${atlDelta.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} puan arttı, bu yüzden toparlanmanızı izlemeye devam edin.`
    }
  } else if (ctlDirection === 'declining') {
    verdict = 'Kondisyonunuz düşüş trendinde.'
    summary = `Son 7 günde CTL'nız ${sign}${formattedDelta} puan düşerek ${latest.ctl.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} seviyesine geldi. Kalıcı kondisyonunuz azalıyor; bu genellikle antrenman yükünüzün azalması veya toparlanma odaklı bir süreçte olduğunuz anlamına gelebilir.`
  } else {
    verdict = 'Kondisyonunuz stabil.'
    summary = `Son 7 günde CTL'nız ${latest.ctl.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} seviyesinde neredeyse değişmedi. Kalıcı kondisyonunuz düz bir çizgi seyrediyor.`
  }

  if (tsbDelta !== null) {
    const tsbSign = tsbDelta >= 0 ? '+' : '−'
    summary += ` Form dengesi (TSB) ${tsbSign}${Math.abs(tsbDelta).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} puan değişerek ${tsbLatest.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}'de.`
    if (tsbLatest < -15) {
      summary += ' Belirgin yorgunluk riski var; hafif günler planlamayı düşünün.'
    } else if (tsbLatest > 15) {
      summary += ' Yük düşük bir dönemde olabilirsiniz; düzenli antrenman sürdürmeye devam edin.'
    }
  }

  return {
    ctlDelta,
    ctlDirection,
    ctlChangePct,
    atlDelta,
    tsbDelta,
    verdict,
    summary,
  }
}

export function getWeeklyActivityInsight(activities, now = new Date()) {
  const nowMs = now.valueOf()
  if (!Number.isFinite(nowMs)) return INSUFFICIENT_ACTIVITY_DATA

  const currentStart = nowMs - 7 * DAY_IN_MS
  const previousStart = nowMs - 14 * DAY_IN_MS
  let currentDistance = 0
  let previousDistance = 0
  let currentCount = 0
  let previousCount = 0

  for (const activity of Array.isArray(activities) ? activities : []) {
    const dateValue = activity?.start_date_local || activity?.start_date || activity?.date
    const date = new Date(dateValue).valueOf()
    const rawDistance = activity?.distance
    const distance = rawDistance === null || rawDistance === undefined || rawDistance === '' ? NaN : Number(rawDistance)
    if (!Number.isFinite(date) || !Number.isFinite(distance) || distance < 0 || date > nowMs) continue

    if (date > currentStart) {
      currentDistance += distance
      currentCount += 1
    } else if (date > previousStart && date <= currentStart) {
      previousDistance += distance
      previousCount += 1
    }
  }

  if (!currentCount || !previousCount) return INSUFFICIENT_ACTIVITY_DATA

  const currentKm = (currentDistance / 1000).toLocaleString('tr-TR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  const previousKm = (previousDistance / 1000).toLocaleString('tr-TR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  const change = previousDistance
    ? ` (${currentDistance >= previousDistance ? '+' : ''}${Math.round((currentDistance - previousDistance) / previousDistance * 100)}%)`
    : ''

  return `Etkinlik mesafesi son 7 günde ${currentKm} km; önceki 7 günde ${previousKm} km${change}.`
}
