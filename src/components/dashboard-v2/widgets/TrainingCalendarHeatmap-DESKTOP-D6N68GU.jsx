import React, { useMemo, useState, useCallback } from 'react'
import './TrainingCalendarHeatmap.css'

/**
 * Training Calendar Heatmap - GitHub-style activity calendar with training data
 * Features: drag-drop workout planning, color-coded intensity, tooltip details
 */
export default function TrainingCalendarHeatmap({ 
  activities, 
  weeks = 52,
  onDayClick,
  onWorkoutDrop,
  selectedDate,
  plannedWorkouts = [],
  compact = false,
}) {
  const [hoveredDay, setHoveredDay] = useState(null)
  const [draggedWorkout, setDraggedWorkout] = useState(null)

  const calendarData = useMemo(() => {
    if (!activities?.length) return []
    
    const now = new Date()
    const endDate = new Date(now.getFullYear(), 11, 31)
    const startDate = new Date(now.getFullYear(), 0, 1)
    
    // Group activities by date
    const activityMap = new Map()
    activities.forEach(a => {
      const date = new Date(a.start_date_local || a.start_date || a.date)
      const key = date.toISOString().split('T')[0]
      if (!activityMap.has(key)) activityMap.set(key, [])
      activityMap.get(key).push(a)
    })

    const weeksData = []
    let currentDate = new Date(startDate)
    
    for (let w = 0; w < weeks; w++) {
      const weekStart = new Date(currentDate)
      weekStart.setDate(currentDate.getDate() - currentDate.getDay()) // Monday start
      
      const weekData = {
        weekNumber: w + 1,
        days: []
      }
      
      for (let d = 0; d < 7; d++) {
        const dayDate = new Date(weekStart)
        dayDate.setDate(weekStart.getDate() + d)
        const key = dayDate.toISOString().split('T')[0]
        
        const dayActivities = activityMap.get(key) || []
        const planned = plannedWorkouts.filter(p => p.date === key)
        
        let totalTSS = 0
        let totalDuration = 0
        let maxIntensity = 0
        let types = []
        
        dayActivities.forEach(a => {
          totalTSS += a.icu_training_load || a.training_load || 0
          totalDuration += a.moving_time || a.elapsed_time || 0
          const intensity = a.average_heartrate ? a.average_heartrate / 200 : 0
          maxIntensity = Math.max(maxIntensity, intensity)
          types.push(a.type || 'Activity')
        })
        
        planned.forEach(p => {
          totalTSS += p.estimatedTSS || 0
          totalDuration += p.duration || 0
          maxIntensity = Math.max(maxIntensity, p.intensity || 0.5)
          types.push(p.name || 'Planned')
        })
        
        // Calculate intensity level (0-4)
        let intensityLevel = 0
        if (totalTSS > 150) intensityLevel = 4
        else if (totalTSS > 100) intensityLevel = 3
        else if (totalTSS > 50) intensityLevel = 2
        else if (totalTSS > 0) intensityLevel = 1
        
        const isToday = dayDate.toDateString() === now.toDateString()
        const isFuture = dayDate > now
        const isSelected = selectedDate && key === selectedDate
        
        weekData.days.push({
          date: dayDate,
          key,
          intensityLevel,
          totalTSS,
          totalDuration,
          maxIntensity,
          types: [...new Set(types)],
          activityCount: dayActivities.length + planned.length,
          isToday,
          isFuture,
          isSelected,
          activities: dayActivities,
          planned
        })
      }
      
      weeksData.push(weekData)
      currentDate.setDate(currentDate.getDate() + 7)
    }
    
    return weeksData
  }, [activities, weeks, plannedWorkouts, selectedDate])

  const intensityColors = [
    'var(--color-neutral-200)', // 0 - no activity
    'var(--color-success-light)', // 1 - low
    'var(--color-success)',       // 2 - moderate
    'var(--color-warning)',       // 3 - high
    'var(--color-danger)'         // 4 - very high
  ]

  const dayNames = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']

  const handleDragOver = useCallback((e, day) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }, [])

  const handleDrop = useCallback((e, day) => {
    e.preventDefault()
    if (draggedWorkout && onWorkoutDrop) {
      onWorkoutDrop(draggedWorkout, day.key)
    }
    setDraggedWorkout(null)
  }, [draggedWorkout, onWorkoutDrop])

  const handleDragStart = useCallback((e, workout) => {
    setDraggedWorkout(workout)
    e.dataTransfer.effectAllowed = 'move'
  }, [])

  if (!calendarData.length) {
    return (
      <div className="calendar-heatmap empty">
        <div className="empty-state">
          <span className="empty-icon">📅</span>
          <p>Aktivite verisi yok</p>
        </div>
      </div>
    )
  }

  return (
    <div className={`calendar-heatmap ${compact ? 'compact' : ''}`}>
      <header className="heatmap-header">
        <h3 className="heatmap-title">Yıllık Antrenman Takvimi</h3>
        <p className="heatmap-subtitle">{calendarData.length} hafta · {activities?.length || 0} aktivite</p>
      </header>

      <div className="heatmap-legend">
        <span>Daha az</span>
        <div className="legend-gradient">
          {intensityColors.slice(1).map((color, i) => (
            <div key={i} className="legend-color" style={{ background: color }} />
          ))}
        </div>
        <span>Daha fazla</span>
      </div>

      <div className="heatmap-grid" role="grid" aria-label="Antrenman takvimi">
        {/* Day headers */}
        <div className="day-headers" role="row">
          {dayNames.map((day, i) => (
            <div key={i} className="day-header" role="columnheader">
              {day}
            </div>
          ))}
        </div>

        {/* Weeks */}
        {calendarData.map((week, w) => (
          <div key={w} className="week-row" role="row">
            {week.days.map((day, d) => (
              <div
                key={`${w}-${d}`}
                className={`day-cell ${day.intensityLevel > 0 ? `level-${day.intensityLevel}` : ''} ${day.isToday ? 'today' : ''} ${day.isFuture ? 'future' : ''} ${day.isSelected ? 'selected' : ''}`}
                role="gridcell"
                aria-label={`${day.date.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' })}: ${day.totalTSS} TSS, ${day.activityCount} aktivite`}
                onClick={() => onDayClick?.(day)}
                onMouseEnter={() => setHoveredDay(day)}
                onMouseLeave={() => setHoveredDay(null)}
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, day)}
                style={{ backgroundColor: intensityColors[day.intensityLevel] }}
              >
                <span className="day-number">{day.date.getDate()}</span>
                {day.totalTSS > 0 && (
                  <span className="day-tss">{Math.round(day.totalTSS)}</span>
                )}
                {day.planned.length > 0 && (
                  <span className="planned-badge" title={`${day.planned.length} planlı antrenman`}>
                    {day.planned.length}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Tooltip */}
        {hoveredDay && (
          <div className="heatmap-tooltip" style={{
            top: hoveredDay.date.getDate() * 20,
            left: (hoveredDay.date.getDay() * 35) + 50
          }}>
            <div className="tooltip-header">
              <strong>{hoveredDay.date.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</strong>
              {hoveredDay.isToday && <span className="today-badge">Bugün</span>}
            </div>
            {hoveredDay.totalTSS > 0 && (
              <div className="tooltip-stats">
                <div><span>TSS:</span> <strong>{Math.round(hoveredDay.totalTSS)}</strong></div>
                <div><span>Süre:</span> <strong>{Math.round(hoveredDay.totalDuration / 60)} dk</strong></div>
                <div><span>Aktivite:</span> <strong>{hoveredDay.activityCount}</strong></div>
              </div>
            )}
            {hoveredDay.types.length > 0 && (
              <div className="tooltip-types">
                {hoveredDay.types.slice(0, 3).map((t, i) => (
                  <span key={i} className="type-tag">{t}</span>
                ))}
              </div>
            )}
            {hoveredDay.planned.length > 0 && (
              <div className="tooltip-planned">
                <strong>Planlı:</strong>
                <ul>
                  {hoveredDay.planned.map((p, i) => (
                    <li key={i}>{p.name} - {p.duration}dk - TSS: {p.estimatedTSS}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Drag source panel */}
      <div className="workout-palette" role="list" aria-label="Planlanabilir antrenmanlar">
        <h4>Sürükle-Bırak Planla</h4>
        <div className="palette-items">
          {[
            { name: 'Kolay Koşu', duration: 45, estimatedTSS: 40, intensity: 0.5, color: 'var(--color-success)' },
            { name: 'Tempo Koşu', duration: 60, estimatedTSS: 75, intensity: 0.75, color: 'var(--color-warning)' },
            { name: 'Interval', duration: 50, estimatedTSS: 85, intensity: 0.85, color: 'var(--color-danger)' },
            { name: 'Uzun Koşu', duration: 90, estimatedTSS: 110, intensity: 0.65, color: 'var(--color-primary)' },
            { name: 'Bisiklet', duration: 120, estimatedTSS: 90, intensity: 0.6, color: 'var(--color-accent)' },
            { name: 'Yüzme', duration: 45, estimatedTSS: 50, intensity: 0.6, color: 'var(--color-info)' },
          ].map((w, i) => (
            <div
              key={i}
              className="palette-item"
              draggable
              onDragStart={(e) => handleDragStart(e, w)}
              style={{ borderLeftColor: w.color }}
            >
              <div className="palette-name">{w.name}</div>
              <div className="palette-meta">
                <span>{w.duration}dk</span>
                <span>{w.estimatedTSS} TSS</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default TrainingCalendarHeatmap