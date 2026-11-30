import React, { useMemo } from 'react'
import PropTypes from 'prop-types'
import {
  calculateVDOT,
  predictRaceTimeFromVDOT,
  estimateVDOTFromRaceEfforts,
  getStandardRacePredictionsByDistance,
  predictByRiegel,
  getRiegelPredictions,
} from '../utils/racePrediction.js'

export default function RacePredictions({ activities = [], className = '' }) {
  let raceResult
  try {
    raceResult = estimateVDOTFromRaceEfforts(activities || [])
  } catch (err) {
    console.error('[RacePredictions] estimateVDOTFromRaceEfforts error:', err)
    raceResult = { vdotByDistance: {}, bestOverall: null, confidence: 'none' }
  }

  const { vdotByDistance = {}, bestOverall = null, confidence = 'none' } = raceResult || {}

  let predictions = {}
  try {
    predictions = getStandardRacePredictionsByDistance(vdotByDistance) || {}
  } catch (err) {
    console.error('[RacePredictions] getStandardRacePredictionsByDistance error:', err)
    predictions = {}
  }

  // Debug: Aktivitäten yapısını konsola yazdır
  if (process.env.NODE_ENV === 'development') {
    console.log('[RacePredictions] Activities count:', activities.length)
    console.log('[RacePredictions] Race result:', raceResult)
    console.log('[RacePredictions] Predictions:', predictions)
    ;(activities || []).slice(0, 5).forEach((a, i) => {
      console.log(`[RacePredictions] Activity ${i}:`, {
        type: a?.type,
        sport: a?.sport,
        activity_type: a?.activity_type,
        name: a?.name,
        distance: a?.distance,
        distance_meters: a?.distance_meters,
        moving_time: a?.moving_time,
        duration: a?.duration,
        start_date_local: a?.start_date_local,
      })
    })
  }

  const hasRaceData = Object.keys(vdotByDistance).length > 0

  if (!hasRaceData || Object.keys(predictions).length === 0) {
    return (
      <div className={`card ${className || ''}`}>
        <div className="card-header">
          <h2 className="section-title">🏃‍♂️ Yarış Performans Tahminleri (VDOT)</h2>
        </div>
        <div className="card-body">
          <p className="text-muted" style={{ margin: 0, padding: '16px 0', fontSize: '13px' }}>
            Henüz yeterli yarış verisi bulunamadı. VDOT ve yarış süre tahminleri yalnızca
            gerçek yarış koşularından (maksimum effort) hesaplanır. Training/antrenman koşuları
            tahminle kullanılmaz.
          </p>
        </div>
      </div>
    )
  }

  const raceDistances = [
    { key: '5K', label: '5 Kilometre', distance: '5 km' },
    { key: '10K', label: '10 Kilometre', distance: '10 km' },
    { key: 'Half Marathon', label: 'Yarı Maraton', distance: '21.1 km' },
    { key: 'Marathon', label: 'Maraton', distance: '42.2 km' },
  ]

  return (
    <div className={`card ${className || ''}`}>
      <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div>
          <h2 className="section-title" style={{ margin: 0 }}>🏃‍♂️ Yarış Performans Tahminleri</h2>
          <span style={{ fontSize: '12px', color: 'var(--color-text-muted, #64748b)' }}>Jack Daniels VDOT Modeli</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-text-muted, #64748b)' }}>
            Mesafe bazlı VDOT
          </span>
          {Object.entries(vdotByDistance).map(([key, est]) => (
            <span
              key={key}
              style={{
                fontSize: '10px',
                fontWeight: 600,
                padding: '2px 6px',
                borderRadius: '10px',
                background: 'var(--color-neutral-100)',
                color: 'var(--text-primary)',
              }}
            >
              {key}: {est?.vdot ?? '—'}
            </span>
          ))}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '8px', flexWrap: 'wrap' }}>
          {bestOverall && bestOverall.source && (
            <>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  padding: '2px 8px',
                  borderRadius: '12px',
                  background:
                    confidence === 'high'
                      ? 'var(--color-success-light)'
                      : confidence === 'medium'
                      ? 'var(--color-warning-light)'
                      : 'var(--color-neutral-100)',
                  color:
                    confidence === 'high'
                      ? 'var(--color-success)'
                      : confidence === 'medium'
                      ? 'var(--color-warning)'
                      : 'var(--text-tertiary)',
                }}
              >
                Güven: {confidence}
              </span>
              <span style={{ fontSize: '10px', color: 'var(--color-text-muted, #64748b)' }}>
                En iyi: {bestOverall.source.name || 'Bilinmiyor'} ({(bestOverall.source.distance || 0) / 1000} km)
              </span>
            </>
          )}
        </div>
      </div>

      <div className="card-body">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
          {raceDistances.map(({ key, label, distance }) => {
            const pred = predictions[key]
            if (!pred) return null
            return (
              <div
                key={key}
                style={{
                  padding: '16px',
                  borderRadius: '10px',
                  border: '1px solid var(--color-border, #e2e8f0)',
                  background: 'var(--color-surface, #fff)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <span style={{ fontSize: '14px', fontWeight: 600 }}>{label}</span>
                  <span style={{ fontSize: '11px', color: 'var(--color-text-muted, #64748b)' }}>{distance}</span>
                </div>
                <div style={{ fontSize: '22px', fontWeight: 700, color: 'var(--color-primary, #0284c7)', margin: '4px 0' }}>
                  {pred.formatted || '—'}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--color-text-muted, #64748b)' }}>
                  Hedef Pace: <strong style={{ color: 'var(--color-text, #1e293b)' }}>{pred.pacePerKm || '—'} /km</strong>
                </div>
                <div style={{ fontSize: '10px', color: 'var(--color-text-muted, #64748b)' }}>
                  Baz VDOT: {pred.vdot ?? '—'} · {pred.source?.name || '—'}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

RacePredictions.propTypes = {
  activities: PropTypes.array,
  className: PropTypes.string,
}
