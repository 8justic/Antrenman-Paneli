import React, { useMemo } from 'react'
import './PowerCadenceScatter.css'

/**
 * Power-Cadence Scatter Plot - W' balance and critical power visualization
 * Shows power vs cadence relationship with critical power curve
 */
export default function PowerCadenceScatter({ 
  activities, 
  criticalPower,
  wPrime,
  size = 400,
  showCPLine = true,
  showWPrime = true,
  compact = false,
}) {
  const scatterData = useMemo(() => {
    if (!activities?.length) return []
    
    return activities
      .filter(a => a.type === 'Ride' || a.type === 'Cycling' || a.type === 'VirtualRide')
      .map(a => {
        const power = a.average_watts || a.weighted_average_watts || a.normalized_power
        const cadence = a.average_cadence
        const duration = a.moving_time || a.elapsed_time
        const distance = a.distance
        
        if (!power || !cadence || cadence < 30 || cadence > 130) return null
        
        // Calculate W' balance approximation
        let wPrimeBal = wPrime || 20000
        if (criticalPower && power > criticalPower) {
          const excessPower = power - criticalPower
          wPrimeBal = Math.max(0, (wPrime || 20000) - excessPower * duration)
        }
        
        return {
          id: a.id,
          date: a.start_date_local || a.start_date,
          power,
          cadence,
          duration,
          distance,
          wPrimeBalance: wPrimeBal,
          name: a.name || 'Ride',
          type: a.type,
        }
      })
      .filter(Boolean)
  }, [activities, criticalPower, wPrime])

  const maxPower = useMemo(() => 
    scatterData.length ? Math.max(...scatterData.map(d => d.power)) * 1.1 : 500, [scatterData])
  const maxCadence = useMemo(() => 
    scatterData.length ? Math.max(...scatterData.map(d => d.cadence)) * 1.1 : 120, [scatterData])
  const minCadence = useMemo(() => 
    scatterData.length ? Math.min(...scatterData.map(d => d.cadence)) * 0.9 : 40, [scatterData])

  const width = compact ? 300 : size
  const height = compact ? 250 : size - 40
  const padding = { top: 20, right: 20, bottom: 40, left: 50 }
  const innerWidth = width - padding.left - padding.right
  const innerHeight = height - padding.top - padding.bottom

  const xScale = (cadence) => padding.left + ((cadence - minCadence) / (maxCadence - minCadence)) * innerWidth
  const yScale = (power) => padding.top + innerHeight - ((power / maxPower) * innerHeight)

  if (!scatterData.length) {
    return (
      <div className="power-cadence-scatter empty" style={{ width, height }}>
        <div className="empty-state">
          <span className="empty-icon">🚴</span>
          <p>Bisiklet verisi yok</p>
          <small>Kadans ve güç verisi olan bisiklet aktiviteleri gerekli</small>
        </div>
      </div>
    )
  }

  // Calculate Critical Power curve points
  const cpPoints = useMemo(() => {
    if (!criticalPower || !wPrime) return []
    const points = []
    for (let cad = minCadence; cad <= maxCadence; cad += 5) {
      // W' = (Power - CP) * time => Power = CP + W'/time
      // For a given duration, max power = CP + W'/duration
      // Here we show the hyperbolic relationship for a fixed duration (e.g. 5 min)
      const duration = 300 // 5 minutes
      const maxPower = criticalPower + (wPrime / duration)
      if (maxPower <= maxPower) {
        points.push({ cadence: cad, power: Math.min(maxPower, maxPower) })
      }
    }
    return points
  }, [criticalPower, wPrime, minCadence, maxCadence, maxPower])

  const cpCurve = criticalPower && wPrime ? (
    <path
      d={cpPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xScale(p.cadence)} ${yScale(p.power)}`).join(' ')}
      stroke="var(--color-primary)"
      strokeWidth={2}
      strokeDasharray="8,4"
      fill="none"
      strokeLinecap="round"
      opacity="0.7"
    />
  ) : null

  const cpLine = showCPLine && criticalPower ? (
    <line
      x1={padding.left}
      y1={yScale(criticalPower)}
      x2={width - padding.right}
      y2={yScale(criticalPower)}
      stroke="var(--color-danger)"
      strokeWidth={2}
      strokeDasharray="6,4"
      opacity="0.6"
    />
  ) : null

  const cpLabel = showCPLine && criticalPower ? (
    <text
      x={width - padding.right - 5}
      y={yScale(criticalPower) - 8}
      fontSize={10}
      fill="var(--color-danger)"
      fontWeight={600}
      textAnchor="end"
    >
      CP: {Math.round(criticalPower)}W
    </text>
  ) : null

  return (
    <div className={`power-cadence-scatter ${compact ? 'compact' : ''}`} style={{ width, height }}>
      <header className="scatter-header">
        <div className="scatter-title">
          <h3 className="scatter-heading">Güç-Kadans İlişkisi</h3>
          <span className="scatter-subtitle">Bisiklet aktiviteleri · {scatterData.length} veri noktası</span>
        </div>
        <div className="scatter-meta">
          {criticalPower && (
            <span className="meta-pill critical-power" style={{ borderColor: 'var(--color-danger)' }}>
              <span>CP</span> {Math.round(criticalPower)}W
            </span>
          )}
          {wPrime && (
            <span className="meta-pill w-prime" style={{ borderColor: 'var(--color-primary)' }}>
              <span>W'</span> {Math.round(wPrime / 1000)}kJ
            </span>
          )}
        </div>
      </header>

      <div className="scatter-chart-wrapper" style={{ width, height }}>
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="scatter-svg"
          role="img"
          aria-label={`Güç-Kadans dağılımı: ${scatterData.length} aktivite, CP: ${criticalPower || 'N/A'}W`}
        >
          {/* Grid lines */}
          <defs>
            <linearGradient id="powerGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.3" />
              <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="cadenceGradient" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="var(--color-success)" stopOpacity="0.3" />
              <stop offset="100%" stopColor="var(--color-success)" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Background quadrants */}
          {criticalPower && (
            <>
              <rect
                x={padding.left}
                y={padding.top}
                width={innerWidth}
                height={yScale(criticalPower) - padding.top}
                fill="var(--color-danger-light)"
                opacity="0.1"
              />
              <rect
                x={padding.left}
                y={yScale(criticalPower)}
                width={innerWidth}
                height={padding.top + innerHeight - yScale(criticalPower)}
                fill="var(--color-success-light)"
                opacity="0.1"
              />
            </>
          )}

          {/* Y-axis grid */}
          [0, 0.25, 0.5, 0.75, 1].map((ratio, i) => (
            <line
              key={`grid-y-${i}`}
              x1={padding.left}
              y1={padding.top + innerHeight * ratio}
              x2={width - padding.right}
              y2={padding.top + innerHeight * ratio}
              stroke="var(--color-border-subtle)"
              strokeWidth="1"
              strokeDasharray={ratio === 0.5 ? "4,2" : "2,4"}
            />
          ))}

          {/* X-axis grid */}
          [0, 0.25, 0.5, 0.75, 1].map((ratio, i) => (
            <line
              key={`grid-x-${i}`}
              x1={padding.left + innerWidth * ratio}
              y1={padding.top}
              x2={padding.left + innerWidth * ratio}
              y2={padding.top + innerHeight}
              stroke="var(--color-border-subtle)"
              strokeWidth="1"
              strokeDasharray={ratio === 0.5 ? "4,2" : "2,4"}
            />
          ))}

          {/* CP Curve */}
          {cpCurve}

          {/* CP Line */}
          {cpLine}
          {cpLabel}

          {/* Scatter points */}
          <g className="scatter-points">
            {scatterData.map((point, index) => (
              <g key={point.id || index} className="scatter-point" style={{ cursor: 'pointer' }}>
                <circle
                  cx={xScale(point.cadence)}
                  cy={yScale(point.power)}
                  r={Math.max(4, Math.min(8, point.duration / 300))}
                  fill={`url(#zoneGradient${Math.floor(point.power / 100) % 5})`}
                  stroke="var(--color-bg-surface)"
                  strokeWidth={1.5}
                  opacity={0.8}
                  transition="r 0.2s, opacity 0.2s"
                  onMouseOver={(e) => {
                    e.target.style.r = 10
                    e.target.style.opacity = 1
                    e.target.style.strokeWidth = 2
                  }}
                  onMouseOut={(e) => {
                    e.target.style.r = Math.max(4, Math.min(8, point.duration / 300))
                    e.target.style.opacity = 0.8
                    e.target.style.strokeWidth = 1.5
                  }}
                />
                {/* Tooltip would be shown on hover - simplified here */}
              </g>
            ))}
          </g>

          {/* Y-axis labels */}
          <text
            x={padding.left - 35}
            y={padding.top + 12}
            fontSize={10}
            fill="var(--color-text-tertiary)"
            textAnchor="end"
            dominantBaseline="middle"
          >
            {Math.round(maxPower)}W
          </text>
          <text
            x={padding.left - 35}
            y={padding.top + innerHeight / 2 + 4}
            fontSize={10}
            fill="var(--color-text-tertiary)"
            textAnchor="end"
            dominantBaseline="middle"
          >
            {Math.round((maxPower) / 2)}W
          </text>
          <text
            x={padding.left - 35}
            y={padding.top + innerHeight + 4}
            fontSize={10}
            fill="var(--color-text-tertiary)"
            textAnchor="end"
            dominantBaseline="middle"
          >
            0W
          </text>

          {/* X-axis labels */}
          <text
            x={padding.left + innerWidth / 2}
            y={height - 8}
            fontSize={10}
            fill="var(--color-text-tertiary)"
            textAnchor="middle"
            dominantBaseline="middle"
          >
            Kadans (rpm)
          </text>
          <text
            x={padding.left}
            y={height - 8}
            fontSize={10}
            fill="var(--color-text-tertiary)"
            textAnchor="start"
            dominantBaseline="middle"
          >
            {Math.round(minCadence)}
          </text>
          <text
            x={width - padding.right}
            y={height - 8}
            fontSize={10}
            fill="var(--color-text-tertiary)"
            textAnchor="end"
            dominantBaseline="middle"
          >
            {Math.round(maxCadence)}
          </text>

          {/* Legend */}
          <g className="scatter-legend" transform={`translate(${width - 140}, ${padding.top + 10})`}>
            <rect x={0} y={0} width={12} height={12} rx={2} fill="var(--color-danger-light)" opacity="0.3" stroke="var(--color-danger)" strokeWidth="1"/>
            <text x={16} y={10} fontSize={10} fill="var(--color-text-secondary)">CP Üstü</text>
            
            <rect x={0} y={20} width={12} height={12} rx={2} fill="var(--color-success-light)" opacity="0.3" stroke="var(--color-success)" strokeWidth="1"/>
            <text x={16} y={30} fontSize={10} fill="var(--color-text-secondary)">CP Altı</text>
          </g>
        </svg>
      </div>

      <div className="scatter-insights">
        <div className="insight-item">
          <span className="insight-label">Ortalama Güç</span>
          <span className="insight-value" style={{ color: 'var(--color-primary)' }}>
            {Math.round(scatterData.reduce((s, d) => s + d.power, 0) / scatterData.length)}W
          </span>
        </div>
        <div className="insight-item">
          <span className="insight-label">Ortalama Kadans</span>
          <span className="insight-value" style={{ color: 'var(--color-success)' }}>
            {Math.round(scatterData.reduce((s, d) => s + d.cadence, 0) / scatterData.length)} rpm
          </span>
        </div>
        <div className="insight-item">
          <span className="insight-label">CP Üstü Zaman</span>
          <span className="insight-value" style={{ color: 'var(--color-danger)' }}>
            {scatterData.filter(d => d.power > (criticalPower || Infinity)).length} aktivite
          </span>
        </div>
        <div className="insight-item">
          <span className="insight-label">En Yüksek Güç</span>
          <span className="insight-value" style={{ color: 'var(--color-warning)' }}>
            {Math.round(Math.max(...scatterData.map(d => d.power)))}W
          </span>
        </div>
      </div>
    </div>
  )
}

export default PowerCadenceScatter