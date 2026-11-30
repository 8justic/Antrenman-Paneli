import React from 'react'
import './MetricsCard.css'

/**
 * Token-override contract for the MetricsCard skin.
 * A caller can restyle the card from the outside without touching this file.
 *
 * @param {string} [colorToken='--surface-2']   card surface colour
 * @param {string} [borderToken='--border']     card border colour
 * @param {string} [radius='10px']              card corner radius
 */
export default function MetricsCard({ metric, compact, colorToken, borderToken, radius }) {
  return (
    <div
      className="metric-card"
      data-density={compact ? 'compact' : 'expanded'}
      style={{
        '--metric-card-bg': `var(${colorToken ?? '--surface-2'})`,
        '--metric-card-border': `var(${borderToken ?? '--border'})`,
        '--metric-card-radius': radius ?? 'var(--radius-lg)',
      }}
    >
      <div className="metric-header">
        {metric.icon && <span className="metric-icon" aria-hidden="true">{metric.icon}</span>}
        <span className="metric-label">{metric.label}</span>
      </div>
      <div className="metric-value-row">
        <span className="metric-value" style={{ color: metric.color }}>{metric.value}</span>
        <span className="metric-unit">{metric.unit}</span>
      </div>
      {!compact && metric.status && (
        <div className="metric-status" style={{ color: metric.color }}>
          {metric.status}
        </div>
      )}
    </div>
  )
}
