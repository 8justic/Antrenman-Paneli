/**
 * FIT/KML Parser - adapted from guizang-sports-skill-main/src/data.js
 * Provides parseFitFile, parseKmlFile, parseActivityFile functions
 */

import FitParser from 'fit-file-parser'

const finite = (value) => value != null && value !== '' && Number.isFinite(Number(value))

const SPORT_META = {
  cycling: { key: 'cycling', english: 'RIDE' },
  running: { key: 'running', english: 'RUN' },
  hiking: { key: 'hiking', english: 'HIKE' },
  other: { key: 'other', english: 'ROUTE' },
}

export function normalizeSport(value) {
  const normalized = String(value ?? '').trim().toLowerCase()
  if (/running|run|跑步|越野跑/.test(normalized)) return 'running'
  if (/hiking|walking|walk|trek|徒步|登山|健走/.test(normalized)) return 'hiking'
  if (/cycling|biking|bike|骑行|自行车/.test(normalized)) return 'cycling'
  return normalized && SPORT_META[normalized] ? normalized : 'other'
}

export function sportMeta(value) {
  return SPORT_META[normalizeSport(value)] ?? SPORT_META.other
}

function normalizeRecord(record) {
  return {
    lat: Number(record.position_lat),
    lon: Number(record.position_long),
    altitude: finite(record.altitude) ? Number(record.altitude) : 0,
    speed: finite(record.speed) ? Number(record.speed) : 0,
    cadence: finite(record.cadence) ? Number(record.cadence) : 0,
    heartRate: finite(record.heart_rate) ? Number(record.heart_rate) : null,
    power: finite(record.power) ? Number(record.power) : null,
    grade: finite(record.grade) ? Number(record.grade) : null,
    temperature: finite(record.temperature) ? Number(record.temperature) : null,
    distance: finite(record.distance) ? Number(record.distance) : 0,
    elapsedTime: finite(record.elapsed_time) ? Number(record.elapsed_time) : null,
    timestamp: record.timestamp ? new Date(record.timestamp).toISOString() : null,
  }
}

function deriveSession(records) {
  const first = records[0]
  const last = records.at(-1)
  const speeds = records.map((record) => record.speed).filter(finite)
  const altitudes = records.map((record) => record.altitude).filter(finite)
  let ascent = 0
  for (let index = 1; index < altitudes.length; index += 1) {
    const gain = altitudes[index] - altitudes[index - 1]
    if (gain > 0) ascent += gain
  }

  return {
    startTime: first?.timestamp,
    totalElapsedTime: last?.elapsedTime ?? 0,
    totalTimerTime: last?.elapsedTime ?? 0,
    totalDistance: last?.distance ?? 0,
    totalCalories: null,
    avgSpeed: speeds.length ? speeds.reduce((sum, value) => sum + value, 0) / speeds.length : 0,
    maxSpeed: speeds.length ? Math.max(...speeds) : 0,
    totalAscent: Math.round(ascent),
    avgCadence: 0,
    sport: 'cycling',
  }
}

export async function parseFitFile(file) {
  const parser = new FitParser({
    force: true,
    mode: 'list',
    lengthUnit: 'm',
    speedUnit: 'km/h',
    elapsedRecordField: true,
  })
  const parsed = await parser.parseAsync(await file.arrayBuffer())
  const records = (parsed.records ?? [])
    .filter((record) => finite(record.position_lat) && finite(record.position_long))
    .map(normalizeRecord)
  if (records.length < 2) throw new Error('FIT dosyasında yeterli GPS noktası yok')

  const rawSession = parsed.sessions?.[0]
  const session = rawSession
    ? {
        startTime: rawSession.start_time,
        totalElapsedTime: rawSession.total_elapsed_time,
        totalTimerTime: rawSession.total_timer_time,
        totalDistance: rawSession.total_distance,
        totalCalories: rawSession.total_calories,
        avgSpeed: rawSession.avg_speed,
        maxSpeed: rawSession.max_speed,
        totalAscent: rawSession.total_ascent,
        totalDescent: rawSession.total_descent,
        avgCadence: rawSession.avg_cadence,
        maxCadence: rawSession.max_cadence,
        avgHeartRate: rawSession.avg_heart_rate,
        maxHeartRate: rawSession.max_heart_rate,
        avgPower: rawSession.avg_power,
        maxPower: rawSession.max_power,
        avgTemperature: rawSession.avg_temperature,
        sport: normalizeSport(rawSession.sport),
      }
    : deriveSession(records)

  return { source: file.name, format: 'fit', session, records }
}

function decodeXmlText(value = '') {
  return String(value)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replaceAll('<', '<')
    .replaceAll('>', '>')
    .replaceAll('&', '&')
    .replaceAll('"', '"')
    .replaceAll('&apos;', "'")
    .trim()
}

function parseCoordinateText(text, separator = ',') {
  const tuples = separator === ',' ? String(text).trim().split(/\s+/) : [String(text).trim()]
  return tuples.map((tuple) => {
    const values = separator === ',' ? tuple.split(',').map(Number) : tuple.split(/\s+/).map(Number)
    return { lon: values[0], lat: values[1], altitude: finite(values[2]) ? values[2] : 0 }
  }).filter((point) => finite(point.lat) && finite(point.lon))
}

function spatialRecords(points, timestamps = []) {
  const validTimes = timestamps.length === points.length
    && timestamps.every((value) => Number.isFinite(new Date(value).getTime()))
  const startTimestamp = validTimes ? new Date(timestamps[0]).getTime() : null
  let cumulativeDistance = 0
  const records = points.map((point, index) => {
    if (index) cumulativeDistance += haversineMeters(points[index - 1], point) ?? 0
    const timestampMs = validTimes ? new Date(timestamps[index]).getTime() : null
    const elapsedTime = timestampMs == null ? null : Math.max(0, (timestampMs - startTimestamp) / 1000)
    return {
      ...point,
      speed: null,
      cadence: 0,
      heartRate: null,
      power: null,
      grade: null,
      temperature: null,
      distance: cumulativeDistance,
      elapsedTime,
      timestamp: timestampMs == null ? null : new Date(timestampMs).toISOString(),
    }
  })

  for (let index = 1; index < records.length; index += 1) {
    const elapsedDelta = records[index].elapsedTime == null || records[index - 1].elapsedTime == null
      ? null
      : records[index].elapsedTime - records[index - 1].elapsedTime
    const distanceDelta = records[index].distance - records[index - 1].distance
    if (elapsedDelta > 0 && distanceDelta >= 0) records[index].speed = distanceDelta / elapsedDelta * 3.6
  }

  for (let index = 0; index < records.length; index += 1) {
    let left = index
    let right = index
    while (left > 0 && records[index].distance - records[left].distance < 35) left -= 1
    while (right < records.length - 1 && records[right].distance - records[index].distance < 35) right += 1
    const run = records[right].distance - records[left].distance
    if (run >= 20) records[index].grade = Math.max(-45, Math.min(45, (records[right].altitude - records[left].altitude) / run * 100))
  }
  return records
}

function kmlDataMap(xml) {
  const values = {}
  const pattern = /<Data\b[^>]*name=["']([^"']+)["'][^>]*>[\s\S]*?<value\b[^>]*>([\s\S]*?)<\/value>[\s\S]*?<\/Data>/gi
  for (const match of xml.matchAll(pattern)) {
    if (!(match[1] in values)) values[match[1]] = decodeXmlText(match[2])
  }
  return values
}

export async function parseKmlFile(file) {
  const xml = new TextDecoder().decode(await file.arrayBuffer())
  if (!/<kml\b/i.test(xml)) throw new Error('Geçersiz KML dosyası')
  const candidates = []
  for (const match of xml.matchAll(/<LineString\b[^>]*>[\s\S]*?<coordinates\b[^>]*>([\s\S]*?)<\/coordinates>[\s\S]*?<\/LineString>/gi)) {
    const points = parseCoordinateText(match[1])
    if (points.length > 1) candidates.push({ points, timestamps: [] })
  }
  for (const match of xml.matchAll(/<(?:gx:)?Track\b[^>]*>([\s\S]*?)<\/(?:gx:)?Track>/gi)) {
    const body = match[1]
    const points = [...body.matchAll(/<(?:gx:)?coord\b[^>]*>([\s\S]*?)<\/(?:gx:)?coord>/gi)]
      .flatMap((item) => parseCoordinateText(item[1], ' '))
    const timestamps = [...body.matchAll(/<when\b[^>]*>([\s\S]*?)<\/when>/gi)].map((item) => decodeXmlText(item[1]))
    if (points.length > 1) candidates.push({ points, timestamps })
  }
  candidates.sort((left, right) => right.points.length - left.points.length)
  const candidate = candidates[0]
  if (!candidate) throw new Error('KML dosyasında yeterli GPS noktası yok')

  const metadata = kmlDataMap(xml)
  const records = spatialRecords(candidate.points, candidate.timestamps)
  const firstName = xml.match(/<Document\b[^>]*>[\s\S]*?<name\b[^>]*>([\s\S]*?)<\/name>/i)?.[1]
  const title = decodeXmlText(firstName) || file.name.replace(/\.kml$/i, '')
  const recordedDistance = Number(metadata.Distance ?? metadata.Mileage)
  const totalDistance = recordedDistance > 0 ? recordedDistance : records.at(-1).distance
  const totalTimerTime = records.at(-1).elapsedTime > 0 ? records.at(-1).elapsedTime : null
  const speeds = records.map((record) => record.speed).filter((value) => finite(value) && Number(value) > 0)
  const sport = normalizeSport(metadata.SportTypeName || metadata.TrackTags || title)

  return {
    source: file.name,
    title,
    format: 'kml',
    metadata: {
      provider: /Tbulu|2bulu/i.test(xml) ? '两步路' : 'KML',
      sportName: metadata.SportTypeName || null,
      startName: metadata.PosStartName || null,
      endName: metadata.PosEndName || null,
      hasTimeData: totalTimerTime != null,
    },
    session: {
      startTime: records[0].timestamp,
      totalElapsedTime: totalTimerTime,
      totalTimerTime,
      totalDistance,
      totalCalories: Number(metadata.Calorie) > 0 ? Number(metadata.Calorie) : null,
      avgSpeed: totalTimerTime ? totalDistance / totalTimerTime * 3.6 : null,
      maxSpeed: speeds.length ? Math.max(...speeds) : null,
      totalAscent: Number(metadata.ElevationGain) >= 0 ? Number(metadata.ElevationGain) : null,
      totalDescent: Number(metadata.ElevationLoss) >= 0 ? Number(metadata.ElevationLoss) : null,
      avgCadence: null,
      sport,
    },
    records,
  }
}

export async function parseActivityFile(file) {
  const name = String(file?.name ?? '').toLowerCase()
  if (name.endsWith('.kml') || file?.type === 'application/vnd.google-earth.kml+xml') return parseKmlFile(file)
  if (name.endsWith('.fit') || file?.type === 'application/octet-stream' || !file?.type) return parseFitFile(file)
  throw new Error('Şu an sadece FIT ve KML dosyaları destekleniyor')
}

function haversineMeters(start, end) {
  if (!start || !end) return null
  const radius = 6_371_000
  const toRadians = (value) => value * Math.PI / 180
  const latitudeDelta = toRadians(end.lat - start.lat)
  const longitudeDelta = toRadians(end.lon - start.lon)
  const startLatitude = toRadians(start.lat)
  const endLatitude = toRadians(end.lat)
  const a = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(startLatitude) * Math.cos(endLatitude) * Math.sin(longitudeDelta / 2) ** 2
  return 2 * radius * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}