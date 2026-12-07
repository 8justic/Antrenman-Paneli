export function normalizeStrava(raw) {
  return {
    id: `strava_${raw.id}`,
    externalId: String(raw.id),
    provider: 'strava',
    name: raw.name || '',
    type: raw.type || 'Unknown',
    startDateLocal: raw.start_date_local || raw.start_date,
    distance: raw.distance || 0,
    movingTime: raw.moving_time || 0,
    elapsedTime: raw.elapsed_time || 0,
    averageHeartrate: raw.average_heartrate || null,
    maxHeartrate: raw.max_heartrate || null,
    averageSpeed: raw.average_speed || null,
    maxSpeed: raw.max_speed || null,
    averageWatts: raw.average_watts || null,
    kilojoules: raw.kilojoules || null,
    elevationGain: raw.total_elevation_gain || 0,
    _strava: { ...raw },
  }
}