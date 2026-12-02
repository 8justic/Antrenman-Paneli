import React, { useMemo } from 'react'
import './ZoneDistributionDonut.css'

// Zone definitions based on standard 5-zone model
const ZONE_DEFINITIONS = [
  { key: 'z1', label: 'Z1: Recovery', name: 'Toparlanma', color: 'var(--color-primary)', range: '< 60% MaxHR', description: 'Aktif toparlanma, yumuşak koşu' },
  { key: 'z2', label: 'Z2: Aerobic', name: 'Aerobik', color: 'var(--color-success)', range: '60-70% MaxHR', description: 'Temaz dayanıklılık, yağ yakımı' },
  { key: 'z3', label: 'Z3: Tempo', name: 'Tempo', color: 'var(--color-warning)', range: '70-80% MaxHR', description: 'Laktat eşiği, tempo koşu' },
  { key: 'z4', label: 'Z4: Threshold', name: 'Eşik', color: 'var(--color-accent)', range: '80-90% MaxHR', description: 'Laktat toleransı, interval' },
  { key: 'z5', label: 'Z5: VO2max', name: 'VO₂max', color: 'var(--color-danger)', range: '90-100% MaxHR', description: 'Nöromusküler, sprint, VO₂max' },
]

function ZoneDistributionDonut({ 
  activities, 
  title = 'Kalp Hızı Bölge Dağılımı',
  subtitle = 'Son 90 Gün',
  size = 280,
  strokeWidth = 24,
  showLegend = true,
  showPercentages = true,
  onZoneClick,
}) {
  const zoneData = useMemo(() => {
    if (!activities?.length) return ZONE_DEFINITIONS.map(z => ({ ...z, seconds: 0, percentage: 0 }))
    
    // Calculate total seconds per zone from activities
    const totals = { z1: 0, z2: 0, z3: 0, z4: 0, z5: 0 }
    let totalSeconds = 0
    
    activities.forEach(a => {
      // Try to get zone data from activity
      const zones = a.hr_zones || a.heart_rate_zones || a.hrZoneDistribution || null
      if (zones && Array.isArray(zones)) {
        zones.forEach((zoneSec, i) => {
          const key = `z${i + 1}`
          if (totals[key] !== undefined) {
            totals[key] += zoneSec || 0
            totalSeconds += zoneSec || 0
          }
        })
      } else if (a.average_heartrate && a.max_heartrate) {
        // Estimate from average HR if zones not available
        const avgHR = a.average_heartrate
        const maxHR = a.max_heartrate
        const pct = avgHR / maxHR
        const movingTime = a.moving_time || a.elapsed_time || 0
        
        if (pct < 0.6) totals.z1 += movingTime
        else if (pct < 0.7) totals.z2 += movingTime
        else if (pct < 0.8) totals.z3 += movingTime
        else if (pct < 0.9) totals.z4 += movingTime
        else totals.z5 += movingTime
        totalSeconds += movingTime
      }
    })
    
    return ZONE_DEFINITIONS.map(z => ({
      ...z,
      seconds: totals[z.key] || 0,
      percentage: totalSeconds > 0 ? ((totals[z.key] || 0) / totalSeconds) * 100 : 0,
    }))
  }, [activities])

  const totalSeconds = zoneData.reduce((sum, z) => sum + z.seconds, 0)
  const hasData = totalSeconds > 0

  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius

  const formatTime = (seconds) => {
    if (!seconds) return '0dk'
    const h = Math.floor(seconds / 3600)
    const m = Math.floor((seconds % 3600) / 60)
    return h > 0 ? `${h}s ${m}dk` : `${m}dk`
  }

  if (!hasData) {
    return (
      <div className="zone-donut empty" style={{ width: size, height: size }}>
        <div className="empty-state">
          <span className="empty-icon">💓</span>
          <p>Bölge verisi yok</p>
          <small>HR zone verisi olan aktiviteler gerekiyor</small>
        </div>
      </div>
    )
  }

  return (
    <div className="zone-donut" style={{ width: size, height: size + (showLegend ? 120 : 0) }}>
      <header className="donut-header">
        <h3 className="donut-title">{title}</h3>
        <p className="donut-subtitle">{subtitle}</p>
        {totalSeconds > 0 && (
          <p className="donut-total">Toplam: {formatTime(totalSeconds)} ({activities.length} aktivite)</p>
        )}
      </header>

      <div className="donut-chart-wrapper" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="donut-svg"
          role="img"
          aria-label={`${title}: ${zoneData.map(z => `${z.name} %${z.percentage.toFixed(1)}`).join(', ')}`}
        >
          {/* Background circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--color-border-subtle)"
            strokeWidth={strokeWidth}
          />
          
          {/* Zone segments */}
          {zoneData.map((zone, index) => {
            const percentage = zone.percentage / 100
            const dashArray = `${percentage * circumference} ${circumference}`
            const offset = -circumference * zoneData.slice(0, index).reduce((sum, z) => sum + z.percentage / 100, 0)
            
            return (
              <g key={zone.key} onClick={() => onZoneClick?.(zone)} style={{ cursor: onZoneClick ? 'pointer' : 'default' }}>
                <circle
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={zone.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={dashArray}
                  strokeDashoffset={offset}
                  strokeLinecap="round"
                  transform={`rotate(-90 ${size / 2} ${size / 2})`}
                  transition="stroke-dashoffset 0.8s ease-out, stroke-dasharray 0.8s ease-out"
                  filter="drop-shadow(0 2px 4px rgba(0,0,0,0.1))"
                />
                {showPercentages && zone.percentage > 5 && (
                  <text
                    x={size / 2 + (radius - strokeWidth / 2) * Math.cos((2 * Math.PI * (zoneData.slice(0, index).reduce((s, z) => s + z.percentage / 100, 0) + percentage / 2) - Math.PI / 2))}
                    y={size / 2 + (radius - strokeWidth / 2) * Math.sin((2 * Math.PI * (zoneData.slice(0, index).reduce((s, z) => s + z.percentage / 100, 0) + percentage / 2) - Math.PI / 2))}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={11}
                    fontWeight={600}
                    fill="white"
                    stroke="rgba(0,0,0,0.3)"
                    strokeWidth="2"
                    paintOrder="stroke fill"
                  >
                    {zone.percentage.toFixed(0)}%
                  </text>
                )}
              </g>
            )
          })}
          
          {/* Center text */}
          <text
            x={size / 2}
            y={size / 2 - 8}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize={16}
            fontWeight={700}
            fill="var(--color-text-primary)"
          >
            {formatTime(totalSeconds)}
          </text>
          <text
            x={size / 2}
            y={size / 2 + 16}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize={10}
            fill="var(--color-text-tertiary)"
            textTransform="uppercase"
            letterSpacing="0.05em"
          >
            Toplam Süre
          </text>
        </svg>
      </div>

      {showLegend && (
        <div className="donut-legend" role="list" aria-label="Kalp hızı bölgeleri">
          {zoneData.map((zone, index) => (
            <ZoneLegendItem
              key={zone.key}
              zone={zone}
              index={index}
              totalSeconds={totalSeconds}
              onClick={() => onZoneClick?.(zone)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function ZoneLegendItem({ zone, totalSeconds, onClick }) {
  const percentage = totalSeconds > 0 ? (zone.seconds / totalSeconds) * 100 : 0
  const formatTime = (seconds) => {
    if (!seconds) return '0dk'
    const h = Math.floor(seconds / 3600)
    const m = Math.floor((seconds % 3600) / 60)
    return h > 0 ? `${h}s ${m}dk` : `${m}dk`
  }

  return (
    <li 
      className={`legend-item ${percentage < 1 ? 'small' : ''}`}
      onClick={() => onClick?.(zone)}
      style={{ cursor: onClick ? 'pointer' : 'default' }}
      role={onClick ? 'button' : 'listitem'}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && onClick) { e.preventDefault(); onClick(zone) } }}
    >
      <span className="legend-color" style={{ background: zone.color }} aria-hidden="true" />
      <div className="legend-info">
        <div className="legend-name-row">
          <span className="legend-name">{zone.name}</span>
          <span className="legend-percentage">{percentage.toFixed(1)}%</span>
        </div>
        <div className="legend-details">
          <span className="legend-time">{formatTime(zone.seconds)}</span>
          <span className="legend-range">{zone.range}</span>
        </div>
      </div>
      <div className="legend-bar-wrapper" aria-hidden="true">
        <div className="legend-bar" style={{ width: `${Math.max(percentage, 1)}%`, background: zone.color }} />
      </div>
    </li>
  )
}
