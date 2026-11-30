import { formatPace } from './trainingAnalysis.js'
import { formatSplitDuration } from './activityIntervals.js'

const numberFormat = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 })

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

const DAY_IN_MS = 24 * 60 * 60 * 1000

function pad2(value) {
  return String(value).padStart(2, '0')
}

function dateToKey(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

function parseDateKey(key) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ''))
  if (!match) return null
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return dateToKey(date) === key ? date : null
}

/**
 * 'YYYY-MM-DD' (veya Date) değerini doğrulanmış gün anahtarına çevirir.
 */
export function toDateKey(value) {
  if (value instanceof Date) return Number.isNaN(value.valueOf()) ? '' : dateToKey(value)
  if (!value) return ''
  const key = String(value).slice(0, 10)
  return parseDateKey(key) ? key : ''
}

export function formatSummaryDate(value) {
  if (!value) return ''
  const key = toDateKey(value)
  const date = key ? parseDateKey(key) : value instanceof Date ? value : new Date(value)
  if (!date || Number.isNaN(date.valueOf())) return ''
  return date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' })
}

function formatActivityDate(value) {
  return formatSummaryDate(value)
}

function avgOf(rows, pick) {
  const values = rows
    .map(pick)
    .map(v => (v != null && Number.isFinite(Number(v)) ? Number(v) : null))
    .filter(v => v !== null)
  return values.length ? values.reduce((s, v) => s + v, 0) / values.length : null
}

function isRunningActivity(activity) {
  const sport = String(activity?.type || activity?.sport || activity?.activity_type || '').toLocaleLowerCase()
  return /\b(run|running|treadmill|trail|course|koşu)\b/.test(sport)
}

function formatActivityPace(activity) {
  if (!isRunningActivity(activity)) return '—'
  const speed = Number(activity?.average_speed)
  if (!Number.isFinite(speed) || speed <= 0) return '—'
  return formatPace(1000 / speed)
}

/**
 * Takvim haftası başlangıcı (Pazartesi 00:00, yerel saat).
 */
function startOfWeek(now) {
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const mondayOffset = (startOfDay.getDay() + 6) % 7
  return new Date(startOfDay.getFullYear(), startOfDay.getMonth(), startOfDay.getDate() - mondayOffset)
}

/**
 * Varsayılan rapor aralığı: bu takvim haftası (Pazartesi – bugün).
 */
export function getDefaultSummaryRange(now = new Date()) {
  const safeNow = now instanceof Date && !Number.isNaN(now.valueOf()) ? now : new Date()
  return {
    startKey: dateToKey(startOfWeek(safeNow)),
    endKey: dateToKey(safeNow),
  }
}

/**
 * Rapor için başlangıç/bitiş aralığını çözer. Boş bırakılan uçlar
 * varsayılan takvim haftasına düşer; ters sıralama `error` döndürür.
 */
export function resolveSummaryRange({ now = new Date(), rangeStart = '', rangeEnd = '' } = {}) {
  const defaults = getDefaultSummaryRange(now)
  const startKey = toDateKey(rangeStart) || defaults.startKey
  const endKey = toDateKey(rangeEnd) || defaults.endKey
  const startDate = parseDateKey(startKey) || parseDateKey(defaults.startKey)
  const endDate = parseDateKey(endKey) || parseDateKey(defaults.endKey)
  const error = endDate < startDate ? 'Bitiş tarihi başlangıç tarihinden önce olamaz.' : ''
  const dayAfterEnd = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate() + 1)

  return {
    startKey,
    endKey,
    startMs: startDate.valueOf(),
    endMs: dayAfterEnd.valueOf() - 1,
    days: error ? 0 : Math.round((endDate - startDate) / DAY_IN_MS) + 1,
    isDefault: startKey === defaults.startKey && endKey === defaults.endKey,
    error,
  }
}

export function filterActivitiesInRange(activities, range) {
  if (!range || range.error || !Number.isFinite(range.startMs) || !Number.isFinite(range.endMs)) return []
  return (Array.isArray(activities) ? activities : []).filter(activity => {
    const timestamp = new Date(activity?.start_date_local || activity?.start_date || activity?.date || 0).valueOf()
    return Number.isFinite(timestamp) && timestamp >= range.startMs && timestamp <= range.endMs
  })
}

export function filterWellnessInRange(wellness, range) {
  if (!range || range.error) return []
  return (Array.isArray(wellness) ? wellness : []).filter(row => {
    const key = toDateKey(row?.date || row?.id)
    return key && key >= range.startKey && key <= range.endKey
  })
}

export function filterWeekActivities(activities, now = new Date()) {
  return filterActivitiesInRange(activities, resolveSummaryRange({ now }))
}

export function filterWeekWellness(wellness, now = new Date()) {
  return filterWellnessInRange(wellness, resolveSummaryRange({ now }))
}

export function buildWeeklySummaryHTML({
  activities = [],
  wellness = [],
  athleteNote = '',
  loadSummary = null,
  now = new Date(),
  rangeStart = '',
  rangeEnd = '',
} = {}) {
  const range = resolveSummaryRange({ now, rangeStart, rangeEnd })
  if (range.error) throw new RangeError(range.error)

  const weekActivities = filterActivitiesInRange(activities, range)
  const weekWellness = filterWellnessInRange(wellness, range)

  const totalDistanceM = weekActivities.reduce((sum, a) => sum + (Number(a?.distance || 0) || 0), 0)
  const totalDurationS = weekActivities.reduce((sum, a) => sum + (Number(a?.moving_time || a?.elapsed_time || 0) || 0), 0)
  const activityCount = weekActivities.length

  const avgHr = avgOf(weekActivities, a => a?.average_heartrate)

  const loadValues = weekActivities
    .map(a => Number(a?.icu_training_load ?? a?.training_load))
    .filter(value => Number.isFinite(value) && value >= 0)
  const totalLoad = loadValues.length ? loadValues.reduce((sum, value) => sum + value, 0) : null

  const ctl = loadSummary?.ctl != null && Number.isFinite(Number(loadSummary.ctl)) ? Number(loadSummary.ctl) : null
  const atl = loadSummary?.atl != null && Number.isFinite(Number(loadSummary.atl)) ? Number(loadSummary.atl) : null
  const tsb = loadSummary?.tsb != null && Number.isFinite(Number(loadSummary.tsb)) ? Number(loadSummary.tsb) : null

  const wellnessDates = weekWellness.map(w => w?.date || w?.id).filter(Boolean)
  const avgRestingHr = avgOf(weekWellness, w => w?.restingHR ?? w?.resting_hr)
  const avgHrv = avgOf(weekWellness, w => w?.hrvSDNN ?? w?.hrv)
  const avgSleepScore = avgOf(weekWellness, w => w?.sleepScore ?? w?.sleep_score)
  const stepsValues = weekWellness
    .map(w => (w?.steps != null && Number.isFinite(Number(w.steps)) ? Number(w.steps) : null))
    .filter(v => v !== null)
  const totalSteps = stepsValues.length ? stepsValues.reduce((s, v) => s + v, 0) : null

  const safeAthleteNote = String(athleteNote || '').trim()
  const fmtLoadMetric = value => (value === null ? '—' : numberFormat.format(value))

  return `
      <!DOCTYPE html>
      <html lang="tr">
      <head>
        <meta charset="utf-8">
        <title>${range.isDefault ? 'Haftalık Özet' : 'Antrenman Özeti'} - ${formatActivityDate(range.endKey)}</title>
        <style>
          @page { size: A4; margin: 15mm; }
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 11px; color: #111; }
          h1 { font-size: 16px; margin: 0 0 4px; color: #126f55; }
          h2 { font-size: 13px; margin: 12px 0 6px; color: #126f55; border-bottom: 1px solid #ddd; padding-bottom: 3px; }
          .meta { font-size: 10px; color: #555; margin-bottom: 12px; }
          table { width: 100%; border-collapse: collapse; margin: 8px 0; font-size: 10px; }
          th, td { border: 1px solid #ddd; padding: 4px 6px; text-align: left; }
          th { background: #f5f5f4; font-weight: 700; color: #333; }
          .summary-box { background: #f1f5f9; border-radius: 6px; padding: 10px; margin: 8px 0; border-left: 3px solid #22c55e; }
          .summary-box .row { display: flex; justify-content: space-between; font-size: 10px; margin: 3px 0; }
          .summary-box .label { color: #64748b; }
          .summary-box .value { font-weight: 700; color: #0f172a; }
          .activity-table { margin-top: 8px; }
          .no-data { color: #64748b; font-style: italic; }
          .athlete-note { white-space: normal; }
          .footer { margin-top: 20px; font-size: 8px; color: #888; border-top: 1px solid #ddd; padding-top: 8px; }
        </style>
      </head>
      <body>
        <h1>${range.isDefault ? 'Haftalık Antrenman Özeti' : 'Antrenman Özeti'}</h1>
        <div class="meta">
          Dönem: ${formatActivityDate(range.startKey)} – ${formatActivityDate(range.endKey)} ${range.isDefault ? '(Bu Hafta)' : `(${range.days} gün)`}
        </div>

        <div class="summary-box">
          <div class="row"><span class="label">Toplam Etkinlik:</span><span class="value">${activityCount}</span></div>
          <div class="row"><span class="label">Toplam Mesafe:</span><span class="value">${(totalDistanceM / 1000).toFixed(2)} km</span></div>
          <div class="row"><span class="label">Toplam Süre:</span><span class="value">${formatSplitDuration(totalDurationS)}</span></div>
          ${avgHr != null ? `<div class="row"><span class="label">Ortalama Nabız:</span><span class="value">${numberFormat.format(avgHr)} bpm</span></div>` : ''}
          ${totalLoad != null ? `<div class="row"><span class="label">Toplam Antrenman Yükü:</span><span class="value">${numberFormat.format(totalLoad)}</span></div>` : ''}
          ${ctl != null || atl != null || tsb != null
            ? `<div class="row"><span class="label">Fitness (CTL / ATL / TSB):</span><span class="value">${fmtLoadMetric(ctl)} / ${fmtLoadMetric(atl)} / ${fmtLoadMetric(tsb)}</span></div>`
            : ''}
          <div class="row"><span class="label">Wellness Kayıt:</span><span class="value">${wellnessDates.length} gün</span></div>
          ${avgRestingHr != null ? `<div class="row"><span class="label">Ort. Dinlenik Nabız:</span><span class="value">${numberFormat.format(avgRestingHr)} bpm</span></div>` : ''}
          ${avgHrv != null ? `<div class="row"><span class="label">Ort. HRV:</span><span class="value">${numberFormat.format(avgHrv)} ms</span></div>` : ''}
          ${avgSleepScore != null ? `<div class="row"><span class="label">Ort. Uyku Skoru:</span><span class="value">${numberFormat.format(avgSleepScore)}</span></div>` : ''}
          ${totalSteps != null ? `<div class="row"><span class="label">Toplam Adım:</span><span class="value">${numberFormat.format(totalSteps)}</span></div>` : ''}
        </div>

        <h2>Etkinlikler</h2>
        ${weekActivities.length > 0 ? `
        <table class="activity-table">
          <thead><tr><th>Tarih</th><th>Etkinlik</th><th>Tür</th><th>Mesafe</th><th>Süre</th><th>Pace</th><th>Ort. Nabız</th></tr></thead>
          <tbody>
            ${weekActivities.map(a => `
              <tr>
                <td>${escapeHtml(formatActivityDate(a?.start_date_local || a?.start_date || a?.date))}</td>
                <td>${escapeHtml(a?.name || a?.type || '—')}</td>
                <td>${escapeHtml(a?.type || a?.sport || '—')}</td>
                <td>${a?.distance ? `${(Number(a.distance) / 1000).toFixed(2)} km` : '—'}</td>
                <td>${a?.moving_time ? formatSplitDuration(a.moving_time) : '—'}</td>
                <td>${escapeHtml(formatActivityPace(a))}</td>
                <td>${a?.average_heartrate != null ? `${numberFormat.format(a.average_heartrate)} bpm` : '—'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        ` : `<p class="no-data">Bu dönemde etkinlik kaydı bulunamadı.</p>`}

        <h2>Wellness Verileri</h2>
        ${weekWellness.length > 0 ? `
        <table>
          <thead><tr>
            <th>Tarih</th><th>Dinlenik Nabız</th><th>HRV</th><th>Uyku Skoru</th><th>Uyku Süresi</th><th>Hazır Oluş</th><th>Stres</th><th>Adım</th><th>SpO₂</th>
          </tr></thead>
          <tbody>
            ${weekWellness.map(w => {
              const restingHr = w?.restingHR ?? w?.resting_hr
              const hrv = w?.hrvSDNN ?? w?.hrv
              const sleepScore = w?.sleepScore ?? w?.sleep_score
              const sleepSecs = w?.sleepSecs
              const fmt = (v, unit = '') => v != null && Number.isFinite(Number(v)) ? numberFormat.format(Number(v)) + unit : '—'
              const sleepText = sleepSecs != null && Number.isFinite(Number(sleepSecs))
                ? `${Math.floor(Number(sleepSecs) / 3600)}s ${Math.round((Number(sleepSecs) % 3600) / 60)}dk`
                : '—'
              return `<tr>
                <td>${escapeHtml(formatActivityDate(w?.date || w?.id))}</td>
                <td>${fmt(restingHr, ' bpm')}</td>
                <td>${fmt(hrv, ' ms')}</td>
                <td>${fmt(sleepScore)}</td>
                <td>${sleepText}</td>
                <td>${fmt(w?.readiness)}</td>
                <td>${fmt(w?.stress)}</td>
                <td>${fmt(w?.steps)}</td>
                <td>${fmt(w?.spO2, '%')}</td>
              </tr>`
            }).join('')}
          </tbody>
        </table>
        ` : `<p class="no-data">Bu dönemde wellness kaydı bulunamadı.</p>`}

        ${safeAthleteNote ? `<div class="summary-box athlete-note"><strong>Sporcu Notu:</strong><br>${escapeHtml(safeAthleteNote).replace(/\n/g, '<br>')}</div>` : ''}

        <div class="footer">Bu rapor Intervals.icu verilerinden yerel olarak hazırlanmıştır. Tıbbi teşhis değildir.</div>
      </body>
      </html>
    `
}

/**
 * Pop-up engellendiğinde (veya Electron gibi ortamlarda yeni pencere
 * açılamadığında) raporu gizli bir iframe içinde yazdırır.
 */
function printViaHiddenFrame(printContent) {
  if (typeof document === 'undefined' || !document?.body || typeof document.createElement !== 'function') {
    return false
  }

  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.setAttribute('tabindex', '-1')
  frame.style.position = 'fixed'
  frame.style.right = '0'
  frame.style.bottom = '0'
  frame.style.width = '0'
  frame.style.height = '0'
  frame.style.border = '0'
  frame.style.visibility = 'hidden'

  document.body.appendChild(frame)

  const frameDocument = frame.contentDocument || frame.contentWindow?.document
  const frameWindow = frame.contentWindow
  if (!frameDocument || !frameWindow || typeof frameWindow.print !== 'function') {
    frame.remove?.()
    return false
  }

  frameDocument.open()
  frameDocument.write(printContent)
  frameDocument.close()

  setTimeout(() => {
    try {
      frameWindow.focus()
      frameWindow.print()
    } finally {
      setTimeout(() => frame.remove?.(), 1000)
    }
  }, 200)

  return true
}

export function openWeeklySummaryPrint({
  activities = [],
  wellness = [],
  athleteNote = '',
  loadSummary = null,
  now = new Date(),
  rangeStart = '',
  rangeEnd = '',
} = {}) {
  const printContent = buildWeeklySummaryHTML({
    activities,
    wellness,
    athleteNote,
    loadSummary,
    now,
    rangeStart,
    rangeEnd,
  })

  let win = null
  try {
    win = typeof window !== 'undefined' && typeof window.open === 'function'
      ? window.open('', '_blank')
      : null
  } catch {
    win = null
  }

  if (win?.document) {
    win.document.write(printContent)
    win.document.close()
    win.focus?.()
    setTimeout(() => { win.print?.(); win.close?.() }, 500)
    return true
  }

  return printViaHiddenFrame(printContent)
}
