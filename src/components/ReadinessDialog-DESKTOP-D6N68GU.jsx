import React, { useEffect, useState } from 'react'

const overallLabels = {
  stable: 'Dengeli',
  watch: 'İzle',
  insufficient: 'Veri yetersiz',
}

const componentLabels = {
  good: 'Dengeli',
  watch: 'İzle',
  insufficient: 'Yetersiz',
}

export default function ReadinessDialog({
  open,
  readiness,
  dataQuality,
  athleteName = '',
  onClose,
}) {
  const [closing, setClosing] = useState(false)

  useEffect(() => {
    if (!open) return undefined
    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose?.()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  function handleClose() {
    setClosing(true)
    setTimeout(() => {
      setClosing(false)
      onClose?.()
    }, 300)
  }

  if (!open || !readiness) return null

  const dateLabel = formatAssessmentDate(readiness.assessmentDate)
  const title = athleteName ? `${athleteName} · günlük durum` : 'Günlük durum değerlendirmesi'

  return (
    <div
      className={`hekim-notu-backdrop${closing ? ' data-closing' : ''}`}
      onMouseDown={event => {
        if (event.target === event.currentTarget) handleClose()
      }}
    >
      <section
        className={`hekim-notu-panel readiness-dialog-panel sports-note ${readiness.status}${closing ? ' data-closing' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="readiness-dialog-title"
      >
        <header className="hekim-notu-header">
          <div>
            <span className="readiness-eyebrow">SPOR HEKİMİ DEĞERLENDİRME NOTU</span>
            <h3 id="readiness-dialog-title">{title}</h3>
            <p className="sports-note-subtitle">{readiness.headline}</p>
            {dateLabel && <p className="sports-note-date">{dateLabel}</p>}
          </div>
          <div className="hekim-notu-header-actions">
            <span className={`readiness-status-badge ${readiness.status}`}>
              {overallLabels[readiness.status] || readiness.status}
            </span>
            <button
              type="button"
              className="hekim-notu-close"
              onClick={handleClose}
              aria-label="Spor hekimi değerlendirme notunu kapat"
            >
              ×
            </button>
          </div>
        </header>

        <div className="hekim-notu-body">
          <div className="sports-note-body">
            <div className="sports-note-block sports-note-impression">
              <h3>Klinik izlenim</h3>
              <p>{readiness.summary}</p>
            </div>

            <div className="sports-note-block">
              <h3>Değerlendirme bulguları</h3>
              <ul className="readiness-components">
                {readiness.components.map(component => (
                  <li key={component.id} className={`readiness-component ${component.status}`}>
                    <div className="readiness-component-heading">
                      <strong>{component.label}</strong>
                      <span className={`readiness-component-status ${component.status}`}>
                        {componentLabels[component.status] || component.status}
                      </span>
                    </div>
                    <p className="readiness-component-value">{component.value}</p>
                    <p className="readiness-component-detail">{component.detail}</p>
                    {component.interpretation && (
                      <p className="readiness-component-interpretation">{component.interpretation}</p>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            {readiness.warnings.length > 0 && (
              <div className="sports-note-block readiness-warnings">
                <h3>Öne çıkan bulgular</h3>
                <ul>
                  {readiness.warnings.map((warning, index) => <li key={`${index}-${warning}`}>{warning}</li>)}
                </ul>
              </div>
            )}

            <div className="sports-note-bottom">
              <div className="sports-note-block sports-note-plan">
                <h3>Öneri ve plan</h3>
                <ol>
                  {readiness.plan.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}
                </ol>
              </div>
              <div className="sports-note-block sports-note-followup">
                <h3>Takip</h3>
                <p>{readiness.followUp}</p>
              </div>
            </div>

            {dataQuality?.checklist?.length > 0 && (
              <details className="data-quality-details">
                <summary>Veri kalitesi ayrıntıları · {dataQuality.score}/100</summary>
                <ul>
                  {dataQuality.checklist.map(item => (
                    <li key={item.id} className={item.ok ? 'ok' : 'missing'}>
                      <span>{item.label}</span>
                      <span>{item.detail}</span>
                    </li>
                  ))}
                </ul>
              </details>
            )}

            <p className="readiness-caveat">{readiness.caveat}</p>
            <p className="sports-note-signature">— Otomatik değerlendirme özeti · Intervals.icu kayıtlarından üretildi</p>
          </div>
        </div>

        <div className="hekim-notu-actions">
          <button type="button" className="hekim-notu-save" onClick={handleClose}>
            Kapat
          </button>
        </div>
      </section>
    </div>
  )
}

function formatAssessmentDate(value) {
  if (!value || Number.isNaN(new Date(`${value}T00:00:00`).valueOf())) return ''
  return new Date(`${value}T00:00:00`).toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}
