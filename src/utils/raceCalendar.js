import { toDateKey } from './trainingAnalysis.js'

const DAY_IN_MS = 24 * 60 * 60 * 1000

export const RACE_FILTERS = [
  { id: 'all', label: 'Tümü' },
  { id: 'marathon', label: 'Maraton' },
  { id: 'half', label: 'Yarı maraton' },
  { id: 'ten-k', label: '10K' },
  { id: 'trail', label: 'Ultra / patika' },
]

function shiftDateKey(dateKey, days) {
  const date = new Date(`${dateKey}T00:00:00`)
  date.setDate(date.getDate() + days)
  return toDateKey(date)
}

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .toLowerCase()
}

export function getRaceEndDateKey(race) {
  return race?.endDate || race?.date || ''
}

export function getRaceDateLabel(race) {
  if (!race?.date) return 'Tarih belirtilmemiş'
  if (!race.endDate || race.endDate === race.date) return race.date
  return `${race.date} – ${race.endDate}`
}

export function raceMatchesFilter(race, filter = 'all') {
  const distances = Array.isArray(race?.distances) ? race.distances : []

  if (filter === 'marathon') return distances.includes('42K')
  if (filter === 'half') return distances.includes('21K')
  if (filter === 'ten-k') return distances.includes('10K')
  if (filter === 'trail') {
    return race?.surface === 'trail'
      || distances.some(distance => Number.parseInt(distance, 10) >= 50)
  }
  return true
}

export function filterRaces(races, { filter = 'all', query = '' } = {}) {
  const search = normalizeText(query).trim()
  return (Array.isArray(races) ? races : [])
    .filter(race => raceMatchesFilter(race, filter))
    .filter(race => {
      if (!search) return true
      return normalizeText([
        race?.name,
        race?.city,
        ...(Array.isArray(race?.distances) ? race.distances : []),
      ].join(' ')).includes(search)
    })
    .sort((a, b) => String(a?.date || '').localeCompare(String(b?.date || ''))
      || String(a?.name || '').localeCompare(String(b?.name || ''), 'tr'))
}

export function getRacesForDate(races, dateKey) {
  if (!dateKey) return []
  return (Array.isArray(races) ? races : []).filter(race => {
    if (!race?.date) return false
    return dateKey >= race.date && dateKey <= getRaceEndDateKey(race)
  })
}

export function isRacePast(race, today = new Date()) {
  const todayKey = toDateKey(today)
  return Boolean(race?.date) && getRaceEndDateKey(race) < todayKey
}

export function isRaceOngoing(race, today = new Date()) {
  const todayKey = toDateKey(today)
  return Boolean(race?.date) && race.date <= todayKey && getRaceEndDateKey(race) >= todayKey
}

export function getUpcomingRaces(races, today = new Date(), limit = 0) {
  const todayKey = toDateKey(today)
  const upcoming = (Array.isArray(races) ? races : [])
    .filter(race => race?.date && getRaceEndDateKey(race) >= todayKey)
    .sort((a, b) => a.date.localeCompare(b.date) || String(a.name).localeCompare(String(b.name), 'tr'))
  return limit > 0 ? upcoming.slice(0, limit) : upcoming
}

export function getDaysUntil(dateKey, today = new Date()) {
  const target = Date.parse(`${dateKey}T00:00:00Z`)
  const start = Date.parse(`${toDateKey(today)}T00:00:00Z`)
  if (!Number.isFinite(target) || !Number.isFinite(start)) return null
  return Math.round((target - start) / DAY_IN_MS)
}

export function buildMonthGrid(year, month) {
  const firstOfMonth = new Date(year, month, 1)
  const mondayOffset = (firstOfMonth.getDay() + 6) % 7
  const start = new Date(year, month, 1 - mondayOffset)

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start)
    date.setDate(start.getDate() + index)
    return {
      date: toDateKey(date),
      day: date.getDate(),
      inMonth: date.getMonth() === month && date.getFullYear() === year,
    }
  })
}

export function getRaceMonth(races, year, month) {
  const startKey = toDateKey(new Date(year, month, 1))
  const endKey = toDateKey(new Date(year, month + 1, 0))
  return (Array.isArray(races) ? races : [])
    .filter(race => {
      if (!race?.date) return false
      return race.date <= endKey && getRaceEndDateKey(race) >= startKey
    })
    .sort((a, b) => a.date.localeCompare(b.date) || String(a.name).localeCompare(String(b.name), 'tr'))
}

export function createRaceIcs(race, now = new Date()) {
  if (!race?.date || !race?.name) {
    throw new TypeError('Takvime eklemek için yarış adı ve tarihi gerekir.')
  }

  const dtstamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
  const start = race.date.replaceAll('-', '')
  const end = shiftDateKey(getRaceEndDateKey(race), 1).replaceAll('-', '')
  const description = [
    race.city ? `Yer: ${race.city}` : '',
    Array.isArray(race.distances) && race.distances.length ? `Mesafeler: ${race.distances.join(', ')}` : '',
    race.note || '',
    race.source ? `Kaynak: ${race.source}` : '',
  ].filter(Boolean).join('\n')

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Fitness Dashboard//Turkiye Kosu Takvimi//TR',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${race.id || race.name}@fitness-dashboard`,
    `DTSTAMP:${dtstamp}`,
    `DTSTART;VALUE=DATE:${start}`,
    `DTEND;VALUE=DATE:${end}`,
    `SUMMARY:${escapeIcsText(race.name)}`,
    `LOCATION:${escapeIcsText(race.city || '')}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    race.source ? `URL:${race.source}` : '',
    `STATUS:${race.verified ? 'CONFIRMED' : 'TENTATIVE'}`,
    'TRANSP:TRANSPARENT',
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean)

  return `${lines.join('\r\n')}\r\n`
}

function escapeIcsText(value) {
  return String(value || '')
    .replaceAll('\\', '\\\\')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,')
    .replace(/\r?\n/g, '\\n')
}