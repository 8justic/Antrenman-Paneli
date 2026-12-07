/**
 * Race Performance Predictions
 * - VDOT (Running) based on Jack Daniels' formula
 * - Critical Power / W'bal (Cycling) based on Monod-Scherrer model
 */
import { getActivityTagKey } from './activityTags.js'

// --- VDOT (Running) ---

function calculateRawVDOT(timeSeconds, distanceMeters) {
  const time = Number(timeSeconds)
  const distance = Number(distanceMeters)
  if (!Number.isFinite(time) || !Number.isFinite(distance) || time <= 0 || distance <= 0) return null

  const timeMinutes = time / 60
  const velocity = distance / timeMinutes
  const oxygenCost = -4.60 + 0.182258 * velocity + 0.000104 * velocity * velocity
  const utilization = 0.8
    + 0.1894393 * Math.exp(-0.012778 * timeMinutes)
    + 0.2989558 * Math.exp(-0.1932605 * timeMinutes)
  const vdot = oxygenCost / utilization

  return Number.isFinite(vdot) && vdot > 0 ? vdot : null
}

/**
 * Calculate VDOT from race time and distance
 * @param {number} timeSeconds - Race time in seconds
 * @param {number} distanceMeters - Race distance in meters
 * @returns {number|null} VDOT value
 */
export function calculateVDOT(timeSeconds, distanceMeters) {
  const vdot = calculateRawVDOT(timeSeconds, distanceMeters)
  return vdot === null ? null : Math.round(vdot * 10) / 10
}

/**
 * Predict race time for a given distance from VDOT
 * @param {number} vdot - VDOT value
 * @param {number} distanceMeters - Target distance in meters
 * @returns {number|null} Predicted time in seconds
 */
export function predictRaceTimeFromVDOT(vdot, distanceMeters) {
  const targetVDOT = Number(vdot)
  const distance = Number(distanceMeters)
  if (!Number.isFinite(targetVDOT) || !Number.isFinite(distance) || targetVDOT <= 0 || distance <= 0) return null

  let low = 1
  let high = distance * 100
  const maximumVDOT = calculateRawVDOT(low, distance)
  const minimumVDOT = calculateRawVDOT(high, distance)
  if (maximumVDOT === null || maximumVDOT < targetVDOT) return null
  if (minimumVDOT !== null && minimumVDOT > targetVDOT) return null

  for (let iteration = 0; iteration < 80; iteration += 1) {
    const middle = (low + high) / 2
    const currentVDOT = calculateRawVDOT(middle, distance)
    if (currentVDOT === null) {
      high = middle
    } else if (currentVDOT > targetVDOT) {
      low = middle
    } else {
      high = middle
    }
  }

  return Math.round((low + high) / 2)
}

/**
 * Get standard race predictions from VDOT
 * @param {number} vdot - VDOT value
 * @returns {Object} Predictions for standard distances
 */
export function getStandardRacePredictions(vdot) {
  const distances = {
    '5K': 5000,
    '10K': 10000,
    'Half Marathon': 21097.5,
    'Marathon': 42195,
    '50K': 50000,
    '100K': 100000,
  }

  const predictions = {}
  Object.entries(distances).forEach(([label, meters]) => {
    const time = predictRaceTimeFromVDOT(vdot, meters)
    if (time) {
      predictions[label] = {
        distance: label,
        meters,
        timeSeconds: time,
        formatted: formatTime(time),
        pacePerKm: formatPace(time / (meters / 1000)),
      }
    }
  })

  return predictions
}

const ROAD_RACE_PREDICTION_WINDOW_DAYS = 365
const ROAD_RACE_RECENCY_HALF_LIFE_DAYS = 90
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000

function getActivityDate(activity) {
  return activity.start_date_local || activity.startDateLocal || activity.start_date || activity.startDate || activity.date || ''
}

function getActivityDistance(activity) {
  const distances = [activity.distance, activity.distance_meters]
  for (const value of distances) {
    const distance = Number(value)
    if (Number.isFinite(distance) && distance > 0) return distance
  }
  return 0
}

function getActivityDuration(activity) {
  const durations = [
    activity.elapsed_time,
    activity.duration,
    activity.elapsedTime,
    activity.moving_time,
    activity.movingTime,
    activity.durationSeconds,
  ]
  for (const value of durations) {
    const duration = Number(value)
    if (Number.isFinite(duration) && duration > 0) return duration
  }
  return 0
}

function getRunningEfforts(activities = []) {
  return activities
    .filter(activity => {
      const type = String(activity.type || activity.sport || activity.activity_type || '').toLowerCase()
      const distance = getActivityDistance(activity)
      const time = getActivityDuration(activity)
      const isRun = /run|running|treadmill|trail|koşu/.test(type)
      return isRun && distance >= 3000 && distance <= 42195 && time >= 300
    })
    .map(activity => {
      const distanceMeters = getActivityDistance(activity)
      const timeSeconds = getActivityDuration(activity)
      return {
        ...activity,
        distanceMeters,
        timeSeconds,
        distKm: distanceMeters / 1000,
        vdot: calculateVDOT(timeSeconds, distanceMeters),
      }
    })
    .filter(activity => activity.vdot !== null)
}

function getRoadRaceEfforts(activities = [], raceTypes = {}) {
  return getRunningEfforts(activities)
    .filter(activity => raceTypes[getActivityTagKey(activity)] === 'road')
}

function getRecentEfforts(efforts, nowTimestamp) {
  return efforts
    .map(activity => {
      const date = getActivityDate(activity)
      const timestamp = Date.parse(date)
      const daysSince = (nowTimestamp - timestamp) / MILLISECONDS_PER_DAY
      if (!Number.isFinite(timestamp) || daysSince < 0 || daysSince > ROAD_RACE_PREDICTION_WINDOW_DAYS) {
        return null
      }

      return {
        name: activity.name || 'İsimsiz koşu',
        date,
        distanceMeters: activity.distanceMeters,
        distanceKm: activity.distKm,
        timeSeconds: activity.timeSeconds,
        vdot: activity.vdot,
        weight: Math.pow(0.5, daysSince / ROAD_RACE_RECENCY_HALF_LIFE_DAYS),
      }
    })
    .filter(Boolean)
}

function getPredictionsForVDOT(vdot) {
  const standardPredictions = getStandardRacePredictions(vdot)
  const targetDistances = ['5K', '10K', 'Half Marathon', 'Marathon']
  return Object.fromEntries(
    targetDistances
      .filter(distance => standardPredictions[distance])
      .map(distance => [distance, { ...standardPredictions[distance], vdot }])
  )
}

/**
 * Estimate times from tagged races, falling back to the best recent non-trail runs.
 */
export function getRecentRoadRacePredictions(activities = [], raceTypes = {}, now = Date.now()) {
  const nowTimestamp = Number(now instanceof Date ? now.getTime() : now)
  const emptyResult = {
    source: 'none',
    vdot: null,
    races: [],
    raceCount: 0,
    effortCount: 0,
    predictions: {},
    confidence: 'none',
    windowDays: ROAD_RACE_PREDICTION_WINDOW_DAYS,
    halfLifeDays: ROAD_RACE_RECENCY_HALF_LIFE_DAYS,
  }
  if (!Number.isFinite(nowTimestamp)) return emptyResult

  const recentRaces = getRecentEfforts(getRoadRaceEfforts(activities, raceTypes), nowTimestamp)
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))

  let source = 'race-results'
  let predictionEfforts = recentRaces
  if (!predictionEfforts.length) {
    const recentRuns = getRecentEfforts(
      getRunningEfforts(activities).filter(activity => (
        raceTypes[getActivityTagKey(activity)] !== 'trail'
        && !/trail/.test(String(activity.type || activity.sport || activity.activity_type || '').toLowerCase())
      )),
      nowTimestamp
    )
    predictionEfforts = [...recentRuns]
      .sort((a, b) => b.vdot - a.vdot)
      .slice(0, 3)
      .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    source = 'best-run-history'
  }
  if (!predictionEfforts.length) return emptyResult

  const totalWeight = predictionEfforts.reduce((sum, effort) => sum + effort.weight, 0)
  const weightedVDOT = predictionEfforts.reduce((sum, effort) => sum + effort.vdot * effort.weight, 0) / totalWeight
  const vdot = Math.round(weightedVDOT * 10) / 10
  const predictions = getPredictionsForVDOT(vdot)

  return {
    ...emptyResult,
    source,
    vdot,
    races: predictionEfforts.map(({ weight, ...effort }) => effort),
    raceCount: recentRaces.length,
    effortCount: predictionEfforts.length,
    predictions,
    confidence: source === 'race-results' && recentRaces.length >= 3 ? 'medium' : 'low',
  }
}

/**
 * Estimate VDOT from race efforts only (not training runs)
 * Per Jack Daniels methodology: VDOT should be calculated from maximal effort races,
 * not from easy training runs or interval sessions.
 * @param {Array} activities - Activities with distance, time, type and name
 * @param {Object} raceTypes - Explicit activity classifications keyed by getActivityTagKey
 * @returns {Object} Best VDOT estimate per distance category and source race
 */
export function estimateVDOTFromRaceEfforts(activities = [], raceTypes = {}, now = Date.now()) {
  const raceActivities = getRoadRaceEfforts(activities, raceTypes)

  if (!raceActivities.length) return { vdot: null, vdotByDistance: {}, bestOverall: null, confidence: 'none' }

  // Her mesafe aralığında en yüksek VDOT'u al (best effort)
  const distanceRanges = {
    '5K': { minKm: 3, maxKm: 8, label: '5 Kilometre' },
    '10K': { minKm: 8, maxKm: 16, label: '10 Kilometre' },
    'Half Marathon': { minKm: 16, maxKm: 30, label: 'Yarı Maraton' },
    'Marathon': { minKm: 30, maxKm: 999, label: 'Maraton' },
  }

  const vdotByDistance = {}
  Object.entries(distanceRanges).forEach(([key, range]) => {
    const inRange = raceActivities.filter(a => a.distKm >= range.minKm && a.distKm < range.maxKm)
    if (inRange.length > 0) {
      const best = inRange.sort((a, b) => b.vdot - a.vdot)[0]
      vdotByDistance[key] = {
        vdot: best.vdot,
        source: best,
      }
    }
  })

  // Overall best VDOT (her mesafe arasından en yüksek)
  const bestOverall = raceActivities.sort((a, b) => b.vdot - a.vdot)[0]

  const recentRaceCount = raceActivities.filter(activity => {
    const date = Date.parse(getActivityDate(activity))
    const daysSince = (now - date) / (1000 * 60 * 60 * 24)
    return Number.isFinite(date) && daysSince >= 0 && daysSince <= 90
  }).length
  const confidence = recentRaceCount >= 3 ? 'medium' : 'low'

  return {
    vdot: bestOverall?.vdot ?? null,
    source: bestOverall ?? null,
    vdotByDistance,
    bestOverall: bestOverall ?? { vdot: null, source: null },
    confidence,
  }
}

export function getTrailRaceHistory(activities = [], raceTypes = {}) {
  return activities
    .filter(activity => {
      const type = String(activity.type || activity.sport || activity.activity_type || '').toLowerCase()
      const distance = getActivityDistance(activity)
      const time = getActivityDuration(activity)
      return raceTypes[getActivityTagKey(activity)] === 'trail'
        && /run|running|trail|koşu/.test(type)
        && distance > 0
        && time > 0
    })
    .map(activity => ({
      name: activity.name || 'İsimsiz patika yarışı',
      distanceMeters: getActivityDistance(activity),
      timeSeconds: getActivityDuration(activity),
      elevationGainMeters: Number(activity.total_elevation_gain ?? activity.elevationGain ?? activity.elevation_gain ?? activity.analysisMetadata?.ascent ?? 0),
      date: getActivityDate(activity),
    }))
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
}

/**
 * Get race predictions per distance using per-distance VDOT estimates
 * Her mesafe kendi VDOT'una göre tahmin üretir (5K performansı maratona doğrudan çevrilmez)
 * @param {Object} vdotByDistance - Output of estimateVDOTFromRaceEfforts
 * @returns {Object} Predictions per distance key
 */
export function getStandardRacePredictionsByDistance(vdotByDistance = {}) {
  const distances = {
    '5K': 5000,
    '10K': 10000,
    'Half Marathon': 21097.5,
    'Marathon': 42195,
  }

  const predictions = {}
  Object.entries(distances).forEach(([label, meters]) => {
    const estimate = vdotByDistance[label]
    if (estimate && estimate.vdot) {
      const time = predictRaceTimeFromVDOT(estimate.vdot, meters)
      if (time) {
        predictions[label] = {
          distance: label,
          meters,
          timeSeconds: time,
          formatted: formatTime(time),
          pacePerKm: formatPace(time / (meters / 1000)),
          vdot: estimate.vdot,
          source: estimate.source,
        }
      }
    }
  })

  return predictions
}

/**
 * Riegel formula race time prediction (alternative to VDOT)
 * T2 = T1 × (D2/D1)^1.06
 * Peter Riegel, 1977. More conservative for longer distances when based on short races.
 * @param {number} timeSeconds - Known race time in seconds
 * @param {number} distanceMeters - Known race distance in meters
 * @param {number} targetDistanceMeters - Target distance in meters
 * @returns {number|null} Predicted time in seconds
 */
export function predictByRiegel(timeSeconds, distanceMeters, targetDistanceMeters) {
  if (!timeSeconds || !distanceMeters || !targetDistanceMeters) return null
  const fatigueFactor = 1.06
  const predictedTime = timeSeconds * Math.pow(targetDistanceMeters / distanceMeters, fatigueFactor)
  return Math.round(predictedTime)
}

/**
 * Get race predictions using Riegel formula from a single reference race
 * @param {number} timeSeconds - Known race time in seconds
 * @param {number} distanceMeters - Known race distance in meters
 * @returns {Object} Predictions per standard distance
 */
export function getRiegelPredictions(timeSeconds, distanceMeters) {
  const distances = {
    '5K': 5000,
    '10K': 10000,
    'Half Marathon': 21097.5,
    'Marathon': 42195,
  }

  const predictions = {}
  Object.entries(distances).forEach(([label, meters]) => {
    const time = predictByRiegel(timeSeconds, distanceMeters, meters)
    if (time) {
      predictions[label] = {
        distance: label,
        meters,
        timeSeconds: time,
        formatted: formatTime(time),
        pacePerKm: formatPace(time / (meters / 1000)),
        method: 'riegel',
        sourceDistance: distanceMeters,
      }
    }
  })

  return predictions
}

// --- Critical Power / W'bal (Cycling) ---

/**
 * Calculate Critical Power (CP) and W' from peak power durations
 * Uses 2-parameter hyperbolic model: P = CP + W' / t
 * @param {Object} peaks - { peak3min, peak5min, peak12min, peak20min, peak60min } in watts
 * @returns {Object} { cp, wPrime, r2, method }
 */
export function calculateCriticalPower(peaks = {}) {
  const durationPowerPairs = []

  // Standard durations in seconds
  const durationMap = {
    peak15s: 15,
    peak30s: 30,
    peak1min: 60,
    peak2min: 120,
    peak3min: 180,
    peak5min: 300,
    peak8min: 480,
    peak12min: 720,
    peak20min: 1200,
    peak30min: 1800,
    peak60min: 3600,
  }

  Object.entries(durationMap).forEach(([key, duration]) => {
    if (peaks[key] && peaks[key] > 0) {
      durationPowerPairs.push({ duration, power: peaks[key] })
    }
  })

  if (durationPowerPairs.length < 2) return { cp: null, wPrime: null, r2: null, method: 'insufficient_data' }

  // Sort by duration
  durationPowerPairs.sort((a, b) => a.duration - b.duration)

  // Linear regression on 1/t vs P (for hyperbolic model P = CP + W'/t)
  // Let x = 1/t, y = P, then y = CP + W' * x
  const n = durationPowerPairs.length
  const sumX = durationPowerPairs.reduce((s, p) => s + 1 / p.duration, 0)
  const sumY = durationPowerPairs.reduce((s, p) => s + p.power, 0)
  const sumXY = durationPowerPairs.reduce((s, p) => s + p.power / p.duration, 0)
  const sumXX = durationPowerPairs.reduce((s, p) => s + 1 / (p.duration * p.duration), 0)

  const wPrime = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX)
  const cp = (sumY - wPrime * sumX) / n

  // R-squared
  const yMean = sumY / n
  let ssTot = 0
  let ssRes = 0
  durationPowerPairs.forEach(p => {
    const predicted = cp + wPrime / p.duration
    ssTot += (p.power - yMean) ** 2
    ssRes += (p.power - predicted) ** 2
  })
  const r2 = ssTot > 0 ? 1 - ssRes / ssTot : 0

  return {
    cp: Math.round(cp),
    wPrime: Math.round(Math.max(0, wPrime)),
    r2: Math.round(r2 * 1000) / 1000,
    method: 'hyperbolic_2param',
    dataPoints: durationPowerPairs.length,
  }
}

/**
 * Calculate W'bal (W' balance) for a power stream
 * Based on Skiba et al. (2012) differential equation
 * @param {Array} powerStream - Power values (1s resolution)
 * @param {number} cp - Critical Power
 * @param {number} wPrime - W' in joules
 * @returns {Array} W'bal values for each second
 */
export function calculateWPrimeBalance(powerStream = [], cp, wPrime) {
  if (!powerStream.length || !cp || !wPrime) return []

  const TAU_WPRIME = 300 // seconds, recovery time constant (typical 300-600s)
  const wBal = []
  let wBalCurrent = wPrime

  powerStream.forEach(power => {
    if (power > cp) {
      // Depletion: dW'/dt = -(P - CP)
      wBalCurrent -= (power - cp)
    } else {
      // Recovery: dW'/dt = (CP - P) * (W' - W'bal) / W'
      const recoveryRate = (cp - power) * (wPrime - wBalCurrent) / wPrime
      wBalCurrent += recoveryRate
    }
    wBalCurrent = Math.max(0, Math.min(wPrime, wBalCurrent))
    wBal.push(Math.round(wBalCurrent))
  })

  return wBal
}

/**
 * Predict power for target durations from CP/W'
 * @param {number} cp - Critical Power (watts)
 * @param {number} wPrime - W' (joules)
 * @returns {Object} Predicted power for standard durations
 */
export function predictPowerFromCP(cp, wPrime) {
  if (!cp || !wPrime) return {}

  const durations = {
    '15s': 15,
    '30s': 30,
    '1 min': 60,
    '2 min': 120,
    '3 min': 180,
    '5 min': 300,
    '8 min': 480,
    '12 min': 720,
    '20 min': 1200,
    '30 min': 1800,
    '40 min': 2400,
    '60 min': 3600,
  }

  const predictions = {}
  Object.entries(durations).forEach(([label, seconds]) => {
    const power = cp + wPrime / seconds
    predictions[label] = {
      duration: label,
      seconds,
      power: Math.round(power),
      formatted: `${Math.round(power)} W`,
    }
  })

  return predictions
}

/**
 * Estimate CP/W' from activity peak powers
 * @param {Array} activities - Cycling activities with peak powers
 * @returns {Object} CP/W' estimate and source
 */
export function estimateCPFromActivities(activities = []) {
  const cyclingActivities = activities
    .filter(a => (a.type || a.sport) === 'Ride' || (a.type || a.sport) === 'Cycling')
    .filter(a => a.peaks || a.icu_power_peaks)

  // Aggregate best peaks across activities
  const bestPeaks = {}
  const peakKeys = ['peak15s', 'peak30s', 'peak1min', 'peak2min', 'peak3min', 'peak5min', 'peak8min', 'peak12min', 'peak20min', 'peak30min', 'peak60min']

  peakKeys.forEach(key => {
    const values = cyclingActivities
      .map(a => a.peaks?.[key] || a.icu_power_peaks?.[key])
      .filter(v => v && v > 0)
    if (values.length) bestPeaks[key] = Math.max(...values)
  })

  const result = calculateCriticalPower(bestPeaks)

  return {
    ...result,
    sourcePeaks: bestPeaks,
    activityCount: cyclingActivities.length,
    confidence: result.cp && Object.keys(bestPeaks).length >= 3 ? 'medium' : 'low',
  }
}

// --- Utility formatting ---

function formatTime(seconds) {
  if (!seconds || !isFinite(seconds)) return '--:--:--'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

function formatPace(secondsPerKm) {
  if (!secondsPerKm || !isFinite(secondsPerKm)) return '--:--'
  const m = Math.floor(secondsPerKm / 60)
  const s = Math.floor(secondsPerKm % 60)
  return `${m}:${String(s).padStart(2, '0')}/km`
}

// --- Unified interface ---

/**
 * Get all race predictions for an athlete
 * @param {Object} params - { activities, fitnessData, peaks }
 * @returns {Object} { running: {...}, cycling: {...} }
 */
export function getRacePredictions(params = {}) {
  const { activities = [], raceTypes = {}, fitnessData = [], peaks = {} } = params

  // Running predictions via VDOT (from race efforts only)
  const raceResult = estimateVDOTFromRaceEfforts(activities, raceTypes)
  const recentRoadRaceModel = getRecentRoadRacePredictions(activities, raceTypes)
  const trailRaceHistory = getTrailRaceHistory(activities, raceTypes)

  // Cycling predictions via CP
  const cpResult = estimateCPFromActivities(activities)
  const cyclingPredictions = cpResult.cp ? predictPowerFromCP(cpResult.cp, cpResult.wPrime) : {}

  return {
    running: {
      vdot: recentRoadRaceModel.vdot ?? raceResult.bestOverall?.vdot ?? null,
      vdotConfidence: recentRoadRaceModel.confidence === 'none'
        ? raceResult.confidence
        : recentRoadRaceModel.confidence,
      vdotSource: raceResult.bestOverall?.source,
      predictions: recentRoadRaceModel.predictions,
      raceHistory: recentRoadRaceModel.races,
    },
    trail: {
      history: trailRaceHistory,
      prediction: null,
      status: trailRaceHistory.length ? 'reference_only' : 'insufficient_data',
    },
    cycling: {
      cp: cpResult.cp,
      wPrime: cpResult.wPrime,
      cpR2: cpResult.r2,
      cpConfidence: cpResult.confidence,
      sourcePeaks: cpResult.sourcePeaks,
      predictions: cyclingPredictions,
    },
    generatedAt: new Date().toISOString(),
  }
}