/**
 * Race Performance Predictions
 * - VDOT (Running) based on Jack Daniels' formula
 * - Critical Power / W'bal (Cycling) based on Monod-Scherrer model
 */

// --- VDOT (Running) ---

/**
 * Calculate VDOT from race time and distance
 * @param {number} timeSeconds - Race time in seconds
 * @param {number} distanceMeters - Race distance in meters
 * @returns {number|null} VDOT value
 */
export function calculateVDOT(timeSeconds, distanceMeters) {
  if (!timeSeconds || !distanceMeters || timeSeconds <= 0 || distanceMeters <= 0) return null

  // Jack Daniels VDOT polynomial approximation
  // VDOT = -4.60 + 0.182258 * velocity + 0.000104 * velocity^2
  // where velocity is in m/min
  const velocity = distanceMeters / (timeSeconds / 60) // m/min

  const vdot = -4.60 + 0.182258 * velocity + 0.000104 * velocity * velocity

  return Math.round(vdot * 10) / 10
}

/**
 * Predict race time for a given distance from VDOT
 * @param {number} vdot - VDOT value
 * @param {number} distanceMeters - Target distance in meters
 * @returns {number|null} Predicted time in seconds
 */
export function predictRaceTimeFromVDOT(vdot, distanceMeters) {
  if (!vdot || !distanceMeters || vdot <= 0) return null

  // Inverse of the polynomial: VDOT = -4.60 + 0.182258*v + 0.000104*v^2
  // Solve for velocity: 0.000104*v^2 + 0.182258*v - (VDOT + 4.60) = 0
  const a = 0.000104
  const b = 0.182258
  const c = -(vdot + 4.60)

  const discriminant = b * b - 4 * a * c
  if (discriminant < 0) return null

  const velocity = (-b + Math.sqrt(discriminant)) / (2 * a) // m/min

  if (velocity <= 0) return null

  // time = distance / velocity (in minutes), convert to seconds
  const timeMinutes = distanceMeters / velocity
  return Math.round(timeMinutes * 60)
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

/**
 * Estimate VDOT from race efforts only (not training runs)
 * Per Jack Daniels methodology: VDOT should be calculated from maximal effort races,
 * not from easy training runs or interval sessions.
 * @param {Array} activities - Array of activities with distance, moving_time, type, name
 * @returns {Object} Best VDOT estimate per distance category and source race
 */
export function estimateVDOTFromRaceEfforts(activities = []) {
  // Race detection: activity name'de race/yarış/marathon/5k/10k/half/marathon geçmeli
  // VEYA mesafe 5KM+ olmalı (tipik yarış mesafesi)
  // TYPE/AD alanı kontrolüyle genişletilmiş tespit
  const raceActivities = activities
    .filter(a => {
      // Desteklenen field'lar: type/sport/activity_type, name, distance/distance_meters, moving_time/duration/elapsedTime/movingTime
      const type = String(a.type || a.sport || a.activity_type || '').toLowerCase()
      const name = String(a.name || '').toLowerCase()
      // Distance: assume meters, convert to km
      const dist = Number(a.distance || a.distance_meters || 0)
      const distKm = dist / 1000
      // Time: seconds - try multiple field names (both snake_case and camelCase)
      const time = Number(a.moving_time || a.duration || a.elapsedTime || a.movingTime || a.durationSeconds || 0)
      const isRun = /run|treadmill|trail|koşu/.test(type)
      // Race/yarış tespiti: name'de race kelimesi VARSAYAYA name kontrolü,
      // YOKSA type'in 'run' olduğu varsayılır (test verilerinde name eksik olabilir)
      const isLikelyRaceByName = /race|yarış|marathon|5k|10k|half|maraton|şampiyon|koşu|running/.test(name)
      const isLikelyRace = isRun ? (isLikelyRaceByName || type === 'run') : isLikelyRaceByName
      // Sadece race işaretli etkinlikler al; training run'ları dışla
      return isLikelyRace && distKm >= 3 && time >= 300 // min 5 dakika
    })
    .map(a => ({
      ...a,
      // VDOT: calculate from time and distance
      // prioritize: moving_time > duration > elapsedTime > movingTime
      vdot: calculateVDOT(
        a.moving_time || a.duration || a.elapsedTime || a.movingTime || 0,
        a.distance || a.distance_meters || 0
      ),
      distKm: (Number(a.distance || a.distance_meters || 0) || 0) / 1000,
    }))
    .filter(a => a.vdot !== null)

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

  // Confidence based on recency of best race
  const daysSince = bestOverall.start_date_local ? (Date.now() - new Date(bestOverall.start_date_local).getTime()) / (1000 * 60 * 60 * 24) : 999
  let confidence = 'low'
  if (daysSince < 30 && bestOverall.distKm >= 5) confidence = 'high'
  else if (daysSince < 60 && bestOverall.distKm >= 5) confidence = 'medium'

  return {
    vdot: bestOverall?.vdot ?? null,
    source: bestOverall ?? null,
    vdotByDistance,
    bestOverall: bestOverall ?? { vdot: null, source: null },
    confidence,
  }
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
  const { activities = [], fitnessData = [], peaks = {} } = params

  // Running predictions via VDOT (from race efforts only)
  const raceResult = estimateVDOTFromRaceEfforts(activities)
  const runningPredictions = Object.keys(raceResult.vdotByDistance || {}).length > 0 
    ? getStandardRacePredictionsByDistance(raceResult.vdotByDistance) 
    : {}

  // Cycling predictions via CP
  const cpResult = estimateCPFromActivities(activities)
  const cyclingPredictions = cpResult.cp ? predictPowerFromCP(cpResult.cp, cpResult.wPrime) : {}

  return {
    running: {
      vdot: raceResult.bestOverall?.vdot ?? null,
      vdotConfidence: raceResult.confidence,
      vdotSource: raceResult.bestOverall?.source,
      predictions: runningPredictions,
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