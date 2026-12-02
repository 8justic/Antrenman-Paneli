import React, { useMemo } from 'react'
import { formatMetricValue } from '../../utils/trainingAnalysis'
import './MetricWidget.css'

/**
 * MetricWidget - Tek bir metrik kartı sparkline ile
 * 
 * Props:
 * - label: Metrik adı
 * - value: Sayısal değer
 * - unit: Birim (CTL, ms, bpm, etc.)
 * - trend: { direction: 'up'|'down'|'stable', percent: number, period: string }
 * - sparklineData: number[] son N gün
 * - status: 'good' | 'warning' | 'critical' | 'neutral'
 * - onClick: Click handler (kart link gibi davranırsa)
 * - className: Ek CSS sınıfları
 * - ariaLabel: Erişilebilirlik etiketi
 * - compact: Küçük boyut
 */
function MetricWidget({
  label,
  value,
  unit = '',
  trend,
  sparklineData,
  status = 'neutral',
  onClick,
  className = '',
  ariaLabel,
  compact = false,
  showSparkline = true,
}) {
  const trendIcon = useMemo(() => {
    if (trend?.direction === 'up') return '↗'
    if (trend?.direction === 'down') return '↘'
    return '→'
  }, [trend?.direction])

  const trendColor = useMemo(() => {
    if (trend?.direction === 'up') return 'var(--color-success)'
    if (trend?.direction === 'down') return 'var(--color-danger)'
    return 'var(--color-text-tertiary)'
  }, [trend?.direction])

  const displayValue = formatMetricValue(value)

  const computedAriaLabel = ariaLabel || `${label}: ${displayValue} ${unit}${trend ? `, trend ${trend.direction} ${Math.abs(trend.percent)}% ${trend.period}` : ''}`

  const Component = onClick ? 'button' : 'article'

  return (
    <Component
      className={`metric-widget ${status} ${compact ? 'compact' : ''} ${onClick ? 'clickable' : ''} ${className}`}
      onClick={onClick}
      role={onClick ? 'button' : 'article'}
      tabIndex={onClick ? 0 : undefined}
      aria-label={computedAriaLabel}
      aria-pressed={onClick ? undefined : false}
    >
      <header className="metric-header">
        <span className="metric-label">{label}</span>
        {trend && (
          <span className="metric-trend" style={{ color: trendColor }} aria-label={`Trend: ${trend.direction} ${Math.abs(trend.percent)}% ${trend.period}`}>
            <span className="trend-icon" aria-hidden="true">{trendIcon}</span>
            <span className="trend-value">{trend.percent > 0 ? '+' : ''}{trend.percent}%</span>
            <span className="trend-period">{trend.period}</span>
          </span>
        )}
      </header>

      <div className="metric-value-row">
        <span className="metric-value" style={{ color: 'var(--color-text-primary)' }}>
          {displayValue}
        </span>
        {unit && <span className="metric-unit">{unit}</span>}
      </div>

      {showSparkline && sparklineData && sparklineData.length > 3 && (
        <div className="metric-sparkline" aria-hidden="true" role="img" aria-label={`${label} son ${sparklineData.length} gün trendi`}>
          <Sparkline data={sparklineData} status={status} compact={compact} />
        </div>
      )}

      {status !== 'neutral' && (
        <div className={`status-indicator status-${status}`} aria-hidden="true" aria-label={status === 'good' ? 'İyi' : status === 'warning' ? 'Dikkat' : 'Kritik'}>
          {status === 'good' && '✓'}
          {status === 'warning' && '⚠'}
          {status === 'critical' && '✕'}
        </div>
      )}
    </Component>
  )
}

/* Simple SVG Sparkline - no external dependency */
function Sparkline({ data, status, compact }) {
  if (!data || data.length < 2) return null

  const width = compact ? 100 : 160
  const height = compact ? 24 : 40
  const padding = 2
  const points = data.slice(-30) // Max 30 points

  const min = Math.min(...points)
  const max = Math.max(...points)
  const range = max - min || 1

  const xStep = (width - padding * 2) / (points.length - 1)
  const pathData = points.map((value, i) => {
    const x = padding + i * xStep
    const y = height - padding - ((value - min) / range) * (height - padding * 2)
    return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`
  }).join(' ')

  // Color based on status
  const strokeColor = status === 'good' ? 'var(--color-success)' :
                      status === 'warning' ? 'var(--color-warning)' :
                      status === 'critical' ? 'var(--color-danger)' :
                      'var(--color-primary)'

  // Mean line
  const mean = points.reduce((a, b) => a + b, 0) / points.length
  const meanY = height - padding - ((mean - min) / range) * (height - padding * 2)

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="metric-sparkline-svg"
      aria-hidden="true"
      focusable="false"
    >
      {/* Mean reference line */}
      <line
        x1={padding}
        y1={meanY}
        x2={width - padding}
        y2={meanY}
        stroke="var(--color-text-tertiary)"
        strokeWidth="1"
        strokeDasharray="2,2"
        opacity="0.5"
      />
      {/* Data line */}
      <path
        d={pathData}
        stroke={strokeColor}
        strokeWidth={compact ? 1.5 : 2}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        opacity="0.9"
      />
      {/* Last point indicator */}
      {points.length > 0 && (
        <circle
          cx={width - padding}
          cy={height - padding - ((points[points.length - 1] - min) / range) * (height - padding * 2)}
          r={compact ? 2 : 3}
          fill={strokeColor}
          opacity="0.8"
        />
      )}
    </svg>
  )
}
