// Provider priority for merge (higher = preferred)
const PROVIDER_PRIORITY = {
  strava: 3,
  trainingpeaks: 2,
  intervals: 1,
}

// Distance threshold for considering activities the same (±50 meters)
const DISTANCE_THRESHOLD = 50
// Time threshold for considering activities the same (±10 seconds)
const TIME_THRESHOLD = 10

function normalizeDateForComparison(dateStr) {
  if (!dateStr) return null
  const date = new Date(dateStr)
  if (isNaN(date.getTime())) return null
  // Return date at midnight UTC for day-level comparison
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())).getTime()
}

function activitiesMatch(a, b) {
  // 1. External ID match (strongest)
  if (a.externalId && b.externalId && a.externalId === b.externalId) {
    return true
  }

  // 2. Date + distance + name match
  const dateA = normalizeDateForComparison(a.startDateLocal)
  const dateB = normalizeDateForComparison(b.startDateLocal)
  
  if (dateA && dateB && dateA === dateB) {
    const distA = Number(a.distance) || 0
    const distB = Number(b.distance) || 0
    const nameA = (a.name || '').toLowerCase().trim()
    const nameB = (b.name || '').toLowerCase().trim()
    
    if (Math.abs(distA - distB) <= DISTANCE_THRESHOLD && nameA === nameB && nameA !== '') {
      return true
    }
  }

  // 3. Date + duration + type match
  if (dateA && dateB && dateA === dateB) {
    const timeA = Number(a.movingTime) || Number(a.durationSeconds) || 0
    const timeB = Number(b.movingTime) || Number(b.durationSeconds) || 0
    const typeA = (a.type || '').toLowerCase()
    const typeB = (b.type || '').toLowerCase()
    
    if (Math.abs(timeA - timeB) <= TIME_THRESHOLD && typeA === typeB && typeA !== '') {
      return true
    }
  }

  return false
}

function mergeTwoActivities(a, b) {
  // a has higher priority (will be the base)
  const merged = { ...a }
  
  // Merge fields - prefer non-null/non-zero values from either
  const fieldsToMerge = [
    'averageHeartrate', 'maxHeartrate', 'averageSpeed', 'maxSpeed',
    'averageWatts', 'kilojoules', 'elevationGain',
    'averageWatts', 'averageSpeed', 'averageCadence',
  ]
  
  for (const field of fieldsToMerge) {
    const aVal = a[field]
    const bVal = b[field]
    if ((aVal === null || aVal === undefined || aVal === 0) && bVal !== null && bVal !== undefined && bVal !== 0) {
      merged[field] = bVal
    }
  }
  
  // Merge provider-specific data
  if (b._strava) merged._strava = b._strava
  if (b._intervals) merged._intervals = b._intervals
  if (b._trainingpeaks) merged._trainingpeaks = b._trainingpeaks
  
  // Keep track of all sources
  merged.sources = [...new Set([...(a.sources || [a.provider]), b.provider])]
  
  return merged
}

export function mergeActivities(activities) {
  if (!activities || !activities.length) return []
  
  // Sort by provider priority (highest first) so we keep highest priority as base
  const sorted = [...activities].sort((a, b) => 
    (PROVIDER_PRIORITY[b.provider] || 0) - (PROVIDER_PRIORITY[a.provider] || 0)
  )
  
  const merged = []
  
  for (const activity of sorted) {
    let matched = false
    
    // Try to find a match in already merged activities
    for (let i = 0; i < merged.length; i++) {
      if (activitiesMatch(activity, merged[i])) {
        // Merge into existing (merged[i] has higher or equal priority)
        merged[i] = mergeTwoActivities(merged[i], activity)
        matched = true
        break
      }
    }
    
    if (!matched) {
      // No match found, add as new
      merged.push({
        ...activity,
        sources: [activity.provider],
      })
    }
  }
  
  return merged
}