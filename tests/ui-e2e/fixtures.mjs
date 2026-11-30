/**
 * E2E test verisi üreteci.
 * Intervals.icu API yanıt biçiminde (ham) veri üretir; uygulama kendi
 * normalize katmanını uygular.
 */

function pad(value) {
  return String(value).padStart(2, '0')
}

/** Verilen gün sayısı kadar önceye göre YYYY-MM-DD anahtarı üretir. */
export function dateKey(daysAgo, baseDate = new Date()) {
  const date = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() - daysAgo)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Yerel saatli ISO başlangıç etiketi üretir. */
export function localDateTimeKey(daysAgo, hour, minute) {
  const date = new Date()
  date.setDate(date.getDate() - daysAgo)
  const y = date.getFullYear()
  const m = pad(date.getMonth() + 1)
  const d = pad(date.getDate())
  return `${y}-${m}-${d}T${pad(hour)}:${pad(minute)}:00`
}

const ACTIVITY_TEMPLATES = [
  // [ad, tür, mesafe(m), süre(sn), ortalama nabız, maks nabız, yük, saat, dakika]
  ['Kolay Koşu', 'Run', 8000, 2760, 138, 152, 62, 7, 0],
  ['Tempo Koşu', 'Run', 10000, 3000, 158, 176, 95, 7, 30],
  ['Uzun Koşu', 'Run', 16000, 5520, 148, 172, 165, 9, 0],
  ['Yol Bisikleti', 'Ride', 42000, 5400, 142, 168, 130, 10, 0],
  ['İçerde Bisiklet', 'Ride', 22000, 3600, 150, 178, 105, 19, 0],
  ['Yüzme', 'Swim', 2000, 2400, 128, 158, 70, 18, 0],
  ['Yürüyüş', 'Walk', 5000, 3300, 96, 112, 28, 11, 0],
  ['Güç Antrenmanı', 'WeightTraining', 0, 3600, 108, 148, 52, 20, 0],
  ['Yoga', 'Yoga', 0, 3000, 82, 98, 22, 21, 0],
]

/**
 * Belirli bir gün aralığı için aktivite listesi üretir.
 * Her gün için 1 aktivite, 3 günde bir interval tipinde koşu yer alır.
 */
export function buildActivities(days = 84) {
  const activities = []
  let id = 1000

  for (let ago = days; ago >= 0; ago -= 1) {
    // Haftada 1 dinlenme günü
    const dow = new Date(Date.now() - ago * 86400000).getDay()
    if (ago > 0 && (dow === 0 || dow === 3)) continue

    const index = (days - ago) % ACTIVITY_TEMPLATES.length
    const [name, type, distance, duration, avgHr, maxHr, load, hour, minute] = ACTIVITY_TEMPLATES[index]
    activities.push({
      id: `i${id += 1}`,
      icu_athlete_id: TEST_ATHLETE_ID,
      name,
      type,
      start_date_local: localDateTimeKey(ago, hour, minute),
      distance,
      moving_time: duration,
      elapsed_time: duration + 60,
      average_heartrate: avgHr,
      max_heartrate: maxHr,
      icu_training_load: load,
      icu_hr_zones: [60 + index, 80 + index, 110 + index, 130 + index, 150 + index],
    })
  }

  return activities
}

/**
 * Wellness ve fitness (CTL/ATL/TSB) kayıtları üretir.
 * Her kayıt aynı anda wellness ve fitness kaynağıdır.
 */
export function buildWellness(days = 90) {
  const rows = []
  for (let ago = days; ago >= 0; ago -= 1) {
    const dayIndex = days - ago
    const wobble = Math.sin(dayIndex / 3.1) * 4
    const restDay = new Date(Date.now() - ago * 86400000).getDay()
    const recovery = restDay === 0 ? 8 : 0

    rows.push({
      date: dateKey(ago),
      resting_hr: 50 + Math.round(wobble * -0.4),
      hrv: 46 + Math.round(wobble),
      sleep_score: 82 + Math.round(wobble * 0.7) + recovery,
      sleep_hours: 7.1 + wobble / 12 + recovery / 14,
      spo2: 97,
      steps: 6200 + Math.round(wobble * 90),
      weight: 71.4 - dayIndex * 0.008,
      ctl: 60 + dayIndex * 0.28,
      atl: 58 + dayIndex * 0.22 + Math.sin(dayIndex / 2) * 6,
      vo2max: 48 + Math.min(6, Math.floor(dayIndex / 14)),
      updated: `${dateKey(ago)}T21:00:00`,
    })
  }

  // TSB = CTL - ATL olarak türetilir; ayrıca açık yazalım
  for (const row of rows) {
    row.tsb = Number((row.ctl - row.atl).toFixed(1))
  }
  return rows
}

export const TEST_ATHLETE_ID = 'i598900'
export const TEST_ATHLETE_NAME = 'E2E Test Sporcu'

export const SETTINGS_RESPONSE = {
  configured: true,
  athleteId: TEST_ATHLETE_ID,
  athleteName: TEST_ATHLETE_NAME,
  source: 'server',
  encrypted: true,
  desktop: false,
}

/**
 * /api/dashboard yanıtını üretir.
 */
export function buildDashboardPayload() {
  const activities = buildActivities(84)
  const wellness = buildWellness(90)
  const hasFitness = row =>
    [row.ctl, row.atl, row.tsb, row.vo2max].some(
      value => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value)),
    )

  return {
    athlete: { name: TEST_ATHLETE_NAME },
    activities,
    wellness,
    fitness: wellness.filter(hasFitness),
    fetchedAt: new Date().toISOString(),
  }
}