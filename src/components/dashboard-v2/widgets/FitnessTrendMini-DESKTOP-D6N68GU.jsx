import React, { useMemo } from 'react'
import { projectFutureLoad } from '../../utils/loadModel'
import './FitnessTrendMini.css'

export default function FitnessTrendMini({ 
  fitnessData, 
  loadModel, 
  loadProjections, 
  compact = false,
  showProjection = true,
  height = 200,
}) {
  const chartData = useMemo(() => {
    if (!fitnessData || !fitnessData.length) return null
    
    // Last 90 days
    const recent = fitnessData.slice(-90).map((d, i) => ({
      date: d.date,
      ctl: d.ctl,
      atl: d.atl,
      tsb: d.tsb,
      index: i,
    })).filter(d => d.ctl != null)

    return recent
  }, [fitnessData])

  const projectionData = useMemo(() => {
    if (!showProjection || !loadProjections?.projections?.length) return null
    
    const lastDate = chartData ? new Date(chartData[chartData.length - 1].date) : new Date()
    return loadProjections.projections.map((p, i) => ({
      date: new Date(lastDate.getTime() + (i + 1) * 86400000).toISOString().split('T')[0],
      ctl: p.ctl,
      atl: p.atl,
      tsb: p.tsb,
      projected: true,
    }))
  }, [loadProjections, chartData, showProjection])

  const currentMetrics = useMemo(() => {
    if (!chartData?.length) return {}
    const last = chartData[chartData.length - 1]
    return {
      ctl: last.ctl,
      atl: last.atl,
      tsb: last.tsb,
      rampRate: loadModel?.rampRate,
    }
  }, [chartData, loadModel])

  if (!chartData?.length) {
    return <div className="fitness-trend-mini empty" style={{ height }}>Veri yok</div>
  }

  // SVG Chart
  const allData = [...chartData, ...(projectionData || [])]
  const width = compact ? 300 : 500
  const chartHeight = compact ? 120 : height - 40
  const padding = { top: 10, right: 10, bottom: 30, left: 50 }
  const innerWidth = width - padding.left - padding.right
  const innerHeight = chartHeight - padding.top - padding.bottom

  const ctlValues = allData.map(d => d.ctl).filter(v => v != null)
  const atlValues = allData.map(d => d.atl).filter(v => v != null)
  const allValues = [...ctlValues, ...atlValues]
  const minVal = Math.min(...allValues) - 5
  const maxVal = Math.max(...allValues) + 10
  const valueRange = maxVal - minVal

  const xScale = (i) => padding.left + (i / (allData.length - 1)) * innerWidth
  const yScale = (val) => padding.top + innerHeight - ((val - minVal) / valueRange) * innerHeight

  const ctlPath = allData.map((d, i) => d.ctl != null ? `${i === 0 ? 'M' : 'L'} ${xScale(i)} ${yScale(d.ctl)}` : '').join(' ')
  const atlPath = allData.map((d, i) => d.atl != null ? `${i === 0 ? 'M' : 'L'} ${xScale(i)} ${yScale(d.atl)}` : '').join(' ')
  const tsbPath = allData.map((d, i) => d.tsb != null ? `${i === 0 ? 'M' : 'L'} ${xScale(i)} ${yScale(d.tsb)}` : '').join(' ')

  // Projection separator
  const projectionStartX = chartData.length > 0 ? xScale(chartData.length - 1) : 0

  return (
    <div className={`fitness-trend-mini ${compact ? 'compact' : ''}`} style={{ height, width }}>
      <div className="trend-header">
        <div className="trend-title">
          <h3 className="trend-heading">Fitness Trendi</h3>
          <span className="trend-subtitle">CTL / ATL / TSB · Son 90 Gün</span>
        </div>
        <div className="trend-current-metrics">
          <MetricPill label="CTL" value={currentMetrics.ctl} color="var(--color-success)" />
          <MetricPill label="ATL" value={currentMetrics.atl} color="var(--color-warning)" />
          <MetricPill label="TSB" value={currentMetrics.tsb} color={currentMetrics.tsb >= 0 ? 'var(--color-success)' : 'var(--color-danger)'} />
          {currentMetrics.rampRate != null && (
            <MetricPill label="Ramp" value={currentMetrics.rampRate > 0 ? `+${currentMetrics.rampRate.toFixed(1)}` : currentMetrics.rampRate.toFixed(1)} color="var(--color-primary)" unit="/wk" />
          )}
        </div>
      </div>

      <div className="trend-chart-wrapper" style={{ width, height: chartHeight }}>
        <svg 
          width={width} 
          height={chartHeight} 
          viewBox={`0 0 ${width} ${chartHeight}`}
          className="trend-svg"
          role="img"
          aria-label="Fitness trendi grafiği: CTL yeşil, ALT turuncu, TSB mavi"
        >
          {/* Grid lines */}
          <defs>
            <linearGradient id="ctlGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-success)" stopOpacity="0.3" />
              <stop offset="100%" stopColor="var(--color-success)" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="atlGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-warning)" stopOpacity="0.3" />
              <stop offset="100%" stopColor="var(--color-warning)" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="tsbGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.3" />
              <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Y-axis grid */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => (
            <line
              key={`grid-${i}`}
              x1={padding.left}
              y1={padding.top + innerHeight * ratio}
              x2={width - padding.right}
              y2={padding.top + innerHeight * ratio}
              stroke="var(--color-border-subtle)"
              strokeWidth="1"
              strokeDasharray={i === 2 ? "4,2" : "2,4"}
            />
          ))}

          {/* Projection area separator */}
          {projectionData?.length && (
            <line
              x1={projectionStartX}
              y1={padding.top}
              x2={projectionStartX}
              y2={padding.top + innerHeight}
              stroke="var(--color-text-tertiary)"
              strokeWidth="1"
              strokeDasharray="4,4"
              opacity="0.5"
            />
          )}

          {/* Projection label */}
          {projectionData?.length && (
            <text
              x={projectionStartX + 4}
              y={padding.top + 12}
              fontSize={10}
              fill="var(--color-text-tertiary)"
              fontWeight="500"
            >
              Projeksiyon
            </text>
          )}

          {/* Area fills */}
          {ctlPath && (
            <path
              d={`${ctlPath} L${xScale(allData.length - 1)} ${padding.top + innerHeight} L${padding.left} ${padding.top + innerHeight} Z`}
              fill="url(#ctlGradient)"
              opacity="0.3"
            />
          )}
          {atlPath && (
            <path
              d={`${atlPath} L${xScale(allData.length - 1)} ${padding.top + innerHeight} L${padding.left} ${padding.top + innerHeight} Z`}
              fill="url(#atlGradient)"
              opacity="0.3"
            />
          )}

          {/* Lines */}
          {atlPath && (
            <path
              d={atlPath}
              stroke="var(--color-warning)"
              strokeWidth={2}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={projectionData ? '' : 'actual-line'}
            />
          )}
          {ctlPath && (
            <path
              d={ctlPath}
              stroke="var(--color-success)"
              strokeWidth={2}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {tsbPath && (
            <path
              d={tsbPath}
              stroke="var(--color-primary)"
              strokeWidth={1.5}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="4,3"
              opacity="0.8"
            />
          )}

          {/* Projection lines (dashed) */}
          {projectionData?.length && projectionData.length > 1 && (
            <>
              <path
                d={projectionData.map((d, i) => `${i === 0 ? 'M' : 'L'} ${xScale(chartData.length - 1 + i)} ${yScale(d.ctl)}`).join(' ')}
                stroke="var(--color-success)"
                strokeWidth={2}
                strokeDasharray="6,4"
                fill="none"
                strokeLinecap="round"
                opacity="0.6"
              />
              <path
                d={projectionData.map((d, i) => `${i === 0 ? 'M' : 'L'} ${xScale(chartData.length - 1 + i)} ${yScale(d.atl)}`).join(' ')}
                stroke="var(--color-warning)"
                strokeWidth={2}
                strokeDasharray="6,4"
                fill="none"
                strokeLinecap="round"
                opacity="0.6"
              />
              <path
                d={projectionData.map((d, i) => `${i === 0 ? 'M' : 'L'} ${xScale(chartData.length - 1 + i)} ${yScale(d.tsb)}`).join(' ')}
                stroke="var(--color-primary)"
                strokeWidth={1.5}
                strokeDasharray="6,4"
                fill="none"
                opacity="0.5"
              />
            </>
          )}

          {/* Current point indicators */}
          {chartData.length > 0 && (
            <>
              <circle
                cx={xScale(chartData.length - 1)}
                cy={yScale(chartData[chartData.length - 1].ctl)}
                r={4}
                fill="var(--color-success)"
                stroke="var(--color-bg-surface)"
                strokeWidth={2}
              />
              <circle
                cx={xScale(chartData.length - 1)}
                cy={yScale(chartData[chartData.length - 1].atl)}
                r={4}
                fill="var(--color-warning)"
                stroke="var(--color-bg-surface)"
                strokeWidth={2}
              />
            </>
          )}

          {/* Y-axis labels */}
          <text
            x={padding.left - 35}
            y={padding.top + 12}
            fontSize={10}
            fill="var(--color-text-tertiary)"
            textAnchor="end"
            dominantBaseline="middle"
          >
            {Math.round(maxVal)}
          </text>
          <text
            x={padding.left - 35}
            y={padding.top + innerHeight / 2 + 4}
            fontSize={10}
            fill="var(--color-text-tertiary)"
            textAnchor="end"
            dominantBaseline="middle"
          >
            {Math.round((maxVal + minVal) / 2)}
          </text>
          <text
            x={padding.left - 35}
            y={padding.top + innerHeight + 4}
            fontSize={10}
            fill="var(--color-text-tertiary)"
            textAnchor="end"
            dominantBaseline="middle"
          >
            {Math.round(minVal)}
          </text>

          {/* Legend */}
          <g className="trend-legend" transform={`translate(${width - 140}, ${padding.top})`}>
            <LegendItem color="var(--color-success)" label="CTL" />
            <LegendItem color="var(--color-warning)" label="ATL" y={20} />
            <LegendItem color="var(--color-primary)" label="TSB" y={40} dash="4,3" />
            {projectionData?.length && (
              <LegendItem color="var(--color-text-tertiary)" label="Projeksiyon" y={60} dash="4,4" opacity="0.6" />
            )}
          </g>
        </svg>
      </div>

      <style jsx>{`
        .trend-svg {
          display: block;
        }
      `}</style>
    </div>
  )
}

function MetricPill({ label, value, color, unit = '' }) {
  return (
    <span className="metric-pill" style={{ borderColor: color }}>
      <span className="pill-label">{label}</span>
      <span className="pill-value" style={{ color }}>
        {value != null ? (typeof value === 'number' ? value.toFixed(value % 1 === 0 ? 0 : 1) : value) : '—'}
        {unit && <span className="pill-unit">{unit}</span>}
      </span>
    </span>
  )
}

function LegendItem({ color, label, y = 0, dash, opacity = 1 }) {
  return (
    <g transform={`translate(0, ${y})`} opacity={opacity}>
      <line x1={0} y1={8} x2={20} y2={8} stroke={color} strokeWidth={2} strokeDasharray={dash} />
      <circle cx={10} cy={8} r={3} fill={color} />
      <text x={26} y={11} fontSize={10} fill="var(--color-text-secondary)">{label}</text>
    </g>
  )
}

const padding = { top: 10, right: 10, bottom: 30, left: 50 }