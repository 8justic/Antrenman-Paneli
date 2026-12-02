import React, { useMemo } from 'react'
import './ReadinessBadge.css'

const STATUS_CONFIG = {
  optimal: {
    label: 'Optimal',
    description: 'Yarışa hazırsınız. Yüksek yoğunluklu antrenman yapabilirsiniz.',
    icon: '🟢',
    color: 'var(--color-success)',
    bg: 'var(--color-success-light)',
    border: 'var(--color-success)',
  },
  good: {
    label: 'İyi',
    description: 'Antrenman için uygun. Normal programınızı sürdürebilirsiniz.',
    icon: '🟢',
    color: 'var(--color-success)',
    bg: 'var(--color-success-light)',
    border: 'var(--color-success)',
  },
  moderate: {
    label: 'Orta',
    description: 'Hafif yorgunluk. Düşük yoğunluklu antrenman önerilir.',
    icon: '🟡',
    color: 'var(--color-warning)',
    bg: 'var(--color-warning-light)',
    border: 'var(--color-warning)',
  },
  poor: {
    label: 'Zayıf',
    description: 'Yorgunluk belirgin. Dinlenme veya çok hafif antrenman yapın.',
    icon: '🟠',
    color: 'var(--color-warning)',
    bg: 'var(--color-warning-light)',
    border: 'var(--color-warning)',
  },
  critical: {
    label: 'Riskli',
    description: 'Aşırı eğirim riski. Tam dinlenme günü önerilir.',
    icon: '🔴',
    color: 'var(--color-danger)',
    bg: 'var(--color-danger-light)',
    border: 'var(--color-danger)',
  },
  unknown: {
    label: 'Veri Yok',
    description: 'Yeterli wellness verisi yok. HRV, uyku ve RHR verisi girin.',
    icon: '⚪',
    color: 'var(--color-text-tertiary)',
    bg: 'var(--color-bg-canvas)',
    border: 'var(--color-border-subtle)',
  },
}

function ReadinessBadge({ 
  readiness, 
  athleteName,
  compact = false,
  showDetails = true,
  onClick,
}) {
  const status = readiness?.status || 'unknown'
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.unknown
  const score = readiness?.score ?? 0
  const factors = readiness?.factors || {}

  const handleClick = (e) => {
    if (onClick) {
      e.stopPropagation()
      onClick(readiness)
    }
  }

  if (compact) {
    return (
      <div 
        className={`readiness-badge compact ${status}`}
        style={{ 
          background: config.bg, 
          borderColor: config.border,
          color: config.color,
        }}
        onClick={handleClick}
        role={onClick ? 'button' : 'status'}
        tabIndex={onClick ? 0 : undefined}
        aria-label={`Hazırlık: ${config.label}, skor ${score}`}
      >
        <span className="badge-icon" aria-hidden="true">{config.icon}</span>
        <span className="badge-label">{config.label}</span>
        <span className="badge-score">{score}</span>
      </div>
    )
  }

  return (
    <article
      className={`readiness-badge-card ${status} ${onClick ? 'clickable' : ''}`}
      onClick={handleClick}
      role={onClick ? 'button' : 'article'}
      tabIndex={onClick ? 0 : undefined}
      aria-label={`Spor hekimi notu: ${config.label}, skor ${score}`}
    >
      <div className="badge-header">
        <div className="badge-status" style={{ background: config.bg, borderColor: config.border, color: config.color }}>
          <span className="badge-icon" aria-hidden="true">{config.icon}</span>
          <div className="badge-text">
            <span className="badge-label">{config.label}</span>
            {athleteName && <span className="badge-athlete">{athleteName}</span>}
          </div>
        </div>
        <div className="badge-score-circle" style={{ borderColor: config.color }}>
          <span className="badge-score-value">{score}</span>
          <span className="badge-score-label">/100</span>
        </div>
      </div>

      {showDetails && (
        <div className="badge-factors">
          <div className="factor-row">
            <FactorBar 
              label="Yük Dengesi" 
              value={factors.loadBalance ?? 0} 
              max={100} 
              color="var(--color-primary)"
              labelKey="load"
            />
            <FactorBar 
              label="HRV" 
              value={factors.hrv ?? 0} 
              max={100} 
              color="var(--color-success)"
              labelKey="hrv"
            />
          </div>
          <div className="factor-row">
            <FactorBar 
              label="Uyku" 
              value={factors.sleep ?? 0} 
              max={100} 
              color="var(--color-warning)"
              labelKey="sleep"
            />
            <FactorBar 
              label="Dinlenik Nabız" 
              value={factors.rhr ?? 0} 
              max={100} 
              color="var(--color-danger)"
              labelKey="rhr"
              inverted
            />
          </div>
        </div>
      )}

      {showDetails && config.description && (
        <div className="badge-description" style={{ borderLeftColor: config.border }}>
          {config.description}
        </div>
      )}

      {onClick && (
        <div className="badge-action-hint" aria-hidden="true">
          Detaylar için tıklayın →
        </div>
      )}
    </article>
  )
}

function FactorBar({ label, value, max = 100, color, labelKey, inverted = false }) {
  const percentage = Math.max(0, Math.min(100, inverted ? (100 - value) : value))
  
  return (
    <div className="factor-bar" data-label={labelKey}>
      <div className="factor-label">
        <span>{label}</span>
        <span className="factor-value">{Math.round(value)}</span>
      </div>
      <div className="factor-track" role="progressbar" aria-valuenow={Math.round(percentage)} aria-valuemin={0} aria-valuemax={100} aria-label={`${label}: %${Math.round(percentage)}`}>
        <div 
          className="factor-fill" 
          style={{ 
            width: `${percentage}%`, 
            background: color,
            '--factor-color': color,
          }}
        />
      </div>
    </div>
  )
}

