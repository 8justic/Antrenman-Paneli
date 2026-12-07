export function normalizeTP(raw) {
  return {
    id: `trainingpeaks_${raw.workoutId || raw.id}`,
    externalId: String(raw.workoutId || raw.id),
    provider: 'trainingpeaks',
    name: raw.name || '',
    type: raw.workoutType || raw.type || 'Unknown',
    startDateLocal: raw.startTime || raw.start_date_local,
    distance: raw.distanceMeters || raw.distance || 0,
    movingTime: raw.durationSeconds || raw.moving_time || 0,
    elapsedTime: raw.durationSeconds || raw.elapsed_time || 0,
    averageHeartrate: raw.averageHeartrate || raw.avgHeartRate || null,
    averageWatts: raw.averageWatts || raw.avgPower || null,
    elevationGain: raw.elevationGain || 0,
    _trainingpeaks: { ...raw },
  }
}