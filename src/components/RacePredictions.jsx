import React from 'react'
import PropTypes from 'prop-types'
import {
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Scatter,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  getRecentRoadRacePredictions,
  getTrailRaceHistory,
} from '../utils/racePrediction.js'
import './RacePredictions.css'

const raceDistances = [
  { key: '5K', label: '5 km', meters: 5000 },
  { key: '10K', label: '10 km', meters: 10000 },
  { key: 'Half Marathon', label: 'Yarı maraton', meters: 21097.5 },
  { key: 'Marathon', label: 'Maraton', meters: 42195 },
]

const raceDistanceTicks = raceDistances.map(distance => distance.meters / 1000)

function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '—'
  const total = Math.round(seconds)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const remainingSeconds = total % 60
  return hours
    ? `${hours}:${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`
    : `${minutes}:${String(remainingSeconds).padStart(2, '0')}`
}

function formatChartDuration(seconds) {
  if (!Number.isFinite(Number(seconds)) || Number(seconds) <= 0) return ''
  const total = Math.round(Number(seconds))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  return hours ? `${hours} sa ${minutes} dk` : `${minutes} dk`
}

function formatDistanceTick(value) {
  const distance = Number(value)
  return distance.toLocaleString('tr-TR', { maximumFractionDigits: 0 })
}

function formatDistance(meters) {
  return `${(meters / 1000).toFixed(1)} km`
}

function formatDate(value) {
  const date = new Date(value)
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium' }).format(date)
    : 'Tarih yok'
}

export default function RacePredictions({ activities = [], raceTypes = {}, className = '' }) {
  const roadRaceModel = getRecentRoadRacePredictions(activities, raceTypes)
  const predictions = roadRaceModel.predictions
  const trailHistory = getTrailRaceHistory(activities, raceTypes)
  const usesRunHistory = roadRaceModel.source === 'best-run-history'
  const confidenceLabel = usesRunHistory
    ? `Koşu geçmişinden yaklaşık tahmin · ${roadRaceModel.effortCount} performans girdisi`
    : roadRaceModel.confidence === 'medium'
      ? `Orta — son 12 ayda ${roadRaceModel.raceCount} işaretli yarış`
      : `Sınırlı — son 12 ayda ${roadRaceModel.raceCount} işaretli yarış`
  const predictionPoints = raceDistances
    .filter(({ key }) => predictions[key])
    .map(({ key, label, meters }) => ({
      distanceKm: meters / 1000,
      distanceLabel: label,
      predictedSeconds: predictions[key].timeSeconds,
    }))
  const racePoints = roadRaceModel.races.map(race => ({
    distanceKm: race.distanceKm,
    distanceLabel: `${race.distanceKm.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} km`,
    actualSeconds: race.timeSeconds,
    raceName: race.name,
    date: race.date,
  }))
  const chartData = [...predictionPoints, ...racePoints].sort((a, b) => a.distanceKm - b.distanceKm)
  const chartTimes = [
    ...predictionPoints.map(point => point.predictedSeconds),
    ...racePoints.map(point => point.actualSeconds),
  ]
  const chartTimeDomain = chartTimes.length
    ? [
      Math.floor(Math.min(...chartTimes) / 60) * 60,
      Math.ceil(Math.max(...chartTimes) / 60) * 60,
    ]
    : ['auto', 'auto']
  const chartDescription = `${usesRunHistory
    ? `Son 12 ayın en iyi ${roadRaceModel.effortCount} koşu performansı`
    : `Son 12 ayda ${roadRaceModel.raceCount} işaretli yol yarışı`}. Tahmin çizgisi: 5 kilometre ${formatDuration(predictions['5K']?.timeSeconds)}, 10 kilometre ${formatDuration(predictions['10K']?.timeSeconds)}, yarı maraton ${formatDuration(predictions['Half Marathon']?.timeSeconds)}, maraton ${formatDuration(predictions.Marathon?.timeSeconds)}. Noktalar ${usesRunHistory ? 'tahmin girdisi olan koşuları' : 'gerçek yarış sürelerini'} gösterir.`

  return (
    <div className={`card race-predictions ${className}`}>
      <header className="card-header">
        <div>
          <h2 className="section-title">Yarış performansı</h2>
          <p className="race-prediction-intro">
            Yol ve patika kayıtları ayrı değerlendirilir. Model çıktıları yarış sonucu garantisi değildir.
          </p>
        </div>
      </header>

      <div className="card-body race-predictions-body">
        <section className="race-prediction-section" aria-labelledby="road-predictions-title">
          <h3 id="road-predictions-title">Yol koşusu</h3>
          <p className="race-prediction-copy">
            İşaretli yol yarışı sonuçları varsa onlar kullanılır. Yoksa son 12 aydaki en yüksek VDOT değerli uygun koşulardan yaklaşık tahmin üretilir; bu koşular antrenman olabilir ve tahmin yarış sonucu değildir.
          </p>

          {Object.keys(predictions).length ? (
            <>
              <p className="race-confidence">
                {confidenceLabel}. VDOT, 90 günlük yarı ömürle ağırlıklandırılır; çizgi eşdeğer süreyi, noktalar {usesRunHistory ? 'seçilen koşu kayıtlarını' : 'gerçek yarışları'} gösterir.
              </p>
              <div
                className="race-prediction-chart"
                role="img"
                aria-label={chartDescription}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={chartData} margin={{ top: 8, right: 12, bottom: 4, left: 4 }}>
                    <CartesianGrid stroke="var(--color-border-subtle)" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      type="number"
                      dataKey="distanceKm"
                      domain={[0, 42.2]}
                      ticks={raceDistanceTicks}
                      tickFormatter={formatDistanceTick}
                      tick={{ fill: 'var(--color-text-secondary)', fontSize: 11 }}
                      stroke="var(--color-border-strong)"
                      allowDataOverflow
                    />
                    <YAxis
                      type="number"
                      dataKey="actualSeconds"
                      name="Gerçek yarış"
                      domain={chartTimeDomain}
                      reversed
                      tickFormatter={formatChartDuration}
                      tick={{ fill: 'var(--color-text-secondary)', fontSize: 11 }}
                      stroke="var(--color-border-strong)"
                      width={58}
                    />
                    <Tooltip content={<RacePredictionTooltip />} />
                    <Legend
                      verticalAlign="top"
                      align="right"
                      height={34}
                      wrapperStyle={{ fontSize: 'var(--font-size-xs)' }}
                    />
                    <Line
                      type="monotone"
                      dataKey="predictedSeconds"
                      name="VDOT tahmini"
                      stroke="var(--color-primary)"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: 'var(--color-primary)', strokeWidth: 0 }}
                      activeDot={{ r: 6 }}
                      connectNulls
                      isAnimationActive={false}
                    />
                    <Scatter
                      dataKey="actualSeconds"
                      name={usesRunHistory ? 'Tahmin girdisi' : 'Gerçek yarış'}
                      fill="var(--color-accent)"
                      stroke="var(--color-text-primary)"
                      strokeWidth={1}
                      isAnimationActive={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              <p className="race-prediction-chart-caption">Mesafe (km) · Süre (saat:dakika)</p>
              <dl className="race-prediction-grid">
                {raceDistances.map(({ key, label }) => {
                  const prediction = predictions[key]
                  if (!prediction) return null
                  return (
                    <div className="race-prediction" key={key}>
                      <dt>{label}</dt>
                      <dd className="race-prediction-time">{prediction.formatted}</dd>
                      <dd className="race-prediction-source">Ağırlıklı VDOT {prediction.vdot}</dd>
                    </div>
                  )
                })}
              </dl>
            </>
          ) : (
            <p className="race-prediction-empty">
              Son 12 ayda tarih, mesafe ve süre bilgileri bulunan uygun bir koşu kaydı yok. Etkinlikleri yeniden senkronize edin veya bir yarış sonucunu “Yol yarışı” olarak işaretleyin.
            </p>
          )}
        </section>

        <section className="race-prediction-section" aria-labelledby="trail-predictions-title">
          <h3 id="trail-predictions-title">Patika koşusu</h3>
          <p className="race-prediction-copy">
            Yol VDOT modeli patika yarışlarına uygulanmaz. Parkur profili ve zemin bilgisi olmadan süre tahmini üretilmiyor.
          </p>
          {trailHistory.length ? (
            <ol className="trail-race-history">
              {trailHistory.map((race, index) => (
                <li key={`${race.name}-${race.date}-${index}`}>
                  <div>
                    <strong>{race.name}</strong>
                    <span>{formatDate(race.date)}</span>
                  </div>
                  <span>{formatDistance(race.distanceMeters)}</span>
                  <span>{formatDuration(race.timeSeconds)}</span>
                  <span>{race.elevationGainMeters > 0 ? `${Math.round(race.elevationGainMeters)} m çıkış` : 'Çıkış verisi yok'}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="race-prediction-empty">
              Patika yarışı kaydı bulunamadı. Etkinlik detayından Patika yarışı olarak işaretleyin.
            </p>
          )}
          <p className="race-prediction-source-note">
            Bu sürüm patika sonuçlarını karşılaştırma için listeler, fakat farklı parkurlar için sayısal tahmin yapmaz.
            <a href="https://pubmed.ncbi.nlm.nih.gov/28869746/" target="_blank" rel="noopener noreferrer">
              Dağ ultramaratonu performans araştırması
            </a>
          </p>
        </section>
      </div>
    </div>
  )
}

function RacePredictionTooltip({ active, payload }) {
  const items = payload?.filter(item => Number.isFinite(Number(item.value))) || []
  if (!active || !items.length) return null

  const distanceKm = items[0].payload?.distanceKm
  const distanceLabel = Number.isFinite(Number(distanceKm))
    ? `${Number(distanceKm).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} km`
    : ''

  return (
    <div className="race-chart-tooltip">
      {distanceLabel && <strong>{distanceLabel}</strong>}
      <ul>
        {items.map((item, index) => {
          const point = item.payload || {}
          const isObservedEffort = item.dataKey === 'actualSeconds'
          return (
            <li key={`${item.dataKey}-${point.raceName || index}`}>
              <span className="race-chart-tooltip-series">
                <span className="race-chart-tooltip-dot" style={{ backgroundColor: item.color }} aria-hidden="true" />
                <span>{item.name}{isObservedEffort && point.raceName ? ` · ${point.raceName}` : ''}</span>
              </span>
              <strong>{formatDuration(Number(item.value))}</strong>
              {isObservedEffort && point.date && <time>{formatDate(point.date)}</time>}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

RacePredictions.propTypes = {
  activities: PropTypes.array,
  raceTypes: PropTypes.object,
  className: PropTypes.string,
}
