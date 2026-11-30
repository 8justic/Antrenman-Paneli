/**
 * Activity File Analyzer
 * Guizang-sports-skill-main/src/data.js'den uyarlanmış analiz mantığı.
 * FIT/KML dosyalarından elde edilen parse edilmiş veriyi analiz eder.
 */

const finite = (value) => value != null && value !== '' && Number.isFinite(Number(value))

const SPORT_META = {
  cycling: { key: 'cycling', english: 'RIDE', icon: '🚴', cadence: 'rpm', paceLabels: ['Hafif', 'Cruise', 'Hızlı'] },
  running: { key: 'running', english: 'RUN', icon: '🏃', cadence: 'spm', paceLabels: ['Recovery', 'Steady', 'Fast'] },
  hiking: { key: 'hiking', english: 'HIKE', icon: '🥾', cadence: 'spm', paceLabels: ['Yavaş', 'Stable', 'Fast'] },
  other: { key: 'other', english: 'ROUTE', icon: '🗺️', cadence: 'spm', paceLabels: ['Hafif', 'Cruise', 'Fast'] },
}

export function normalizeSport(value) {
  const normalized = String(value ?? '').trim().toLowerCase()
  if (/running|run|koşu|yürüyüş/.test(normalized)) return 'running'
  if (/hiking|walking|yürü|d yürü/.test(normalized)) return 'hiking'
  if (/cycling|biking|bisiklet|koşu/.test(normalized)) return 'cycling'
  return normalized && SPORT_META[normalized] ? normalized : 'other'
}

export function sportMeta(value) {
  return SPORT_META[normalizeSport(value)] ?? SPORT_META.other
}

export function formatPace(secondsPerKilometer) {
  if (!finite(secondsPerKilometer) || Number(secondsPerKilometer) <= 0) return '—'
  const seconds = Math.round(Number(secondsPerKilometer))
  return `${Math.floor(seconds / 60)}'${String(seconds % 60).padStart(2, '0')}"`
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
  const FitParser = (await import('fit-file-parser')).default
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
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&')
    .replaceAll('&quot;', '"')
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
  const validTimes = timestamps.length === points.length && timestamps.every((value) => Number.isFinite(new Date(value).getTime()))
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
      provider: /Tbulu|2bulu/i.test(xml) ? '2bulu' : 'KML',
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
  const a = Math.sin(latitudeDelta / 2) ** 2 + Math.cos(startLatitude) * Math.cos(endLatitude) * Math.sin(longitudeDelta / 2) ** 2
  return 2 * radius * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

const average = (values) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null

function paceDistribution(speeds, sport = 'cycling') {
  const validSpeeds = speeds.filter((speed) => Number.isFinite(speed) && speed > 0)
  if (!validSpeeds.length) return null
  const [easyLimit, steadyLimit] = sport === 'running' ? [7.5, 11.5] : sport === 'hiking' ? [3, 5.5] : [15, 25]
  const total = validSpeeds.length
  return {
    easy: validSpeeds.filter((speed) => speed < easyLimit).length / total * 100,
    steady: validSpeeds.filter((speed) => speed >= easyLimit && speed < steadyLimit).length / total * 100,
    fast: validSpeeds.filter((speed) => speed >= steadyLimit).length / total * 100,
  }
}

function cadenceDistribution(values) {
  const total = Math.max(1, values.length)
  return {
    low: values.filter((cadence) => cadence < 70).length / total * 100,
    cruise: values.filter((cadence) => cadence >= 70 && cadence <= 90).length / total * 100,
    high: values.filter((cadence) => cadence > 90).length / total * 100,
  }
}

function percentile(values, ratio) {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const position = Math.max(0, Math.min(sorted.length - 1, (sorted.length - 1) * ratio))
  const lower = Math.floor(position)
  const upper = Math.ceil(position)
  const blend = position - lower
  return sorted[lower] + (sorted[upper] - sorted[lower]) * blend
}

function analyzeGrade(records) {
  const rawGrades = records.map((record) => record.grade == null ? null : Number(record.grade))
  const validGrades = rawGrades.filter(Number.isFinite)
  const coverage = records.length ? validGrades.length / records.length * 100 : 0
  if (validGrades.length < 2 || coverage < 10) {
    return {
      coverage,
      maxGrade: null,
      representativeGrade: null,
      distribution: null,
      climbs: [],
      analyzedDistanceMeters: 0,
    }
  }

  const radius = 4
  const smoothed = rawGrades.map((_, index) => {
    let sum = 0
    let count = 0
    for (let cursor = Math.max(0, index - radius); cursor <= Math.min(records.length - 1, index + radius); cursor += 1) {
      if (!Number.isFinite(rawGrades[cursor])) continue
      sum += rawGrades[cursor]
      count += 1
    }
    return count ? sum / count : null
  })

  const distanceByBand = { descent: 0, flat: 0, climb: 0, steep: 0 }
  let analyzedDistanceMeters = 0
  for (let index = 1; index < records.length; index += 1) {
    const distance = Number(records[index].distance) - Number(records[index - 1].distance)
    const grade = smoothed[index]
    if (!Number.isFinite(distance) || distance <= 0 || distance > 120 || !Number.isFinite(grade)) continue
    analyzedDistanceMeters += distance
    if (grade < -3) distanceByBand.descent += distance
    else if (grade < 3) distanceByBand.flat += distance
    else if (grade < 6) distanceByBand.climb += distance
    else distanceByBand.steep += distance
  }
  const distribution = analyzedDistanceMeters > 0
    ? Object.fromEntries(Object.entries(distanceByBand).map(([key, distance]) => [key, distance / analyzedDistanceMeters * 100]))
    : null

  const climbs = []
  const finishClimb = (startIndex, endIndex) => {
    if (startIndex == null || endIndex == null || endIndex <= startIndex) return
    const startDistance = Number(records[startIndex].distance)
    const endDistance = Number(records[endIndex].distance)
    const distanceMeters = endDistance - startDistance
    if (!Number.isFinite(distanceMeters) || distanceMeters < 200) return
    let weightedGrade = 0
    let weightedDistance = 0
    const segmentGrades = []
    for (let index = startIndex + 1; index <= endIndex; index += 1) {
      const distance = Number(records[index].distance) - Number(records[index - 1].distance)
      const grade = smoothed[index]
      if (!Number.isFinite(distance) || distance <= 0 || distance > 120 || !Number.isFinite(grade)) continue
      weightedGrade += grade * distance
      weightedDistance += distance
      segmentGrades.push(grade)
    }
    const averageGradePercent = weightedDistance ? weightedGrade / weightedDistance : null
    const startAltitude = Number(records[startIndex].altitude)
    const endAltitude = Number(records[endIndex].altitude)
    const elevationGainMeters = Number.isFinite(startAltitude) && Number.isFinite(endAltitude)
      ? Math.max(0, endAltitude - startAltitude)
      : distanceMeters * Math.max(0, averageGradePercent ?? 0) / 100
    if (averageGradePercent == null || averageGradePercent < 2.5 || elevationGainMeters < 8) return
    climbs.push({
      startDistanceMeters: startDistance,
      distanceMeters,
      elevationGainMeters,
      averageGradePercent,
      maxGradePercent: percentile(segmentGrades, 0.95),
    })
  }

  let climbStart = null
  let lastClimbingIndex = null
  let subThresholdDistance = 0
  for (let index = 1; index < records.length; index += 1) {
    const distance = Number(records[index].distance) - Number(records[index - 1].distance)
    if (!Number.isFinite(distance) || distance < 0 || distance > 120) continue
    const grade = smoothed[index]
    if (Number.isFinite(grade) && grade >= 3) {
      if (climbStart == null) climbStart = index - 1
      lastClimbingIndex = index
      subThresholdDistance = 0
    } else if (climbStart != null) {
      subThresholdDistance += distance
      if (subThresholdDistance > 200) {
        finishClimb(climbStart, lastClimbingIndex)
        climbStart = null
        lastClimbingIndex = null
        subThresholdDistance = 0
      }
    }
  }
  finishClimb(climbStart, lastClimbingIndex)

  climbs.sort((left, right) => right.elevationGainMeters - left.elevationGainMeters || right.distanceMeters - left.distanceMeters)
  return {
    coverage,
    maxGrade: Math.max(...validGrades),
    representativeGrade: percentile(smoothed.filter(Number.isFinite), 0.99),
    distribution,
    climbs: climbs.slice(0, 3),
    analyzedDistanceMeters,
  }
}

export function analyzeActivity(payload) {
  const { records, session } = payload
  const sport = normalizeSport(session.sport)
  const sportInfo = sportMeta(sport)
  const first = records[0]
  const last = records.at(-1)
  const speeds = records
    .filter((record) => record.speed != null && record.speed !== '')
    .map((record) => Number(record.speed))
    .filter((value) => Number.isFinite(value) && value >= 0)
  const altitudes = records.map((record) => Number(record.altitude)).filter(Number.isFinite)
  const cadenceValues = records.map((record) => Number(record.cadence)).filter((value) => Number.isFinite(value) && value > 0)
  const temperatures = records
    .filter((record) => record.temperature != null)
    .map((record) => Number(record.temperature))
    .filter(Number.isFinite)
  const heartRateValues = records.map((record) => Number(record.heartRate ?? record.heart_rate)).filter((value) => Number.isFinite(value) && value > 0)
  const powerValues = records.map((record) => Number(record.power)).filter((value) => Number.isFinite(value) && value > 0)
  const gradeAnalysis = analyzeGrade(records)

  const totalDistance = Number(session.totalDistance ?? last?.distance ?? 0)
  const timerCandidate = session.totalTimerTime ?? last?.elapsedTime
  const timerTime = finite(timerCandidate) && Number(timerCandidate) > 0 ? Number(timerCandidate) : null
  const elapsedCandidate = session.totalElapsedTime ?? timerTime
  const elapsedTime = finite(elapsedCandidate) && Number(elapsedCandidate) > 0 ? Number(elapsedCandidate) : timerTime
  const hasTimeData = timerTime != null
  const pauseSeconds = hasTimeData && elapsedTime != null ? Math.max(0, elapsedTime - timerTime) : null
  const movingRatio = hasTimeData && elapsedTime > 0 ? timerTime / elapsedTime * 100 : null
  const recordedMaxSpeed = Number(session.maxSpeed)
  const maxSpeed = recordedMaxSpeed > 0 ? recordedMaxSpeed : speeds.some((value) => value > 0) ? Math.max(...speeds) : null
  const averageSpeed = Number(session.avgSpeed) > 0
    ? Number(session.avgSpeed)
    : hasTimeData && totalDistance > 0 ? totalDistance / timerTime * 3.6 : null
  const averagePaceSeconds = hasTimeData && totalDistance > 0 ? timerTime / (totalDistance / 1000) : null
  const hasSpeedData = averageSpeed != null && speeds.some((value) => value > 0)
  const minAltitude = altitudes.length ? Math.min(...altitudes) : null
  const maxAltitude = altitudes.length ? Math.max(...altitudes) : null
  const altitudeRange = minAltitude != null && maxAltitude != null ? maxAltitude - minAltitude : null
  const effectiveCadence = average(cadenceValues)
  const maxCadence = Number(session.maxCadence) > 0 ? Number(session.maxCadence) : cadenceValues.length ? Math.max(...cadenceValues) : null
  const cadenceCoverage = records.length ? cadenceValues.length / records.length * 100 : 0
  const cadence = cadenceDistribution(cadenceValues)
  const averageTemperature = session.avgTemperature != null && Number.isFinite(Number(session.avgTemperature))
    ? Number(session.avgTemperature)
    : average(temperatures)
  const ascent = Number(session.totalAscent ?? 0)
  const descent = finite(session.totalDescent) ? Number(session.totalDescent) : null
  const distanceKilometers = totalDistance / 1000
  const ascentDensity = distanceKilometers > 0 ? ascent / distanceKilometers : 0
  const routeGap = haversineMeters(first, last)
  const isLoop = routeGap != null && routeGap < Math.max(200, totalDistance * 0.02)
  const pace = paceDistribution(speeds, sport)
  const hasHeartRate = heartRateValues.length > records.length * 0.1 || Number(session.avgHeartRate) > 0
  const hasPower = powerValues.length > records.length * 0.1 || Number(session.avgPower) > 0
  const averageHeartRate = Number(session.avgHeartRate) > 0 ? Number(session.avgHeartRate) : average(heartRateValues)
  const maxHeartRate = Number(session.maxHeartRate) > 0 ? Number(session.maxHeartRate) : heartRateValues.length ? Math.max(...heartRateValues) : averageHeartRate
  const averagePower = Number(session.avgPower) > 0 ? Number(session.avgPower) : average(powerValues)
  const maxPower = Number(session.maxPower) > 0 ? Number(session.maxPower) : powerValues.length ? Math.max(...powerValues) : averagePower
  const gradeCoverage = gradeAnalysis.coverage

  const terrain = ascentDensity < 5 ? 'Düz' : ascentDensity < 15 ? 'Hafif' : ascentDensity < 30 ? 'Ara' : 'Dağ'
  const routeShape = isLoop ? 'Döngü' : 'Tek Yön'
  const dominantPace = pace ? Object.entries(pace).sort((a, b) => b[1] - a[1])[0]?.[0] : null
  const dominantPaceLabel = dominantPace == null
    ? 'Veri yok'
    : `${sportInfo.paceLabels[dominantPace === 'fast' ? 2 : dominantPace === 'steady' ? 1 : 0]}`

  const recommendations = []
  if (!hasTimeData) {
    recommendations.push({
      category: 'Veri',
      title: 'Zaman eksikliği',
      body: 'Dosya zaman eksikliği içeriyor, dolayısıyla süre ve pace hesaplanamıyor.',
      actions: ['Zaman bilgisi olan dosya kullanın.'],
    })
  }

  if (sport === 'cycling' && effectiveCadence != null && cadenceCoverage > 10) {
    recommendations.push({
      category: 'Kadans',
      title: `${Math.round(effectiveCadence)} rpm`,
      body: `Kadans ${cadence.cruise.toFixed(0)}% zaman 70-90 rpm aralığında.`,
      actions: ['Düz yolda 5-10 dakika kadansı gözlemleyin.'],
    })
  }

  if (isLoop && routeGap != null) {
    recommendations.push({
      category: 'Gizlilik',
      title: 'Başlangıç ve bitiş yakın',
      body: `Başlangıç ve bitiş ${Math.round(routeGap)} m mesafede.`,
      actions: ['Paylaşmadan önce başlangıç/bitişi gizleyin.'],
    })
  }

  return {
    profile: {
      title: `${terrain} · ${routeShape}`,
      description: profileDescription(hasTimeData, ascentDensity, effectiveCadence, cadenceCoverage, sportInfo, dominantPaceLabel),
    },
    metrics: {
      sport,
      totalDistance,
      timerTime,
      elapsedTime,
      hasTimeData,
      hasSpeedData,
      pauseSeconds,
      movingRatio,
      averageSpeed,
      averagePaceSeconds,
      maxSpeed,
      minAltitude,
      maxAltitude,
      altitudeRange,
      effectiveCadence,
      maxCadence,
      cadenceCoverage,
      cadence,
      averageTemperature,
      ascent,
      descent,
      ascentDensity,
      routeGap,
      isLoop,
      pace,
      hasHeartRate,
      hasPower,
      averageHeartRate,
      maxHeartRate,
      averagePower,
      maxPower,
      gradeCoverage,
      maxGrade: gradeAnalysis.maxGrade,
      representativeGrade: gradeAnalysis.representativeGrade,
      grade: gradeAnalysis.distribution,
      climbs: gradeAnalysis.climbs,
      gradeAnalyzedDistance: gradeAnalysis.analyzedDistanceMeters,
    },
    recommendations: recommendations.slice(0, 6),
  }
}

function profileDescription(hasTimeData, ascentDensity, effectiveCadence, cadenceCoverage, sportInfo, dominantPaceLabel) {
  if (!hasTimeData) {
    return `Her km'de ${ascentDensity.toFixed(1)} m çıkış; ${(effectiveCadence != null ? Math.round(effectiveCadence) : '—')} ${sportInfo.cadence}`
  }
  return `${dominantPaceLabel}, her km'de ${ascentDensity.toFixed(1)} m çıkış; ${effectiveCadence != null ? Math.round(effectiveCadence) : '—'} ${sportInfo.cadence}`
}
