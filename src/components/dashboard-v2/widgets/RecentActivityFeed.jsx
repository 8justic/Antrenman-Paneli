import React, { useMemo } from 'react'
import { formatDate, formatDuration, formatDistance, formatPace } from '../../utils/trainingAnalysis'
import './RecentActivityFeed.css'

export default function RecentActivityFeed({ 
  activities, 
  max = 5,
  title = 'Son Aktiviteler',
  subtitle = 'En son antrenmanlarınız',
  onViewAll,
  onActivityClick,
  compact = false,
  showPace = true,
  showHeartRate = true,
  showTSS = true,
}) {
  const recentActivities = useMemo(() => {
    if (!activities?.length) return []
    return activities.slice(0, max)
  }, [activities, max])

  const totalActivities = activities?.length || 0

  if (!recentActivities.length) {
    return (
      <div className="activity-feed empty">
        <header className="feed-header">
          <h3 className="feed-title">{title}</h3>
          <p className="feed-subtitle">{subtitle}</p>
        </header>
        <div className="feed-empty">
          <span className="empty-icon">🏃</span>
          <p>Aktivite bulunamadı</p>
          <small>Veri senkronize edin veya dosya yükleyin</small>
        </div>
        {onViewAll && (
          <button className="btn btn-ghost btn-sm" onClick={onViewAll}>
            Tüm Aktiviteleri Gör
          </button>
        )}
      </div>
    )
  }

  return (
    <div className={`activity-feed ${compact ? 'compact' : ''}`}>
      <header className="feed-header">
        <div>
          <h3 className="feed-title">{title}</h3>
          <p className="feed-subtitle">
            {subtitle} · {totalActivities} toplam
          </p>
        </div>
        {onViewAll && totalActivities > max && (
          <button className="btn btn-ghost btn-sm" onClick={onViewAll}>
            Tümünü gör ({totalActivities})
          </button>
        )}
      </header>

      <div className="feed-list" role="list" aria-label="Son aktiviteler">
        {recentActivities.map((activity, index) => (
          <ActivityItem
            key={activity.id || index}
            activity={activity}
            index={index}
            onClick={() => onActivityClick?.(activity)}
            showPace={showPace}
            showHeartRate={showHeartRate}
            showTSS={showTSS}
            compact={compact}
          />
        ))}
      </div>

      {onViewAll && totalActivities > max && (
        <button className="btn btn-ghost btn-sm view-all" onClick={onViewAll}>
          {totalActivities - max} aktivite daha gör →
        </button>
      )}
    </div>
  )
}

function ActivityItem({ 
  activity, 
  index,
  onClick,
  showPace,
  showHeartRate,
  showTSS,
  compact,
}) {
  const date = activity.start_date_local || activity.start_date || activity.date
  const name = activity.name || activity.type || 'Aktivite'
  const type = activity.type || activity.sport || 'Activity'
  const distance = activity.distance
  const movingTime = activity.moving_time || activity.elapsed_time
  const avgHR = activity.average_heartrate
  const tss = activity.icu_training_load || activity.training_load

  const isRun = /run|running|treadmill|trail|koşu/i.test(type)
  const pace = isRun && distance && movingTime 
    ? movingTime / (distance / 1000) 
    : null

  const handleClick = () => onClick?.(activity)
  const handleKeyDown = (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && onClick) {
      e.preventDefault()
      onClick(activity)
    }
  }

  return (
    <li 
      className={`activity-item ${compact ? 'compact' : ''}`}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      tabIndex={onClick ? 0 : undefined}
      role={onClick ? 'button' : 'listitem'}
      aria-label={`${formatDate(date)}: ${name}, ${formatDistance(distance)} km, ${formatDuration(movingTime)}`}
    >
      <div className="activity-date">
        <span className="activity-day">{new Date(date).getDate()}</span>
        <span className="activity-month">{new Date(date).toLocaleDateString('tr-TR', { month: 'short' })}</span>
      </div>
      
      <div className="activity-main">
        <div className="activity-header">
          <h4 className="activity-name">{name}</h4>
          <span className="activity-type">{type}</span>
        </div>
        
        <div className="activity-metrics">
          <span className="metric metric-distance" title="Mesafe">
            <span aria-hidden="true">📏</span>
            {formatDistance(distance)} km
          </span>
          <span className="metric metric-duration" title="Süre">
            <span aria-hidden="true">⏱</span>
            {formatDuration(movingTime)}
          </span>
          {showPace && pace && (
            <span className="metric metric-pace" title="Pace">
              <span aria-hidden="true">⚡</span>
              {formatPace(pace)}/km
            </span>
          )}
          {showHeartRate && avgHR && (
            <span className="metric metric-hr" title="Ort. Nabız">
              <span aria-hidden="true">💓</span>
              {avgHR} bpm
            </span>
          )}
          {showTSS && tss && (
            <span className="metric metric-tss" title="Training Stress Score">
              <span aria-hidden="true">⚡</span>
              {tss} TSS
            </span>
          )}
        </div>
      </div>

      <div className="activity-chevron" aria-hidden="true">
        →
      </div>
    </li>
  )
}

function formatDate(dateStr) {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })
}

function formatDuration(seconds) {
  if (!seconds) return '—'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  return h > 0 ? `${h}s ${m}dk` : `${m}dk`
}

function formatDistance(meters) {
  if (!meters) return '—'
  return (meters / 1000).toFixed(2)
}

function formatPace(secondsPerKm) {
  if (!secondsPerKm) return '—'
  const m = Math.floor(secondsPerKm / 60)
  const s = Math.round(secondsPerKm % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}