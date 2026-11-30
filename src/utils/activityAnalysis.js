const DEFAULT_PEAK_DURATIONS = [5, 30, 60, 300, 1200]
const DEFAULT_PEAK_METRICS = ['heartrate', 'velocity_smooth']

export function normalizeHeartRateBounds(activity = {}) {
  return normalizeBounds(activity?.icu_hr_zones)
}

export function buildZoneDistribution({ streams, bounds, metric = 'heartrate' } = {}) {
  const streamType = metric
  const values = getStreamData(streams, streamType)
  const times = getStreamData(streams, 'time')
  const zoneBounds = normalizeBounds(bounds)

  if (!values.length || !zoneBounds.length) {
    return { metric, totalSeconds: 0, zones: [], source: 'none' }
  }

  const ranges = zoneBounds.map((max, index) => ({
    index: index + 1,
    min: index === 0 ? 0 : zoneBounds[index - 1],
    max,
  }))
  const totals = new Array(ranges.length).fill(0)
  let totalSeconds = 0

  for (let index = 0; index < values.length; index += 1) {
    const value = toFiniteNumber(values[index])
    if (value === null || value <= 0) continue

    const weight = getSampleWeight(times, index)
    const zoneIndex = ranges.findIndex(range => value <= range.max)
    const resolvedIndex = zoneIndex === -1 ? ranges.length - 1 : zoneIndex
    totals[resolvedIndex] += weight
    totalSeconds += weight
  }

  if (totalSeconds <= 0) {
    return { metric, totalSeconds: 0, zones: [], source: 'none' }
  }

  return {
    metric,
    totalSeconds: roundTo(totalSeconds, 1),
    zones: ranges.map((range, index) => ({
      ...range,
      seconds: roundTo(totals[index], 1),
      percent: roundTo(totals[index] / totalSeconds * 100, 1),
    })),
    source: 'stream',
  }
}

export function buildPeaks({
  streams,
  durations = DEFAULT_PEAK_DURATIONS,
  metrics = DEFAULT_PEAK_METRICS,
} = {}) {
  const safeDurations = (Array.isArray(durations) ? durations : [])
    .map(Number)
    .filter(duration => Number.isFinite(duration) && duration > 0)
  const safeMetrics = (Array.isArray(metrics) ? metrics : [])
    .filter(metric => DEFAULT_PEAK_METRICS.includes(metric))

  return safeMetrics.reduce((result, metric) => {
    const values = getStreamData(streams, metric)
    result[metric] = safeDurations.map(duration => {
      const windowSize = Math.max(1, Math.round(duration))
      const peak = bestPeak(values, windowSize)
      const value = peak.value === null ? null : roundTo(peak.value, 2)
      return {
        duration,
        value,
        startIndex: peak.startIndex,
        ...(metric === 'velocity_smooth' && value !== null && value > 0
          ? { paceSecondsPerKm: roundTo(1000 / value, 1) }
          : {}),
      }
    })
    return result
  }, {})
}

export function buildDistanceSplits({ streams, splitMeters = 1000 } = {}) {
  const distances = getStreamData(streams, 'distance').map(Number)
  const times = getStreamData(streams, 'time').map(Number)
  const heartRates = getStreamData(streams, 'heartrate')
  const altitudes = getStreamData(streams, 'altitude')
  const splitDistance = Number(splitMeters)

  if (distances.length < 2 || times.length !== distances.length ||
    !Number.isFinite(splitDistance) || splitDistance <= 0) {
    return []
  }

  const totalDistance = distances.at(-1)
  if (!Number.isFinite(totalDistance) || totalDistance <= 0) return []

  const splits = []
  let previousDistance = distances[0]
  let previousTime = times[0]
  let startIndex = 0
  let boundary = splitDistance

  while (boundary <= totalDistance + 1e-9) {
    const end = findBoundary(distances, times, boundary, startIndex)
    if (!end) break

    const duration = end.time - previousTime
    if (duration > 0) {
      splits.push(createSplit({
        index: splits.length + 1,
        startMeters: previousDistance,
        endMeters: boundary,
        durationSeconds: duration,
        heartRates,
        altitudes,
        startIndex,
        endIndex: end.index,
      }))
    }

    previousDistance = boundary
    previousTime = end.time
    startIndex = end.index
    boundary += splitDistance
  }

  if (totalDistance - previousDistance > 1e-6) {
    const duration = times.at(-1) - previousTime
    if (duration > 0) {
      splits.push(createSplit({
        index: splits.length + 1,
        startMeters: previousDistance,
        endMeters: totalDistance,
        durationSeconds: duration,
        heartRates,
        altitudes,
        startIndex,
        endIndex: distances.length - 1,
      }))
    }
  }

  return splits
}

export function buildActivityAnalysis({ activityId, activity = {}, streams = [] } = {}) {
  const heartRateBounds = normalizeHeartRateBounds(activity)
  const hasStream = type => getStreamData(streams, type).length > 0

  return {
    activityId,
    available: {
      time: hasStream('time'),
      heartrate: hasStream('heartrate'),
      distance: hasStream('distance'),
      velocity: hasStream('velocity_smooth'),
      altitude: hasStream('altitude'),
    },
    zones: {
      heartrate: buildZoneDistribution({
        streams,
        bounds: heartRateBounds,
        metric: 'heartrate',
      }),
    },
    peaks: buildPeaks({ streams }),
    splits: buildDistanceSplits({ streams }),
  }
}

function getStreamData(streams, type) {
  if (!Array.isArray(streams)) return []
  const stream = streams.find(item => item?.type === type)
  return Array.isArray(stream?.data) ? stream.data : []
}

function normalizeBounds(values) {
  if (!Array.isArray(values)) return []
  return values
    .map(value => toFiniteNumber(value))
    .filter(value => value !== null && value > 0)
    .sort((a, b) => a - b)
}

function getSampleWeight(times, index) {
  const current = toFiniteNumber(times?.[index])
  if (current === null) return 1

  const next = toFiniteNumber(times?.[index + 1])
  if (next !== null) {
    const delta = next - current
    if (delta > 0 && delta <= 300) return delta
  }

  const previous = toFiniteNumber(times?.[index - 1])
  if (previous !== null) {
    const delta = current - previous
    if (delta > 0 && delta <= 300) return delta
  }

  return 1
}

function bestPeak(values, windowSize) {
  if (!Array.isArray(values) || values.length < windowSize) {
    return { value: null, startIndex: null }
  }

  let sum = 0
  let finiteCount = 0
  let best = null
  let bestStart = null

  for (let index = 0; index < values.length; index += 1) {
    const incoming = toFiniteNumber(values[index])
    if (incoming !== null) {
      sum += incoming
      finiteCount += 1
    }

    if (index >= windowSize) {
      const outgoing = toFiniteNumber(values[index - windowSize])
      if (outgoing !== null) {
        sum -= outgoing
        finiteCount -= 1
      }
    }

    if (index >= windowSize - 1 && finiteCount === windowSize) {
      const average = sum / windowSize
      if (best === null || average > best) {
        best = average
        bestStart = index - windowSize + 1
      }
    }
  }

  return { value: best, startIndex: bestStart }
}

function findBoundary(distances, times, target, startIndex) {
  if (target <= distances[startIndex]) {
    return { index: startIndex, time: times[startIndex] }
  }

  for (let index = Math.max(1, startIndex + 1); index < distances.length; index += 1) {
    if (distances[index] < target) continue

    const previousDistance = distances[index - 1]
    const span = distances[index] - previousDistance
    const fraction = span > 0 ? (target - previousDistance) / span : 0
    return {
      index,
      time: times[index - 1] + (times[index] - times[index - 1]) * fraction,
    }
  }

  return null
}

function createSplit({
  index,
  startMeters,
  endMeters,
  durationSeconds,
  heartRates,
  altitudes,
  startIndex,
  endIndex,
}) {
  const distanceMeters = endMeters - startMeters
  const heartRateValues = heartRates
    .slice(startIndex, endIndex + 1)
    .map(Number)
    .filter(value => Number.isFinite(value) && value > 0)
  const altitudeValues = altitudes
    .slice(startIndex, endIndex + 1)
    .map(Number)
    .filter(Number.isFinite)

  let elevationGain = null
  if (altitudeValues.length >= 2) {
    elevationGain = 0
    for (let altitudeIndex = 1; altitudeIndex < altitudeValues.length; altitudeIndex += 1) {
      const delta = altitudeValues[altitudeIndex] - altitudeValues[altitudeIndex - 1]
      if (delta > 0) elevationGain += delta
    }
  }

  return {
    index,
    startMeters: roundTo(startMeters, 1),
    endMeters: roundTo(endMeters, 1),
    distanceMeters: roundTo(distanceMeters, 1),
    durationSeconds: roundTo(durationSeconds, 1),
    paceSecondsPerKm: distanceMeters > 0 ? roundTo(durationSeconds / (distanceMeters / 1000), 1) : null,
    averageHeartRate: heartRateValues.length
      ? roundTo(heartRateValues.reduce((sum, value) => sum + value, 0) / heartRateValues.length, 1)
      : null,
    elevationGain: elevationGain === null ? null : roundTo(elevationGain, 1),
  }
}

function toFiniteNumber(value) {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function roundTo(value, digits = 1) {
  if (!Number.isFinite(value)) return null
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}