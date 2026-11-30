import React from 'react'
import { getActivityCoachContext } from '../utils/wellnessCoach'
import { formatDistance, formatDuration } from '../utils/trainingAnalysis'
import { formatRecordValue } from '../utils/dashboardView'
import { ACTIVITY_TAG_OPTIONS } from '../utils/activityTags'
import { RACE_TYPE_OPTIONS } from '../utils/raceClassification'
import { formatPacePerKm, formatSplitDuration, getRepeatedDistanceLabel, getWorkSplits } from '../utils/activityIntervals'

// Local activity analysis data extraction
function getLocalAnalysis(activity) {
  return activity?.analysisMetadata || {}
}

const workoutTypeLabels = {
  interval: 'Interval',
  easy: 'Easy',
  tempo: 'Tempo / eşik',
  long: 'Long run',
  recovery: 'Toparlanma',
  strength: 'Kuvvet',
  other: 'Diğer',
  unknown: 'Tür belirsiz',
}

export default function ActivityCoachDetails({
  activity,
  activities,
  wellnessHistory,
  selectedTag,
  onTagChange,
  raceType,
  onRaceTypeChange,
  intervalDetails,
  onLoadIntervals,
}) {
  const localAnalysis = getLocalAnalysis(activity)
  // Merge local analysis metadata into activity for coach context
  const enhancedActivity = { ...activity, analysisMetadata: localAnalysis }
  const context = getActivityCoachContext(enhancedActivity, activities, wellnessHistory, selectedTag)
  const workSplits = getWorkSplits(intervalDetails?.data)
  const workoutMetrics = [
    { label: 'Spor', value: activity.type || activity.sport },
    { label: 'Mesafe', value: activity.distance != null ? `${formatDistance(activity.distance)} km` : null },
    { label: 'Süre', value: formatDuration(activity.moving_time ?? activity.elapsed_time) },
    { label: 'Ort. tempo', value: activity.average_speed ? formatPace(activity.average_speed) : null },
    { label: 'Ort. nabız', value: activity.average_heartrate != null ? `${activity.average_heartrate} bpm` : null },
    { label: 'Antrenman yükü', value: activity.icu_training_load ?? activity.training_load },
    { label: 'Kadans', value: activity.average_cadence ? `${Math.round(activity.average_cadence * 2)} spm` : null },
    { label: 'RPE', value: activity.perceived_exertion ?? activity.icu_rpe ?? activity.session_rpe },
    { label: 'Aralık sayısı', value: context.intervalCount },
  ].filter(metric => metric.value !== null && metric.value !== undefined && metric.value !== '' && metric.value !== '—')

  return (
    <div className="activity-coach-details">
      <section className="coach-workout-summary">
        <h3>Antrenman özeti</h3>
        <p className="coach-workout-type">{workoutTypeLabels[context.workoutType]}</p>
        {workoutMetrics.length > 0 && (
          <dl className="coach-metrics">
            {workoutMetrics.map(metric => (
              <React.Fragment key={metric.label}>
                <dt>{metric.label}</dt>
                <dd>{metric.value}</dd>
              </React.Fragment>
            ))}
          </dl>
        )}
        {context.heartRateZones && <p className="coach-evidence">Nabız bölgeleri: {context.heartRateZones}</p>}
        {context.evidence && <p className="coach-evidence">Türün dayanağı: {context.evidence}.</p>}
      </section>

      <section className="coach-recovery-summary">
        <h3>Toparlanma ölçüleri</h3>
        {context.recoveryMetrics.length ? (
          <dl className="coach-metrics">
            {context.recoveryMetrics.map(metric => (
              <React.Fragment key={metric.key}>
                <dt>{metric.label}</dt>
                <dd>{metric.value}</dd>
              </React.Fragment>
            ))}
          </dl>
        ) : <p className="muted-copy">Bu tarih için wellness ölçüsü kaydedilmemiş.</p>}
      </section>

      <section className="coach-comment">
        <h3>Koç yorumu</h3>
        <p>{context.comment}</p>
        {/* Local analysis enhancements */}
        {localAnalysis.sport && (
          <p className="local-analysis-note">
            <strong>{localAnalysis.sport === 'running' ? 'Koşu' : localAnalysis.sport === 'cycling' ? 'Bisiklet' : localAnalysis.sport === 'hiking' ? 'Yürüyüş' : 'Aktivite'}</strong>
            {localAnalysis.totalDistance > 0 && ` · ${(localAnalysis.totalDistance / 1000).toFixed(1)} km`}
          </p>
        )}
        {localAnalysis.ascent !== undefined && localAnalysis.ascent > 0 && (
          <p className="local-analysis-note">
            <strong>Çıkış:</strong> {localAnalysis.ascent} m
          </p>
        )}
        {localAnalysis.descent !== undefined && localAnalysis.descent > 0 && (
          <p className="local-analysis-note">
            <strong>İniş:</strong> {localAnalysis.descent} m
          </p>
        )}
        <label className="activity-tag-control">
          Etiket
          <select
            aria-label={`${activity.name || 'Etkinlik'} koç etiketi`}
            value={selectedTag || ''}
            onChange={event => onTagChange(event.target.value)}
          >
            <option value="">Otomatik algıla</option>
            {ACTIVITY_TAG_OPTIONS.map(option => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
        <label className="activity-tag-control">
          Yarış sınıflandırması
          <select
            aria-label={`${activity.name || 'Etkinlik'} yarış sınıflandırması`}
            value={raceType || ''}
            onChange={event => onRaceTypeChange(event.target.value)}
          >
            <option value="">Yarış değil</option>
            {RACE_TYPE_OPTIONS.map(option => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
        <p className="muted-copy">
          Yalnızca tamamlanmış gerçek yarışları veya yarış eforlarını işaretleyin; normal antrenmanları boş bırakın.
        </p>
      </section>

      {context.workoutType === 'interval' && (
        <section className="activity-interval-section">
          <h3>Çalışma tekrarları</h3>
          <div className="activity-interval-details">
            {intervalDetails?.status === 'loaded' ? (
              workSplits.length ? (
                <>
                  {getRepeatedDistanceLabel(workSplits) && (
                    <p className="interval-split-summary">
                      {intervalDetails.data.source === 'pace-estimate' ? 'Pace değişiminden tahmini: ' : ''}
                      {getRepeatedDistanceLabel(workSplits)}
                    </p>
                  )}
                  {intervalDetails.data.source === 'pace-estimate' && (
                    <p className="interval-estimate-note">Pace akışındaki hızlanma/yavaşlama bölümlerinden tahmin edildi; tur kaydı değildir.</p>
                  )}
                  <div className="interval-split-headings" aria-hidden="true">
                    <span>Tur</span>
                    <span>Mesafe</span>
                    <span>Süre</span>
                    <span>Pace</span>
                    <span>Ort. nabız</span>
                  </div>
                  <ol className="interval-split-list">
                    {workSplits.map((split, index) => (
                      <li key={`${index}-${split.duration}`}>
                        <span>{index + 1}. tur</span>
                        <span>{split.distance === null ? 'Mesafe yok' : `${Math.round(split.distance)} m`}</span>
                        <strong>{formatSplitDuration(split.duration)}</strong>
                        <span>{formatPacePerKm(split.distance, split.duration)}</span>
                        <span>{split.averageHeartRate === null ? '—' : `${Math.round(split.averageHeartRate)} bpm`}</span>
                      </li>
                    ))}
                  </ol>
                </>
              ) : <p className="muted-copy">Kaydedilmiş tur bulunamadı ve pace akışında güvenilir tekrarlar ayırt edilemedi. Saat turları ayrıca senkronize edilmediyse tekrar süreleri mevcut olmayabilir.</p>
            ) : intervalDetails?.status === 'error' ? (
              <div className="interval-load-error" role="alert">
                <p>{intervalDetails.message}</p>
                <button type="button" onClick={() => onLoadIntervals(activity)}>Yeniden dene</button>
              </div>
            ) : (
              <button
                type="button"
                className="interval-load-button"
                onClick={() => onLoadIntervals(activity)}
                disabled={intervalDetails?.status === 'loading' || !activity.id}
              >
                {intervalDetails?.status === 'loading' ? 'Tur verileri yükleniyor…' : 'Tur sürelerini göster'}
              </button>
            )}
          </div>
        </section>
      )}

      <details className="activity-raw-details">
        <summary>Tüm etkinlik verileri</summary>
        <dl>
          {Object.entries(activity).map(([name, value]) => (
            <React.Fragment key={name}>
              <dt>{name}</dt>
              <dd>{formatRecordValue(value)}</dd>
            </React.Fragment>
          ))}
        </dl>
      </details>
    </div>
  )
}

function formatPace(metersPerSecond) {
  const secondsPerKm = 1000 / Number(metersPerSecond)
  if (!Number.isFinite(secondsPerKm) || secondsPerKm <= 0) return '—'
  const rounded = Math.round(secondsPerKm)
  return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, '0')}/km`
}
