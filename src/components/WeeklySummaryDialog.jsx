import React, { useEffect, useState } from 'react'
import Button from './Button'

export default function WeeklySummaryDialog({
  athleteNote,
  onAthleteNoteChange,
  rangeStart,
  rangeEnd,
  rangeDays = 0,
  rangeLabel = '',
  rangeActivityCount = 0,
  rangeWellnessCount = 0,
  rangeError = '',
  error,
  onRangeStartChange,
  onRangeEndChange,
  onResetRange,
  onPrint,
  onClose,
}) {
  const [closing, setClosing] = useState(false)

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose?.()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  function handleClose() {
    setClosing(true)
    setTimeout(() => {
      setClosing(false)
      onClose?.()
    }, 300)
  }

  return (
    <div
      className={`modal-backdrop${closing ? ' data-closing' : ''}`}
      onMouseDown={event => {
        if (event.target === event.currentTarget) handleClose()
      }}
    >
      <div
        className={`settings-dialog weekly-summary-dialog${closing ? ' data-closing' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="weekly-summary-title"
      >
        <header className="settings-dialog-header">
          <div>
            <span className="eyebrow">RAPOR</span>
            <h2 id="weekly-summary-title">Haftalık özet</h2>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={handleClose}
            aria-label="Haftalık özet penceresini kapat"
          >
            ×
          </button>
        </header>

        <div className="weekly-summary-dialog-body">
          <p className="weekly-summary-hint">
            Seçtiğiniz dönemin etkinlikleri, antrenman yükü ve wellness verileri yazdırılabilir
            bir rapora dönüştürülür. İsterseniz rapora sporcu notu ekleyin.
          </p>

          <div className="weekly-summary-range">
            <label className="weekly-summary-range-field">
              <span>Başlangıç</span>
              <input
                type="date"
                value={rangeStart || ''}
                onChange={event => onRangeStartChange?.(event.target.value)}
              />
            </label>
            <label className="weekly-summary-range-field">
              <span>Bitiş</span>
              <input
                type="date"
                value={rangeEnd || ''}
                onChange={event => onRangeEndChange?.(event.target.value)}
              />
            </label>
            <button
              type="button"
              className="weekly-summary-range-reset"
              onClick={onResetRange}
            >
              Bu hafta
            </button>
          </div>

          <div className="weekly-summary-range-preview" aria-live="polite">
            {rangeError ? (
              <span className="weekly-summary-range-error" role="alert">{rangeError}</span>
            ) : (
              <>
                <span className="weekly-summary-range-period">{rangeLabel}</span>
                <span className="weekly-summary-range-counts">
                  {rangeDays} gün · {rangeActivityCount} etkinlik · {rangeWellnessCount} wellness günü
                </span>
              </>
            )}
          </div>

          <label className="weekly-summary-note-label" htmlFor="weekly-athlete-note">
            Sporcu notu (isteğe bağlı)
          </label>
          <textarea
            id="weekly-athlete-note"
            className="weekly-summary-note"
            value={athleteNote}
            onChange={event => onAthleteNoteChange(event.target.value)}
            placeholder="Örn. Uzun koşu iyi geçti; gelecek hafta interval hacmini koruyalım."
            rows={5}
            maxLength={2000}
          />
          {error && <p className="form-error" role="alert">{error}</p>}
        </div>

        <div className="weekly-summary-dialog-actions">
          <Button variant="ghost" onClick={handleClose}>
            Vazgeç
          </Button>
          <Button variant="primary" onClick={onPrint} disabled={Boolean(rangeError)}>
            Raporu aç ve yazdır
          </Button>
        </div>
      </div>
    </div>
  )
}
