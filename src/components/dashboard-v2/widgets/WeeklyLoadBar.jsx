import React, { useMemo } from 'react'
import { formatDate, formatDuration } from '../../utils/trainingAnalysis'
import './WeeklyLoadBar.css'

export default function WeeklyLoadBar({ 
  activities, 
  weeks = 8,
  showTSS = true,
  showDuration = true,
  showCount = true,
  height = 220,
  onWeekClick,
}) {
  const weeklyData = useMemo(() => {
    if (!activities?.length) return []
    
    const now = new Date()
    const weeksData = []
    
    for (let i = weeks - 1; i >= 0; i--) {
      const weekEnd = new Date(now)
      weekEnd.setDate(now.getDate() - now.getDay() - i * 7) // Sunday end
      weekEnd.setHours(23, 59, 59, 999)
      
      const weekStart = new Date(weekEnd)
      weekStart.setDate(weekEnd.getDate() - 6)
      weekStart.setHours(0, 0, 0, 0)
      
      const weekActivities = activities.filter(a => {
        const date = new Date(a.start_date_local || a.start_date || a.date)
        return date >= weekStart && date <= weekEnd
      })
      
      const totalTSS = weekActivities.reduce((sum, a) => sum + (a.icu_training_load || a.training_load || 0), 0)
      const totalDuration = weekActivities.reduce((sum, a) => sum + (a.moving_time || a.elapsed_time || 0), 0)
      const totalDistance = weekActivities.reduce((sum, a) => sum + (a.distance || 0), 0)
      
      weeksData.push({
        weekIndex: weeks - 1 - i,
        startDate: weekStart,
        endDate: weekEnd,
        label: `${weekStart.getDate()}.${weekStart.getMonth() + 1}–${weekEnd.getDate()}.${weekEnd.getMonth() + 1}`,
        shortLabel: `${weekStart.getDate()}/${weekStart.getMonth() + 1}`,
        count: weekActivities.length,
        tss: Math.round(totalTSS),
        duration: totalDuration,
        distance: Math.round(totalDistance / 1000),
        activities: weekActivities,
        isCurrent: i === 0,
      })
    }
    
    return weeksData
  }, [activities, weeks])

  const maxTSS = Math.max(...weeklyData.map(w => w.tss), 1)
  const maxDuration = Math.max(...weeklyData.map(w => w.duration), 1)

  if (!weeklyData.length) {
    return <div className="weekly-load-bar empty" style={{ height }}>Aktivite verisi yok</div>
  }

  return (
    <div className="weekly-load-bar" style={{ height }}>
      <header className="bar-header">
        <h3 className="bar-title">Haftalık Antrenman Yükü</h3>
        <span className="bar-subtitle">Son {weeks} Hafta</span>
      </header>
      
      <div className="bar-chart" role="img" aria-label={`Haftalık TSS dağılımı, en yüksek ${maxTSS} TSS`}>
        {weeklyData.map((week, index) => (
          <WeekBar
            key={week.weekIndex}
            week={week}
            maxTSS={maxTSS}
            maxDuration={maxDuration}
            index={index}
            total={weeklyData.length}
            onClick={onWeekClick}
            showTSS={showTSS}
            showDuration={showDuration}
            showCount={showCount}
          />
        ))}
      </div>
      
      <div className="bar-legend">
        <div className="legend-item">
          <span className="legend-color tss" />
          <span>TSS</span>
        </div>
        <div className="legend-item">
          <span className="legend-color duration" />
          <span>Süre</span>
        </div>
        <div className="legend-item">
          <span className="legend-color count" />
          <span>Aktivite</span>
        </div>
      </div>
    </div>
  )
}

function WeekBar({ 
  week, 
  maxTSS, 
  maxDuration, 
  index, 
  total,
  onClick,
  showTSS,
  showDuration,
  showCount,
}) {
  const tssHeight = maxTSS > 0 ? (week.tss / maxTSS) * 100 : 0
  const durationHeight = maxDuration > 0 ? (week.duration / maxDuration) * 100 : 0
  
  const handleClick = () => onClick?.(week)
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onClick?.(week)
    }
  }

  return (
    <div 
      className={`week-bar ${week.isCurrent ? 'current' : ''}`}
      style={{ 
        '--tss-height': `${tssHeight}%`,
        '--duration-height': `${durationHeight}%`,
        '--bar-index': index,
        '--total-bars': total,
      }}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      tabIndex={onClick ? 0 : undefined}
      role={onClick ? 'button' : 'group'}
      aria-label={`Hafta ${week.label}: ${week.tss} TSS, ${week.count} aktivite, ${Math.round(week.duration/60)}dk`}
      aria-pressed={week.isCurrent}
    >
      <div className="bar-columns">
        {showTSS && (
          <div className="bar-column tss" title={`${week.tss} TSS`}>
            <div className="bar-fill tss" style={{ height: 'var(--tss-height)' }} />
            <span className="bar-value tss">{week.tss}</span>
          </div>
        )}
        {showDuration && (
          <div className="bar-column duration" title={`${Math.round(week.duration/60)}dk`}>
            <div className="bar-fill duration" style={{ height: 'var(--duration-height)' }} />
            <span className="bar-value duration">{Math.round(week.duration/60)}dk</span>
          </div>
        )}
        {showCount && (
          <div className="bar-column count" title={`${week.count} aktivite`}>
            <div className="bar-fill count" style={{ height: `${Math.min(100, (week.count / 10) * 100)}%` }} />
            <span className="bar-value count">{week.count}</span>
          </div>
        )}
      </div>
      
      <div className="bar-label">
        <span className={week.isCurrent ? 'current-badge' : ''}>{week.shortLabel}</span>
      </div>
      
      <div className="bar-tooltip" aria-hidden="true">
        <div className="tooltip-row"><strong>{week.label}</strong></div>
        <div className="tooltip-row">TSS: {week.tss}</div>
        <div className="tooltip-row">Süre: {Math.round(week.duration/60)}dk</div>
        <div className="tooltip-row">Mesafe: {week.distance}km</div>
        <div className="tooltip-row">Aktivite: {week.count}</div>
      </div>
    </div>
  )
}
