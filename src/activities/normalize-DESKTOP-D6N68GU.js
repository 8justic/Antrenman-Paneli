import { normalizeStrava } from './adapter/strava.js'
import { normalizeIntervals } from './adapter/intervals.js'
import { normalizeTP } from './adapter/trainingpeaks.js'

export function normalizeActivity(raw, provider) {
  switch (provider) {
    case 'strava':
      return normalizeStrava(raw)
    case 'intervals':
      return normalizeIntervals(raw)
    case 'trainingpeaks':
      return normalizeTP(raw)
    default:
      return raw
  }
}

export { normalizeStrava, normalizeIntervals, normalizeTP }