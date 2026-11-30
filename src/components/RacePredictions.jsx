import React from 'react'
import PropTypes from 'prop-types'
import {
  estimateVDOTFromRaceEfforts,
  getStandardRacePredictionsByDistance,
  getTrailRaceHistory,
} from '../utils/racePrediction.js'
import './RacePredictions.css'

const raceDistances = [
  { key: '5K', label: '5 km' },
  { key: '10K', label: '10 km' },
  { key: 'Half Marathon', label: 'Yarı maraton' },
  { key: 'Marathon', label: 'Maraton' },
]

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
  const raceResult = estimateVDOTFromRaceEfforts(activities, raceTypes)
  const predictions = getStandardRacePredictionsByDistance(raceResult.vdotByDistance)
  const trailHistory = getTrailRaceHistory(activities, raceTypes)
  const confidenceLabel = raceResult.confidence === 'medium'
    ? 'Orta — son 90 günde en az 3 işaretli yarış'
    : 'Sınırlı — sonuçları tahmin değil, yaklaşık eşdeğer performans olarak değerlendirin'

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
            VDOT yalnızca etkinlik detayında “Yol yarışı” olarak işaretlenen koşulardan hesaplanır.
            Antrenmanlar otomatik olarak yarış kabul edilmez.
          </p>

          {Object.keys(predictions).length ? (
            <>
              <p className="race-confidence">{confidenceLabel}</p>
              <dl className="race-prediction-grid">
                {raceDistances.map(({ key, label }) => {
                  const prediction = predictions[key]
                  if (!prediction) return null
                  const source = prediction.source
                  const sourceTime = source.elapsed_time || source.duration || source.moving_time || source.movingTime
                  return (
                    <div className="race-prediction" key={key}>
                      <dt>{label}</dt>
                      <dd className="race-prediction-time">{prediction.formatted}</dd>
                      <dd className="race-prediction-source">
                        Dayanak: {source.name || 'İşaretli yol yarışı'} · {formatDistance(source.distance || source.distance_meters || 0)}
                        {sourceTime ? ` · gerçek süre ${formatDuration(Number(sourceTime))}` : ''}
                        {source.start_date_local || source.start_date || source.date
                          ? ` · ${formatDate(source.start_date_local || source.start_date || source.date)}`
                          : ''}
                        {` · VDOT ${prediction.vdot}`}
                      </dd>
                    </div>
                  )
                })}
              </dl>
            </>
          ) : (
            <p className="race-prediction-empty">
              Henüz işaretli yol yarışı yok. Etkinlikler sekmesinde bir yarışın “Yarış sınıflandırması” alanından Yol yarışı seçin.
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

RacePredictions.propTypes = {
  activities: PropTypes.array,
  raceTypes: PropTypes.object,
  className: PropTypes.string,
}
