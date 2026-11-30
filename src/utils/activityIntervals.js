export function getWorkSplits(intervalData) {
  if (!Array.isArray(intervalData?.intervals)) return []

  return intervalData.intervals
    .filter(interval => String(interval?.type || '').toUpperCase() === 'WORK')
    .map(interval => ({
      distance: toPositiveNumber(interval.distance),
      duration: toPositiveNumber(interval.movingTime) ?? toPositiveNumber(interval.elapsedTime),
      averageHeartRate: toPositiveNumber(interval.averageHeartRate),
    }))
    .filter(interval => interval.duration !== null)
}

export function derivePaceWorkSplits(streams) {
  if (!Array.isArray(streams)) return []

  const streamMap = new Map(streams.map(stream => [stream?.type, stream?.data]))
  const times = streamMap.get('time')
  const speeds = streamMap.get('velocity_smooth')
  const heartRates = streamMap.get('heartrate')
  if (!Array.isArray(times) || !Array.isArray(speeds) || times.length !== speeds.length || times.length < 20) return []

  const validSpeeds = speeds.map(Number).filter(value => Number.isFinite(value) && value > 0).sort((a, b) => a - b)
  if (validSpeeds.length < 20) return []
  const lowerPace = percentile(validSpeeds, 0.2)
  const fasterPace = percentile(validSpeeds, 0.8)
  if (fasterPace - lowerPace < 0.6) return []
  const threshold = lowerPace + (fasterPace - lowerPace) * 0.58
  const smoothedSpeeds = speeds.map((_, index) => {
    const window = speeds
      .slice(Math.max(0, index - 2), Math.min(speeds.length, index + 3))
      .map(Number)
      .filter(value => Number.isFinite(value) && value > 0)
      .sort((a, b) => a - b)
    return window.length >= 3 ? percentile(window, 0.5) : null
  })

  const efforts = []
  let startIndex = null
  for (let index = 0; index <= smoothedSpeeds.length; index += 1) {
    const aboveThreshold = index < smoothedSpeeds.length &&
      smoothedSpeeds[index] !== null &&
      smoothedSpeeds[index] >= threshold
    if (aboveThreshold && startIndex === null) startIndex = index
    if (!aboveThreshold && startIndex !== null) {
      efforts.push({ startIndex, endIndex: index - 1 })
      startIndex = null
    }
  }

  const mergedEfforts = efforts.reduce((merged, effort) => {
    const previous = merged.at(-1)
    const gapSeconds = previous
      ? Number(times[effort.startIndex]) - Number(times[previous.endIndex])
      : Number.POSITIVE_INFINITY
    if (previous && Number.isFinite(gapSeconds) && gapSeconds <= 8) {
      previous.endIndex = effort.endIndex
    } else {
      merged.push({ ...effort })
    }
    return merged
  }, [])

  const workSplits = mergedEfforts.flatMap(effort => {
    const startTime = Number(times[effort.startIndex])
    const endTime = Number(times[effort.endIndex])
    const duration = endTime - startTime
    if (!Number.isFinite(startTime) || !Number.isFinite(endTime) || duration < 30) return []

    let distance = 0
    let heartRateTotal = 0
    let heartRateCount = 0
    for (let index = effort.startIndex + 1; index <= effort.endIndex; index += 1) {
      const elapsed = Number(times[index]) - Number(times[index - 1])
      const previousSpeed = Number(speeds[index - 1])
      const currentSpeed = Number(speeds[index])
      if (Number.isFinite(elapsed) && elapsed > 0 && elapsed <= 30 &&
        Number.isFinite(previousSpeed) && previousSpeed > 0 &&
        Number.isFinite(currentSpeed) && currentSpeed > 0) {
        distance += (previousSpeed + currentSpeed) / 2 * elapsed
      }

      const heartRate = Number(heartRates?.[index])
      if (Number.isFinite(heartRate) && heartRate > 0) {
        heartRateTotal += heartRate
        heartRateCount += 1
      }
    }

    return distance >= 100
      ? [{
        type: 'WORK',
        distance,
        movingTime: duration,
        elapsedTime: duration,
        averageHeartRate: heartRateCount ? heartRateTotal / heartRateCount : null,
      }]
      : []
  })

  return workSplits.length >= 2 ? workSplits : []
}

export function getRepeatedDistanceLabel(splits) {
  if (!Array.isArray(splits) || splits.length < 2) return ''

  const distances = splits.map(split => split.distance).filter(distance => distance !== null).sort((a, b) => a - b)
  if (distances.length !== splits.length) return ''

  const middle = Math.floor(distances.length / 2)
  const median = distances.length % 2
    ? distances[middle]
    : (distances[middle - 1] + distances[middle]) / 2
  if (median <= 0 || distances.some(distance => Math.abs(distance - median) / median > 0.12)) return ''

  const rounding = median >= 300 ? 100 : 50
  const roundedDistance = Math.round(median / rounding) * rounding
  return `${splits.length} × ~${roundedDistance} m`
}

export function formatSplitDuration(seconds) {
  const totalSeconds = Math.round(Number(seconds))
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '—'
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const remainder = totalSeconds % 60
  const formattedMinutes = hours ? String(minutes).padStart(2, '0') : String(minutes)
  const formattedSeconds = String(remainder).padStart(2, '0')
  return hours
    ? `${hours}:${formattedMinutes}:${formattedSeconds}`
    : `${formattedMinutes}:${formattedSeconds}`
}

export function formatPacePerKm(distanceMeters, durationSeconds) {
  const distance = toPositiveNumber(distanceMeters)
  const duration = toPositiveNumber(durationSeconds)
  if (distance === null || duration === null) return '—'

  const secondsPerKm = duration / (distance / 1000)
  return `${formatSplitDuration(secondsPerKm)}/km`
}

function toPositiveNumber(value) {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null
}

function percentile(sortedValues, fraction) {
  return sortedValues[Math.min(sortedValues.length - 1, Math.floor((sortedValues.length - 1) * fraction))]
}
