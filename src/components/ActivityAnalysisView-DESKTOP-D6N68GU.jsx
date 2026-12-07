import React, { useMemo } from 'react'
import { analyzeActivity } from '../utils/activityFileAnalyzer'

export default function ActivityAnalysisView({ activity }) {
  const analysis = useMemo(() => {
    if (!activity) return null
    return analyzeActivity(activity)
  }, [activity])

  if (!analysis) return null

  const { profile, metrics, recommendations } = analysis

  return (
    <section className="card activity-analysis-card">
      <div className="card-header">
        <h2 className="section-title">Aktivite Analizi</h2>
        <span className="text-sm text-gray-500">
          {activity.source} · {activity.format.toUpperCase()}
        </span>
      </div>

      <div className="card-body p-0">
        <div className="activity-profile">
          <h3 className="profile-title">{profile.title}</h3>
          <p className="profile-description">{profile.description}</p>
        </div>

        <div className="metrics-grid">
          {[
            { label: 'Mesafe', value: formatDistance(metrics.totalDistance), unit: 'km' },
            { label: 'Süre', value: formatDuration(metrics.timerTime), unit: '' },
            { label: 'Ort. Hız', value: formatSpeed(metrics.averageSpeed), unit: 'km/h' },
            { label: 'Maks. Hız', value: formatSpeed(metrics.maxSpeed), unit: 'km/h' },
            { label: 'Çıkış', value: formatElevation(metrics.ascent), unit: 'm' },
            { label: 'İniş', value: formatElevation(metrics.descent), unit: 'm' },
            { label: 'Kaldıramazlık', value: formatCadence(metrics.effectiveCadence), unit: metrics.sport === 'running' ? 'spm' : 'rpm' },
            { label: 'Ort. Nabız', value: formatRecordValue(metrics.averageHeartRate), unit: 'bpm' },
            { label: 'Ort. Güç', value: formatRecordValue(metrics.averagePower), unit: 'W' },
            { label: 'Sıcaklık', value: formatTemperature(metrics.averageTemperature), unit: '°C' },
          ].map((metric, index) => (
            <div key={index} className="metric-card">
              <div className="metric-label">{metric.label}</div>
              <div className="metric-value">{metric.value}{metric.unit && <span className="metric-unit">{metric.unit}</span>}</div>
            </div>
          ))}
        </div>

        {metrics.grade && (
          <div className="grade-section mt-6">
            <h4 className="section-subtitle">P坡度 Dağılımı</h4>
            <div className="grade-bands">
              {Object.entries(metrics.grade).map(([band, percent]) => (
                <div key={band} className="grade-band">
                  <span className="grade-band-label">{bandLabel(band)}</span>
                  <span className="grade-band-value">{percent.toFixed(1)}%</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {metrics.climbs && metrics.climbs.length > 0 && (
          <div className="climbs-section mt-6">
            <h4 className="section-subtitle">Ana Çıkışlar</h4>
            <ul className="climbs-list">
              {metrics.climbs.map((climb, index) => (
                <li key={index} className="climb-item">
                  <span className="climb-distance">{formatDistance(climb.startDistanceMeters)} km</span>
                  <span className="climb-length">{formatDistance(climb.distanceMeters)} km</span>
                  <span className="climb-gain">{climb.elevationGainMeters.toFixed(0)} m</span>
                  <span className="climb-grade">{climb.averageGradePercent.toFixed(1)}%</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {recommendations && recommendations.length > 0 && (
          <div className="recommendations-section mt-6">
            <h4 className="section-subtitle">Öneriler</h4>
            <ul className="recommendations-list">
              {recommendations.map((rec, index) => (
                <li key={index} className="recommendation-item">
                  <div className="rec-title">{rec.category} · {rec.title}</div>
                  <div className="rec-body">{rec.body}</div>
                  {rec.actions && rec.actions.length > 0 && (
                    <ul className="rec-actions">
                      {rec.actions.map((action, actionIndex) => (
                        <li key={actionIndex} className="rec-action">• {action}</li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}

function formatDistance(meters) {
  if (meters == null || !Number.isFinite(meters)) return '—'
  return (meters / 1000).toFixed(2)
}

function formatDuration(seconds) {
  if (seconds == null || !Number.isFinite(seconds)) return '—'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`
}

function formatSpeed(kmh) {
  if (kmh == null || !Number.isFinite(kmh)) return '—'
  return kmh.toFixed(1)
}

function formatElevation(meters) {
  if (meters == null || !Number.isFinite(meters)) return '—'
  return Math.round(meters).toString()
}

function formatCadence(value) {
  if (value == null || !Number.isFinite(value)) return '—'
  return Math.round(value).toString()
}

function formatRecordValue(value) {
  if (value == null || !Number.isFinite(value)) return '—'
  return Math.round(value).toString()
}

function formatTemperature(celsius) {
  if (celsius == null || !Number.isFinite(celsius)) return '—'
  return Math.round(celsius).toString()
}

function bandLabel(band) {
  const labels = {
    descent: 'Aşağı (−3%)',
    flat: 'Düz (−3–3%)',
    climb: 'Çıkış (3–6%)',
    steep: 'Çok çıkış (>6%)',
  }
  return labels[band] ?? band
}
