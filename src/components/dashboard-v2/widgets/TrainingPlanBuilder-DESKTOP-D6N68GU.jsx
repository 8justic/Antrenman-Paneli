import React, { useState, useMemo, useCallback } from 'react'
import { AutoResponsiveGrid } from '../layout/ResponsiveGrid'
import MetricWidget from './MetricWidget'
import EmptyStateWidget from './EmptyStateWidget'
import './TrainingPlanBuilder.css'

/**
 * Training Plan Builder - Drag-drop weekly training planner
 * Features: drag-drop workouts, TSS tracking, periodization phases, export
 */
export default function TrainingPlanBuilder({ 
  initialPlan,
  activities,
  onPlanChange,
  maxWeeks = 12,
  phases = ['Base', 'Build', 'Peak', 'Taper', 'Race'],
  onExport,
}) {
  const [currentWeek, setCurrentWeek] = useState(0)
  const [plan, setPlan] = useState(initialPlan || generateEmptyPlan(maxWeeks))
  const [draggedWorkout, setDraggedWorkout] = useState(null)
  const [draggedFrom, setDraggedFrom] = useState(null)
  const [showTemplates, setShowTemplates] = useState(false)
  const [activePhase, setActivePhase] = useState(0)

  // Workout templates
  const workoutTemplates = useMemo(() => [
    { id: 'easy-run', name: 'Kolay Koşu', type: 'Run', duration: 45, tss: 40, intensity: 'recovery', color: 'var(--color-success)', icon: '🏃' },
    { id: 'tempo-run', name: 'Tempo Koşu', type: 'Run', duration: 60, tss: 75, intensity: 'threshold', color: 'var(--color-warning)', icon: '🏃' },
    { id: 'interval-run', name: 'İnterval Koşu', type: 'Run', duration: 50, tss: 85, intensity: 'vo2max', color: 'var(--color-danger)', icon: '⚡' },
    { id: 'long-run', name: 'Uzun Koşu', type: 'Run', duration: 90, tss: 110, intensity: 'endurance', color: 'var(--color-primary)', icon: '🏃' },
    { id: 'recovery-run', name: 'Recovery Koşu', type: 'Run', duration: 35, tss: 25, intensity: 'recovery', color: 'var(--color-success-light)', icon: '🏃' },
    { id: 'ride', name: 'Bisiklet Turu', type: 'Ride', duration: 120, tss: 90, intensity: 'endurance', color: 'var(--color-accent)', icon: '🚴' },
    { id: 'swim', name: 'Yüzme', type: 'Swim', duration: 45, tss: 50, intensity: 'recovery', color: 'var(--color-info)', icon: '🏊' },
    { id: 'strength', name: 'Güç Antrenmanı', type: 'Strength', duration: 45, tss: 35, intensity: 'strength', color: 'var(--color-accent)', icon: '💪' },
    { id: 'yoga', name: 'Yoga/Mobility', type: 'Yoga', duration: 30, tss: 15, intensity: 'recovery', color: 'var(--color-purple)', icon: '🧘' },
    { id: 'rest', name: 'Dinlenme Günü', type: 'Rest', duration: 0, tss: 0, intensity: 'rest', color: 'var(--color-neutral-400)', icon: '🛌' },
  ], [])

  // Phase definitions
  const phaseDefinitions = useMemo(() => [
    { id: 'base', name: 'Base', weeks: 4, color: 'var(--color-success)', focus: 'Aerobik baz geliştirme' },
    { id: 'build', name: 'Build', weeks: 4, color: 'var(--color-warning)', focus: 'Threshold ve VO2max geliştirme' },
    { id: 'peak', name: 'Peak', weeks: 2, color: 'var(--color-primary)', focus: 'Yarış spesifik hazırlık' },
    { id: 'taper', name: 'Taper', weeks: 1, color: 'var(--color-primary-light)', focus: 'Yük azaltma, toparlanma' },
    { id: 'race', name: 'Race', weeks: 1, color: 'var(--color-danger)', focus: 'Yarış günü performansı' },
  ], [])

  // Calculate week stats
  const weekStats = useMemo(() => {
    return plan.map((week, w) => {
      const workouts = week.workouts || []
      const totalTSS = workouts.reduce((sum, w) => sum + (w.tss || 0), 0)
      const totalDuration = workouts.reduce((sum, w) => sum + (w.duration || 0), 0)
      const count = workouts.length
      const phase = phaseDefinitions.find(p => w < (phaseDefinitions.indexOf(p) + 1) * (maxWeeks / phaseDefinitions.length))
      return { week: w + 1, totalTSS, totalDuration, count, phase: phase?.id || 'base' }
    })
  }, [plan, maxWeeks, phaseDefinitions])

  // Current week stats
  const currentWeekStats = weekStats[currentWeek] || { totalTSS: 0, totalDuration: 0, count: 0 }

  // Drag and drop handlers
  const handleDragStart = useCallback((e, workout, source) => {
    setDraggedWorkout(workout)
    setDraggedFrom(source) // 'template' or 'week-day'
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', JSON.stringify(workout))
  }, [])

  const handleDragOver = useCallback((e) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }, [])

  const handleDrop = useCallback((e, weekIndex, dayIndex) => {
    e.preventDefault()
    if (!draggedWorkout) return

    const newPlan = [...plan]
    const week = newPlan[weekIndex]
    
    if (!week.workouts) week.workouts = []
    if (!week.workouts[dayIndex]) week.workouts[dayIndex] = []

    // If dragging from another day, remove from there
    if (draggedFrom && draggedFrom.type === 'week-day') {
      const { weekIndex: fromWeek, dayIndex: fromDay } = draggedFrom
      const fromWeekData = newPlan[fromWeek]
      if (fromWeekData?.workouts?.[fromDay]) {
        fromWeekData.workouts[fromDay] = fromWeekData.workouts[fromDay].filter(
          (_, i) => i !== draggedFrom.workoutIndex
        )
      }
    }

    // Add to target day
    week.workouts[dayIndex].push({
      ...draggedWorkout,
      id: `${weekIndex}-${dayIndex}-${Date.now()}`,
      planned: true
    })

    setPlan(newPlan)
    setDraggedWorkout(null)
    setDraggedFrom(null)
    onPlanChange?.(newPlan)
  }, [plan, draggedWorkout, draggedFrom, onPlanChange])

  const handleRemoveWorkout = useCallback((weekIndex, dayIndex, workoutIndex) => {
    const newPlan = [...plan]
    newPlan[weekIndex].workouts[dayIndex].splice(workoutIndex, 1)
    setPlan(newPlan)
    onPlanChange?.(newPlan)
  }, [plan, onPlanChange])

  const handleClearDay = useCallback((weekIndex, dayIndex) => {
    const newPlan = [...plan]
    newPlan[weekIndex].workouts[dayIndex] = []
    setPlan(newPlan)
    onPlanChange?.(newPlan)
  }, [plan, onPlanChange])

  const handlePhaseChange = useCallback((phaseIndex) => {
    setActivePhase(phaseIndex)
    const phase = phaseDefinitions[phaseIndex]
    const startWeek = phaseDefinitions.slice(0, phaseIndex).reduce((sum, p) => sum + p.weeks, 0)
    setCurrentWeek(startWeek)
  }, [phaseDefinitions])

  // Export plan as JSON
  const handleExport = useCallback(() => {
    const exportData = {
      planName: 'Antrenman Planı',
      createdAt: new Date().toISOString(),
      totalWeeks: maxWeeks,
      phases: phaseDefinitions,
      plan: plan.map((week, i) => ({
        week: i + 1,
        workouts: (week.workouts || []).map((day, d) => 
          day.map(w => ({
            day: ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'][d],
            ...w
          }))
        )
      })
    }
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `antrenman-plani-${new Date().toISOString().split('T')[0]}.json`
    a.click()
    URL.revokeObjectURL(url)
    onExport?.(exportData)
  }, [maxWeeks, phaseDefinitions, plan])

  // Generate empty plan
  function generateEmptyPlan(weeks) {
    return Array.from({ length: weeks }, (_, w) => ({
      weekNumber: w + 1,
      workouts: Array.from({ length: 7 }, () => [])
    })
  }

  const dayNames = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']

  return (
    <div className="training-plan-builder">
      {/* Header */}
      <header className="plan-header">
        <div className="plan-title-section">
          <h2 className="plan-title">Antrenman Planı Oluşturucu</h2>
          <p className="plan-subtitle">{maxWeeks} haftalık periodizasyon planı</p>
        </div>
        <div className="plan-actions">
          <button className="btn btn-ghost btn-sm" onClick={handleExport}>
            📥 Dışa Aktar (JSON)
          </button>
          <button className="btn btn-secondary btn-sm" onClick={() => setShowTemplates(!showTemplates)}>
            {showTemplates ? 'Şablonları Gizle' : 'Şablonları Göster'}
          </button>
        </div>
      </header>

      {/* Phase Navigation */}
      <nav className="phase-nav" aria-label="Periodizasyon fazları">
        {phaseDefinitions.map((phase, i) => {
          const startWeek = phaseDefinitions.slice(0, i).reduce((sum, p) => sum + p.weeks, 0) + 1
          const endWeek = startWeek + phase.weeks - 1
          const isActive = activePhase === i
          return (
            <button
              key={phase.id}
              className={`phase-tab ${isActive ? 'active' : ''}`}
              onClick={() => handlePhaseChange(i)}
              style={{ borderColor: phase.color }}
            >
              <span className="phase-name">{phase.name}</span>
              <span className="phase-weeks">Hafta {startWeek}-{endWeek}</span>
              <span className="phase-dots" style={{ background: phase.color }} />
            </button>
          )
        })}
      </nav>

      {/* Week Stats Summary */}
      <AutoResponsiveGrid>
        <MetricWidget
          span={1}
          label="Bu Hafta TSS"
          value={currentWeekStats.totalTSS}
          unit=""
          status={currentWeekStats.totalTSS > 300 ? 'good' : currentWeekStats.totalTSS > 150 ? 'warning' : 'critical'}
        />
        <MetricWidget
          span={1}
          label="Bu Hafta Süre"
          value={Math.round(currentWeekStats.totalDuration / 60)}
          unit="sa"
          status={currentWeekStats.totalDuration > 7 * 3600 ? 'good' : currentWeekStats.totalDuration > 3 * 3600 ? 'warning' : 'critical'}
        />
        <MetricWidget
          span={1}
          label="Antrenman Sayısı"
          value={currentWeekStats.count}
          unit="adet"
          status={currentWeekStats.count >= 4 ? 'good' : currentWeekStats.count >= 2 ? 'warning' : 'critical'}
        />
        <MetricWidget
          span={1}
          label="Toplam Plan TSS"
          value={weekStats.reduce((s, w) => s + w.totalTSS, 0)}
          unit=""
          status="neutral"
        />
      </AutoResponsiveGrid>

      {/* Workout Templates Palette */}
      {showTemplates && (
        <section className="templates-section">
          <header className="templates-header">
            <h3 className="templates-title">Antrenman Şablonları</h3>
            <p className="templates-subtitle">Haftaya sürükle-bırak yapın</p>
          </header>
          <div className="templates-grid">
            {workoutTemplates.map(template => (
              <div
                key={template.id}
                className="template-card"
                draggable
                onDragStart={(e) => handleDragStart(e, template, 'template')}
                style={{ borderLeftColor: template.color }}
              >
                <div className="template-icon" style={{ background: template.color }}>{template.icon}</div>
                <div className="template-info">
                  <h4 className="template-name">{template.name}</h4>
                  <div className="template-meta">
                    <span className="meta-badge" style={{ background: template.color }}>
                      {template.intensity}
                    </span>
                    <span>{template.duration}dk · {template.tss} TSS</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Weekly Plan Grid */}
      <section className="plan-grid-section">
        <header className="grid-header">
          <h3 className="grid-title">Haftalık Plan: {currentWeek + 1}. Hafta</h3>
          <div className="week-nav">
            <button 
              className="btn btn-ghost btn-sm" 
              onClick={() => setCurrentWeek(Math.max(0, currentWeek - 1))}
              disabled={currentWeek === 0}
              aria-label="Önceki hafta"
            >
              ←
            </button>
            <span className="week-indicator">Hafta {currentWeek + 1} / {maxWeeks}</span>
            <button 
              className="btn btn-ghost btn-sm" 
              onClick={() => setCurrentWeek(Math.min(maxWeeks - 1, currentWeek + 1))}
              disabled={currentWeek === maxWeeks - 1}
              aria-label="Sonraki hafta"
            >
              →
            </button>
          </div>
        </header>

        <div className="week-grid" role="grid" aria-label="Haftalık antrenman planı">
          {/* Day headers */}
          <div className="day-headers" role="row">
            {dayNames.map((day, i) => (
              <div key={i} className="day-header" role="columnheader">{day}</div>
            ))}
          </div>

          {/* Week days */}
          <div className="week-days" role="row">
            {plan[currentWeek].workouts.map((dayWorkouts, dayIndex) => (
              <div
                key={dayIndex}
                className={`week-day ${dayIndex >= 5 ? 'weekend' : ''}`}
                role="gridcell"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => handleDrop(e, currentWeek, dayIndex)}
              >
                <div className="day-header-cell">
                  <span className="day-name">{dayNames[dayIndex]}</span>
                  <span className="day-tss">
                    {plan[currentWeek].workouts[dayIndex].reduce((sum, w) => sum + (w.tss || 0), 0)} TSS
                  </span>
                </div>
                
                <div 
                  className="day-workouts"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => handleDrop(e, currentWeek, dayIndex)}
                >
                  {plan[currentWeek].workouts[dayIndex].map((workout, wIndex) => (
                    <div
                      key={workout.id || wIndex}
                      className="workout-card"
                      draggable
                      onDragStart={(e) => handleDragStart(e, { ...workout, workoutIndex: wIndex }, { type: 'week-day', weekIndex: currentWeek, dayIndex, workoutIndex: wIndex })}
                      style={{ borderLeftColor: workout.color || 'var(--color-primary)' }}
                    >
                      <div className="workout-icon" style={{ background: workout.color || 'var(--color-primary)' }}>
                        {workout.icon || '🏃'}
                      </div>
                      <div className="workout-info">
                        <span className="workout-name">{workout.name}</span>
                        <span className="workout-meta">
                          {workout.duration}dk · {workout.tss} TSS
                        </span>
                      </div>
                      <button
                        className="workout-remove"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleRemoveWorkout(currentWeek, dayIndex, wIndex)
                        }}
                        aria-label="Antrenmanı sil"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
                
                {!plan[currentWeek].workouts[dayIndex].length && (
                  <div 
                    className="day-empty-drop"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => handleDrop(e, currentWeek, dayIndex)}
                  >
                    <span className="drop-hint">+</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Weekly Summary */}
        <div className="week-summary">
          <h4>Hafta {currentWeek + 1} Özeti</h4>
          <AutoResponsiveGrid>
            <MetricWidget
              span={1}
              label="Haftalık TSS"
              value={currentWeekStats.totalTSS}
              unit=""
              status={currentWeekStats.totalTSS > 300 ? 'good' : currentWeekStats.totalTSS > 150 ? 'warning' : 'critical'}
            />
            <MetricWidget
              span={1}
              label="Toplam Süre"
              value={Math.round(currentWeekStats.totalDuration / 60)}
              unit="sa"
            />
            <MetricWidget
              span={1}
              label="Antrenman Sayısı"
              value={currentWeekStats.count}
              unit="adet"
            />
            <MetricWidget
              span={1}
              label="Günlük Ort. TSS"
              value={currentWeekStats.count > 0 ? Math.round(currentWeekStats.totalTSS / currentWeekStats.count) : 0}
              unit=""
            />
          </AutoResponsiveGrid>
        </div>
      </div>
    </div>
  )
}

export default TrainingPlanBuilder