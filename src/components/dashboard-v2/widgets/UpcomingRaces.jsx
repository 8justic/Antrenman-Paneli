import React, { useMemo } from 'react'
import { formatDate } from '../../utils/trainingAnalysis'
import './UpcomingRaces.css'

export default function UpcomingRaces({ 
  races, 
  max = 3,
  title = 'Yaklaşan Yarışlar',
  subtitle = 'Planlı etkinlikler',
  onViewAll,
  onRaceClick,
  compact = false,
}) {
  const now = new Date()
  const upcoming = useMemo(() => {
    if (!races?.length) return []
    return races
      .map(r => ({
        ...r,
        dateObj: new Date(r.date),
        daysUntil: Math.ceil((new Date(r.date) - now) / 86400000),
      }))
      .filter(r => r.daysUntil >= 0)
      .sort((a, b) => a.daysUntil - b.daysUntil)
      .slice(0, max)
  }, [races, max])

  const totalRaces = races?.filter(r => new Date(r.date) >= now).length || 0

  if (!upcoming.length) {
    return (
      <div className="upcoming-races empty">
        <header className="races-header">
          <h3 className="races-title">{title}</h3>
          <p className="races-subtitle">{subtitle}</p>
        </header>
        <div className="races-empty">
          <span className="empty-icon">🏁</span>
          <p>Planlı yarış yok</p>
          <small>Aktivite etiketleme ile yarış ekleyin</small>
        </div>
        {onViewAll && (
          <button className="btn btn-ghost btn-sm" onClick={onViewAll}>
            Tüm Yarışları Gör
          </button>
        )}
      </div>
    )
  }

  return (
    <div className={`upcoming-races ${compact ? 'compact' : ''}`}>
      <header className="races-header">
        <div>
          <h3 className="races-title">{title}</h3>
          <p className="races-subtitle">
            {subtitle} · {totalRaces} yarış planlı
          </p>
        </div>
        {onViewAll && totalRaces > max && (
          <button className="btn btn-ghost btn-sm" onClick={onViewAll}>
            Tümünü gör ({totalRaces})
          </button>
        )}
      </header>

      <ul className="races-list" role="list" aria-label="Yaklaşan yarışlar">
        {upcoming.map((race, index) => (
          <li 
            key={race.id || index}
            className={`race-card ${race.daysUntil <= 7 ? 'urgent' : ''} ${race.daysUntil === 0 ? 'today' : ''}`}
            onClick={() => onRaceClick?.(race)}
            role={onRaceClick ? 'button' : 'listitem'}
            tabIndex={onRaceClick ? 0 : undefined}
            onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && onRaceClick) { e.preventDefault(); onRaceClick(race) } }}
          >
            <div className="race-date">
              <span className="race-day">{race.dateObj.getDate()}</span>
              <span className="race-month">{race.dateObj.toLocaleDateString('tr-TR', { month: 'short' })}</span>
              <span className="race-year">{race.dateObj.getFullYear()}</span>
              <span className="race-countdown" aria-label={`${race.daysUntil} gün kaldı`}>
                {race.daysUntil === 0 ? 'BUGÜN' : race.daysUntil === 1 ? 'YARIN' : `${race.daysUntil} gün`}
              </span>
            </div>
            
            <div className="race-info">
              <h4 className="race-name">{race.name}</h4>
              <div className="race-meta">
                <span className="race-distance">
                  <span aria-hidden="true">📏</span> {race.distance}
                </span>
                {race.type && (
                  <span className="race-type">
                    <span aria-hidden="true">{race.type === 'trail' ? '🏔' : '🛣'}</span> {race.type === 'trail' ? 'Trail' : 'Yol'}
                  </span>
                )}
                {race.elevation && (
                  <span className="race-elevation">
                    <span aria-hidden="true">⛰</span> {race.elevation}m
                  </span>
                )}
              </div>
            </div>

            <div className="race-progress" role="progressbar" aria-valuenow={Math.max(0, 100 - race.daysUntil * 2)} aria-valuemin={0} aria-valuemax={100} aria-label={`${race.name} için ${race.daysUntil} gün kaldı`}>
              <div className="progress-bar" style={{ width: `${Math.max(0, 100 - race.daysUntil * 2)}%` }} />
            </div>
          </li>
        ))}
      </ul>

      {onViewAll && totalRaces > max && (
        <button className="btn btn-ghost btn-sm view-all" onClick={onViewAll}>
          {totalRaces - max} yarış daha gör →
        </button>
      )}
    </div>
  )
}