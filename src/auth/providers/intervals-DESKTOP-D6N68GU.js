const INTERVALS_API_BASE = 'https://intervals.icu/api/v1'

export function createIntervalsProvider({ store } = {}) {
  function createAuthHeaders(apiKey) {
    return {
      'Authorization': `Basic ${Buffer.from(`API_KEY:${apiKey}`).toString('base64')}`,
      'Accept': 'application/json',
    }
  }

  async function validateCredentials(apiKey, athleteId) {
    if (!apiKey || !athleteId) throw new Error('API key and athlete ID are required')

    const response = await fetch(`${INTERVALS_API_BASE}/athlete/${encodeURIComponent(athleteId)}`, {
      headers: createAuthHeaders(apiKey),
    })

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new Error('Invalid API key or athlete ID')
      }
      if (response.status === 404) {
        throw new Error('Athlete not found')
      }
      throw new Error(`intervals.icu API error: ${response.statusText}`)
    }

    const data = await response.json()
    return { athleteName: data.name || '' }
  }

  async function fetchActivities({ apiKey, athleteId, oldest = '2000-01-01', newest } = {}) {
    if (!apiKey || !athleteId) throw new Error('API key and athlete ID are required')

    const params = new URLSearchParams({ oldest })
    if (newest) params.set('newest', newest)

    const response = await fetch(`${INTERVALS_API_BASE}/athlete/${encodeURIComponent(athleteId)}/activities?${params.toString()}`, {
      headers: createAuthHeaders(apiKey),
    })

    if (!response.ok) {
      throw new Error(`Failed to fetch activities: ${response.statusText}`)
    }

    const activities = await response.json()
    return activities.map(normalizeIntervalsActivity)
  }

  async function fetchWellness({ apiKey, athleteId, oldest = '2000-01-01', newest } = {}) {
    if (!apiKey || !athleteId) throw new Error('API key and athlete ID are required')

    const params = new URLSearchParams({ oldest })
    if (newest) params.set('newest', newest)

    const response = await fetch(`${INTERVALS_API_BASE}/athlete/${encodeURIComponent(athleteId)}/wellness?${params.toString()}`, {
      headers: createAuthHeaders(apiKey),
    })

    if (!response.ok) {
      throw new Error(`Failed to fetch wellness: ${response.statusText}`)
    }

    return (await response.json()).map(normalizeIntervalsWellness)
  }

  async function fetchActivityAnalysis(activityId, { apiKey, athleteId } = {}) {
    if (!apiKey || !athleteId) throw new Error('API key and athlete ID are required')

    const [activityRes, streamsRes] = await Promise.all([
      fetch(`${INTERVALS_API_BASE}/activity/${encodeURIComponent(activityId)}`, {
        headers: createAuthHeaders(apiKey),
      }),
      fetch(`${INTERVALS_API_BASE}/activity/${encodeURIComponent(activityId)}/streams?types=time,distance,heartrate,watts,velocity_smooth,altitude`, {
        headers: createAuthHeaders(apiKey),
      }),
    ])

    if (!activityRes.ok) throw new Error('Activity not found')
    if (!streamsRes.ok) throw new Error('Streams not available')

    const activity = await activityRes.json()
    const streams = await streamsRes.json()

    if (String(activity.icu_athlete_id) !== String(athleteId)) {
      throw new Error('Activity does not belong to athlete')
    }

    return {
      activityId,
      activity: normalizeIntervalsActivityForAnalysis(activity),
      streams: streams.map(s => ({ type: s.type, data: s.data })),
    }
  }

  return {
    validateCredentials,
    fetchActivities,
    fetchWellness,
    fetchActivityAnalysis,
    // Expose for testing/adapter
    _normalizeActivity: normalizeIntervalsActivity,
    _normalizeWellness: normalizeIntervalsWellness,
  }
}

function normalizeIntervalsActivity(raw) {
  return {
    id: `intervals_${raw.id}`,
    externalId: String(raw.id),
    provider: 'intervals',
    name: raw.name || '',
    type: raw.type || 'Unknown',
    startDateLocal: raw.start_date_local || raw.start_date,
    distance: raw.distance || 0,
    movingTime: raw.moving_time || raw.elapsed_time || 0,
    elapsedTime: raw.elapsed_time || 0,
    averageHeartrate: raw.average_heartrate || null,
    maxHeartrate: raw.max_heartrate || null,
    averageSpeed: raw.average_speed || null,
    averageWatts: raw.average_watts || null,
    kilojoules: raw.kilojoules || null,
    elevationGain: raw.total_elevation_gain || 0,
    _intervals: { ...raw },
  }
}

function normalizeIntervalsActivityForAnalysis(raw) {
  return {
    id: `intervals_${raw.id}`,
    externalId: String(raw.id),
    name: raw.name || '',
    type: raw.type || 'Unknown',
    startDateLocal: raw.start_date_local || raw.start_date,
    distance: raw.distance || 0,
    movingTime: raw.moving_time || raw.elapsed_time || 0,
  }
}

function normalizeIntervalsWellness(raw) {
  return {
    id: `intervals_${raw.id || raw.date}`,
    externalId: String(raw.id || raw.date),
    provider: 'intervals',
    date: raw.date,
    ctl: raw.ctl || null,
    atl: raw.atl || null,
    tsb: raw.tsb || null,
    vo2max: raw.vo2max || null,
    restingHR: raw.resting_hr || raw.restingHR || null,
    hrv: raw.hrv || raw.hrvSDNN || null,
    sleepScore: raw.sleep_score || raw.sleepScore || null,
    sleepDuration: raw.sleep_duration || raw.sleepDuration || null,
    _intervals: { ...raw },
  }
}

export { normalizeIntervalsActivity, normalizeIntervalsWellness }