import React, { useEffect, useMemo, useRef, useState } from 'react'
import { formatPace } from '../utils/trainingAnalysis'
import { formatSplitDuration, formatPacePerKm } from '../utils/activityIntervals'
import { getActivityAnalysis, getDashboardData, getActivityIntervals } from '../services/intervalsApi'
import './lab.css'

const numberFormat = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 })

const AVAILABILITY = [
  { key: 'heartrate', label: 'Nabız' },
  { key: 'distance', label: 'Mesafe' },
  { key: 'velocity', label: 'Hız' },
  { key: 'altitude', label: 'Yükseklik' },
  { key: 'time', label: 'Zaman' },
]

// Mock veri üretici - API credentials yokken geliştirme için
function generateMockActivities(count = 50) {
  const activities = []
  const types = ['Run', 'Ride', 'Swim', 'Walk', 'Hike', 'Yoga']
  const names = ['Sabah Koşusu', 'Ara Koşusu', 'Uzun Koşu', 'Tempo Koşusu', 'Bisiklet Eğitimi', 'Yüzme', 'Yürüyüş', 'Yoga']
  const baseDate = new Date()
  
  for (let i = 0; i < count; i++) {
    const daysAgo = i * 1.5
    const targetDate = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() - daysAgo, Math.floor(Math.random() * 12) + 6, 0, 0, 0)
    
    const typeIdx = Math.floor(Math.random() * types.length)
    const type = types[typeIdx]
    const isRunOrRide = type === 'Run' || type === 'Ride'
    
    activities.push({
      id: `mock_${1000 + i}`,
      icu_athlete_id: 'i123456',
      name: `${names[Math.floor(Math.random() * names.length)]} ${i + 1}`,
      type,
      start_date_local: targetDate.toISOString(),
      distance: isRunOrRide ? Math.floor(Math.random() * 25000) + 3000 : 0,
      moving_time: Math.floor(Math.random() * 7200) + 1200,
      elapsed_time: Math.floor(Math.random() * 8400) + 1200,
      average_heartrate: Math.floor(Math.random() * 50) + 110,
      max_heartrate: Math.floor(Math.random() * 30) + 170,
      icu_training_load: Math.floor(Math.random() * 150) + 30,
      icu_power_peaks: type === 'Ride' ? {
        peak5min: Math.floor(Math.random() * 100) + 250,
        peak20min: Math.floor(Math.random() * 80) + 200,
        peak60min: Math.floor(Math.random() * 60) + 180
      } : {},
      icu_hr_zones: [90, 120, 145, 165, 185],
    })
  }
  return activities
}

function generateMockWellness(count = 60) {
  const wellness = []
  const baseDate = new Date()
  
  for (let i = 0; i < count; i++) {
    const targetDate = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() - i)
    wellness.push({
      date: targetDate.toISOString().split('T')[0],
      resting_hr: 48 + Math.round(Math.random() * 12),
      hrv: 35 + Math.round(Math.random() * 30),
      sleep_score: 70 + Math.round(Math.random() * 25),
      sleep_hours: 6 + Math.random() * 3,
      spo2: 95 + Math.round(Math.random() * 4),
      steps: 4000 + Math.round(Math.random() * 12000),
      weight: 70 + Math.random() * 4,
      ctl: 55 + i * 0.3,
      atl: 50 + i * 0.25 + Math.sin(i / 2) * 5,
      vo2max: 45 + Math.min(5, Math.floor(i / 12)),
      tsb: 0,
    })
  }
  // TSB hesapla
  wellness.forEach(w => { w.tsb = Number((w.ctl - w.atl).toFixed(1)) })
  return wellness
}

export default function LabApp() {
  const [activities, setActivities] = useState([])
  const [wellnessData, setWellnessData] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [loadingActivities, setLoadingActivities] = useState(true)
  const [activityError, setActivityError] = useState('')
  const [analysis, setAnalysis] = useState(null)
  const [analysisLoading, setAnalysisLoading] = useState(false)
  const [analysisError, setAnalysisError] = useState('')
  const [activityIntervals, setActivityIntervals] = useState([])
  const [intervalsLoading, setIntervalsLoading] = useState(false)
  const analysisController = useRef(null)
  const [useMockData, setUseMockData] = useState(false)

  // API credentials kontrolü ve mock veri yükleme
  useEffect(() => {
    const controller = new AbortController()

    async function loadActivities() {
      setLoadingActivities(true)
      setActivityError('')
      try {
        let response
        if (useMockData) {
          // Mock veri kullan
          await new Promise(r => setTimeout(r, 300))
          response = {
            activities: generateMockActivities(),
            wellness: generateMockWellness(),
            athlete: { name: 'Demo Sporcu' },
            fetchedAt: new Date().toISOString(),
          }
        } else {
          response = await getDashboardData(controller.signal)
        }
        
        const rows = Array.isArray(response?.activities) ? response.activities : []
        const wellness = Array.isArray(response?.wellness) ? response.wellness : []
        const ordered = [...rows]
          .filter(activity => activity?.id !== null && activity?.id !== undefined)
          .sort((a, b) => new Date(b?.start_date_local || b?.start_date || b?.date || 0)
            - new Date(a?.start_date_local || a?.start_date || a?.date || 0))
        setActivities(ordered)
        setWellnessData(wellness)
        if (ordered.length) setSelectedId(String(ordered[0].id))
      } catch (error) {
        if (error.name === 'AbortError') return
        // API hatası olursa mock veriye düş
        if (!useMockData) {
          setUseMockData(true)
          setActivityError('API bağlantısı yok, demo verisi yükleniyor...')
          loadActivities()
        } else {
          setActivityError(error.message || 'Etkinlikler alınamadı.')
        }
      } finally {
        if (!controller.signal.aborted) setLoadingActivities(false)
      }
    }

    loadActivities()
    return () => {
      controller.abort()
      analysisController.current?.abort()
    }
  }, [useMockData])

  const recentActivities = useMemo(() => activities.slice(0, 200), [activities])

  async function loadAnalysis() {
    if (!selectedId) return

    analysisController.current?.abort()
    const controller = new AbortController()
    analysisController.current = controller

    try {
      setAnalysisLoading(true)
      setAnalysisError('')
      setAnalysis(null)
      setActivityIntervals([])
      setIntervalsLoading(true)

      const [analysisPayload, intervalsPayload] = await Promise.all([
        getActivityAnalysis(selectedId, controller.signal),
        getActivityIntervals(selectedId, controller.signal),
      ])
      if (controller.signal.aborted) return
      setAnalysis(analysisPayload)
      setActivityIntervals(intervalsPayload.intervals || [])
    } catch (error) {
      if (error.name === 'AbortError' || controller.signal.aborted) return
      setAnalysisError(error.message || 'Etkinlik analizi alınamadı.')
    } finally {
      if (!controller.signal.aborted) {
        setAnalysisLoading(false)
        setIntervalsLoading(false)
      }
    }
  }

  function selectActivity(event) {
    setSelectedId(event.target.value)
    setAnalysis(null)
    setAnalysisError('')
    setActivityIntervals([])
  }

  return (
    <main className="lab-shell">
      <div className="lab-container">
        <header className="lab-header">
          <div className="lab-brand">
            <span className="lab-eyebrow">Deneysel · Lab</span>
            <h1 className="lab-title">Bölge, zirve ve split analizi</h1>
            <p className="lab-subtitle">
              Intervals.icu stream'lerinden yerel olarak hesaplanır. Analiz sonuçları sunucuda saklanmaz.
            </p>
          </div>
          <div className="lab-header-actions">
            <span className="lab-badge">VITE_LAB_MODE</span>
            {useMockData && (
              <span className="lab-badge" style={{ background: 'rgba(230, 126, 34, 0.1)', borderColor: 'rgba(230, 126, 34, 0.3)', color: '#e67e22' }}>
                DEMO VERİSİ
              </span>
            )}
            <label className="lab-mock-toggle" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              <input
                type="checkbox"
                checked={useMockData}
                onChange={e => setUseMockData(e.target.checked)}
                style={{ width: '1rem', height: '1rem', accentColor: 'var(--color-primary)' }}
              />
              Demo verisi kullan
            </label>
            <a className="lab-back-link" href="#/">← Panele dön</a>
          </div>
        </header>

        <section className="lab-toolbar" aria-label="Etkinlik seçimi">
          <label className="lab-field">
            <span>Etkinlik</span>
            <select
              value={selectedId}
              onChange={selectActivity}
              disabled={loadingActivities || recentActivities.length === 0}
            >
              {recentActivities.length === 0 && <option value="">Etkinlik yok</option>}
              {recentActivities.map(activity => (
                <option key={String(activity.id)} value={String(activity.id)}>
                  {formatActivityOption(activity)}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="lab-button"
            onClick={loadAnalysis}
            disabled={!selectedId || analysisLoading}
          >
            {analysisLoading ? 'Analiz ediliyor…' : 'Analizi yükle'}
          </button>
          {activities.length > recentActivities.length && (
            <p className="lab-hint">
              Son {recentActivities.length} etkinlik listeleniyor ({activities.length} kayıt).
            </p>
          )}
        </section>

        {activityError && (
          <div className="lab-alert" role="alert">
            <p>{activityError}</p>
            <a href="#/">Bağlantı ayarlarına dön</a>
          </div>
        )}

        {analysisError && <p className="lab-alert" role="alert">{analysisError}</p>}
        {analysisLoading && (
          <p className="lab-status" role="status">Stream verileri alınıyor ve analiz hesaplanıyor…</p>
        )}

        {!loadingActivities && !activityError && activities.length === 0 && (
          <section className="lab-empty">
            <h2>Etkinlik bulunamadı</h2>
            <p>Analiz için önce panele dönüp Intervals.icu bağlantısını ve etkinlik geçmişini kontrol edin.</p>
            <a className="lab-button lab-button-link" href="#/">Panele dön</a>
          </section>
        )}

        {analysis && (
          <AnalysisResult analysis={analysis} intervalData={activityIntervals} />
        )}

        {!analysis && !analysisLoading && !analysisError && activities.length > 0 && (
          <section className="lab-empty">
            <h2>Bir etkinlik seçin</h2>
            <p>Seçili etkinlik için nabız bölgeleri, zirve değerler ve kilometre split'leri hesaplanır.</p>
          </section>
        )}
      </div>
    </main>
  )
}

function AnalysisResult({ analysis, intervalData }) {
  const { activity, available, zones, peaks, splits = [] } = analysis

  return (
    <>
      <section className="lab-activity-summary">
        <div>
          <h2>{activity?.name || 'Etkinlik'}</h2>
          <p>{[
            activity?.type,
            formatActivityDate(activity?.startDate),
            formatDistanceKm(activity?.distance),
            activity?.movingTime ? formatSplitDuration(activity.movingTime) : '',
          ].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="lab-availability" aria-label="Mevcut stream verileri">
          {AVAILABILITY.map(item => (
            <span
              key={item.key}
              className={available?.[item.key] ? 'lab-chip available' : 'lab-chip'}
              title={available?.[item.key] ? `${item.label} stream'i mevcut` : `${item.label} stream'i yok`}
            >
              {item.label}
            </span>
          ))}
        </div>
      </section>

      <div className="lab-grid">
        <ZoneCard
          title="Nabız bölgeleri"
          distribution={zones?.heartrate}
          unit="bpm"
          available={available?.heartrate}
          missingLabel="Nabız bölge sınırları aktivitede yok."
          missingStreamLabel="Bu etkinlikte nabız stream'i yok."
        />
      </div>

      <PeakTable peaks={peaks} />
      <SplitTable splits={splits} />
      <IntervalsTable intervals={intervalData} />
    </>
  )
}

function ZoneCard({ title, distribution, unit, available, missingLabel, missingStreamLabel }) {
  const zones = distribution?.zones || []

  return (
    <section className="lab-card">
      <div className="lab-card-heading">
        <h2>{title}</h2>
        {zones.length > 0 && <span>{formatSplitDuration(distribution.totalSeconds)} toplam</span>}
      </div>

      {zones.length > 0 ? (
        <ul className="lab-zone-list">
          {zones.map(zone => (
            <li key={zone.index}>
              <div className="lab-zone-heading">
                <strong>Z{zone.index}</strong>
                <span>{zone.min}–{zone.max} {unit}</span>
                <span>{formatSplitDuration(zone.seconds)} · %{numberFormat.format(zone.percent)}</span>
              </div>
              <div className="lab-zone-track" aria-hidden="true">
                <span style={{ width: `${Math.min(100, Math.max(0, zone.percent))}%` }} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="lab-empty-text">{available ? missingLabel : missingStreamLabel}</p>
      )}
    </section>
  )
}

function PeakTable({ peaks }) {
  const durations = peaks?.heartrate?.map(peak => peak.duration) || []
  const hasValues = durations.some(duration => (
    findPeak(peaks, 'heartrate', duration)?.value != null ||
    findPeak(peaks, 'velocity_smooth', duration)?.value != null
  ))

  return (
    <section className="lab-card">
      <div className="lab-card-heading">
        <h2>Zirve değerler</h2>
        <span>En iyi ortalama</span>
      </div>

      {durations.length > 0 && hasValues ? (
        <div className="lab-table-wrap">
          <table className="lab-table">
            <caption className="lab-visually-hidden">Süreye göre zirve nabız ve pace değerleri</caption>
            <thead>
              <tr>
                <th scope="col">Süre</th>
                <th scope="col">Nabız</th>
                <th scope="col">Pace</th>
              </tr>
            </thead>
            <tbody>
              {durations.map(duration => {
                const heartRate = findPeak(peaks, 'heartrate', duration)
                const speed = findPeak(peaks, 'velocity_smooth', duration)
                return (
                  <tr key={duration}>
                    <th scope="row">{formatPeakDuration(duration)}</th>
                    <td>{formatMetric(heartRate?.value, 'bpm')}</td>
                    <td>{speed?.paceSecondsPerKm ? formatPace(speed.paceSecondsPerKm) : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="lab-empty-text">Zirve değerler için yeterli stream verisi yok.</p>
      )}
    </section>
  )
}

function SplitTable({ splits }) {
  return (
    <section className="lab-card">
      <div className="lab-card-heading">
        <h2>Kilometre split'leri</h2>
        <span>{splits.length ? `${splits.length} split` : 'Hesaplanamadı'}</span>
      </div>

      {splits.length > 0 ? (
        <div className="lab-table-wrap">
          <table className="lab-table">
            <caption className="lab-visually-hidden">Kilometre bazında süre, pace, nabız ve tırmanış</caption>
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Mesafe</th>
                <th scope="col">Süre</th>
                <th scope="col">Pace</th>
                <th scope="col">Ort. nabız</th>
                <th scope="col">Tırmanış</th>
              </tr>
            </thead>
            <tbody>
              {splits.map(split => (
                <tr key={split.index}>
                  <td>{split.index}</td>
                  <td>{formatDistanceKm(split.distanceMeters)}</td>
                  <td>{formatSplitDuration(split.durationSeconds)}</td>
                  <td>{split.paceSecondsPerKm ? formatPace(split.paceSecondsPerKm) : '—'}</td>
                  <td>{formatMetric(split.averageHeartRate, 'bpm')}</td>
                  <td>{split.elevationGain === null ? '—' : `${Math.round(split.elevationGain)} m`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="lab-empty-text">Mesafe ve zaman stream'i olmadığı için split hesaplanamadı.</p>
      )}
    </section>
  )
}

function IntervalsTable({ intervals }) {
  if (!intervals || intervals.length === 0) {
    return null
  }

  const totalIntervals = intervals.length
  const totalDistance = intervals.reduce((sum, interval) => sum + (interval.distance || 0), 0)
  const totalDuration = intervals.reduce((sum, interval) => sum + (interval.duration || 0), 0)
  const avgHeartRateValues = intervals.filter(i => i.averageHeartRate !== null && i.averageHeartRate !== undefined).map(i => i.averageHeartRate)
  const avgHeartRate = avgHeartRateValues.length > 0
    ? avgHeartRateValues.reduce((sum, value) => sum + value, 0) / avgHeartRateValues.length
    : null

  return (
    <section className="lab-card">
      <div className="lab-card-heading">
        <h2>Tekrar (Interval) Bölümleri</h2>
        <span>{totalIntervals} tekrar · {formatSplitDuration(totalDuration)} toplam · {totalDistance >= 1000 ? (totalDistance / 1000).toFixed(1) + ' km' : Math.round(totalDistance) + ' m'}</span>
      </div>
      <div className="lab-table-wrap">
        <table className="lab-table">
          <caption className="lab-visually-hidden">Tekrar detayları: mesafe, süre, pace, ortalama nabız</caption>
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Mesafe</th>
              <th scope="col">Süre</th>
              <th scope="col">Pace</th>
              <th scope="col">Ort. nabız</th>
            </tr>
          </thead>
          <tbody>
            {intervals.map((interval, index) => (
              <tr key={index}>
                <td>{index + 1}</td>
                <td>{interval.distance !== null ? formatDistanceKm(interval.distance) : '—'}</td>
                <td>{interval.duration !== null ? formatSplitDuration(interval.duration) : '—'}</td>
                <td>{interval.distance && interval.duration ? formatPacePerKm(interval.distance, interval.duration) : '—'}</td>
                <td>{interval.averageHeartRate !== null ? formatMetric(interval.averageHeartRate, 'bpm') : '—'}</td>
              </tr>
            ))}
            <tr>
              <td colSpan="2" style={{ fontWeight: 'bold' }}>{totalIntervals} tekrar</td>
              <td style={{ fontWeight: 'bold' }}>{formatSplitDuration(totalDuration)}</td>
              <td style={{ fontWeight: 'bold' }}>{totalDistance >= 1000 ? formatPacePerKm(totalDistance, totalDuration) : '—'}</td>
              <td style={{ fontWeight: 'bold' }}>{avgHeartRate !== null ? formatMetric(Math.round(avgHeartRate), 'bpm') : '—'}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  )
}

function findPeak(peaks, metric, duration) {
  return peaks?.[metric]?.find(peak => peak.duration === duration) || null
}

function formatMetric(value, unit) {
  return value === null || value === undefined ? '—' : `${numberFormat.format(value)} ${unit}`
}

function formatPeakDuration(seconds) {
  const value = Number(seconds)
  if (!Number.isFinite(value) || value <= 0) return '—'
  return value >= 60 ? `${numberFormat.format(value / 60)} dk` : `${numberFormat.format(value)} sn`
}

function formatDistanceKm(meters) {
  const value = Number(meters)
  if (!Number.isFinite(value) || value <= 0) return '—'
  return `${(value / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} km`
}

function formatActivityDate(value) {
  if (!value || Number.isNaN(new Date(value).valueOf())) return ''
  return new Date(value).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' })
}

function formatActivityOption(activity) {
  const date = formatActivityDate(activity.start_date_local || activity.start_date || activity.date)
  const name = activity.name || activity.type || 'Etkinlik'
  const distance = Number(activity.distance)
  const distanceLabel = Number.isFinite(distance) && distance > 0
    ? ` · ${(distance / 1000).toFixed(1)} km`
    : ''
  return `${date || 'Tarih yok'} · ${name}${distanceLabel}`
}
