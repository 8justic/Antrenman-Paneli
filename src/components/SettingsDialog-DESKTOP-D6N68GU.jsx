import React, { useEffect, useState } from 'react'
import CredentialsForm from './CredentialsForm'
import Button from './Button'
import { clearSettings } from '../services/intervalsApi'

export default function SettingsDialog({ info, shareableMode = false, onClose, onSaved, onDisconnected }) {
  const [disconnecting, setDisconnecting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose?.()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  async function handleDisconnect() {
    if (!window.confirm('Intervals.icu bağlantısı bu bilgisayardan kaldırılsın mı?')) return
    setDisconnecting(true)
    setError('')
    try {
      const result = await clearSettings()
      onDisconnected?.(result)
    } catch (requestError) {
      setError(requestError.message || 'Bağlantı kaldırılamadı.')
      setDisconnecting(false)
    }
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={event => {
        if (event.target === event.currentTarget && !disconnecting) onClose?.()
      }}
    >
      <div className="settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <header className="settings-dialog-header">
          <div>
            <h2 id="settings-title">Intervals.icu ayarları</h2>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            disabled={disconnecting}
            aria-label="Ayarları kapat"
          >
            ×
          </button>
        </header>

        <div className="settings-status" role="status">
          <span className={info?.configured ? 'status-dot connected' : 'status-dot'} aria-hidden="true" />
          <div className="settings-status-content">
            <div className="settings-status-heading">
              <strong>Bağlantı durumu</strong>
              <span className={`settings-status-badge ${info?.configured ? 'is-connected' : ''}`}>
                {info?.configured ? 'Bağlı' : 'Bağlı değil'}
              </span>
            </div>
            {info?.configured && info?.athleteId && (
              <p className="settings-athlete-id">Sporcu ID <strong>{info.athleteId}</strong></p>
            )}
            <p>
              {shareableMode
                ? 'API anahtarı yalnızca bu sekme açıkken bellekte tutuluyor.'
                : info?.encrypted
                  ? 'Anahtar işletim sistemi şifrelemesiyle saklanıyor.'
                  : info?.configured
                    ? 'Anahtar bu bilgisayarın kullanıcı profilinde saklanıyor.'
                    : 'Veri almak için API bilgilerinizi girin.'}
            </p>
          </div>
        </div>

        <CredentialsForm
          mode="edit"
          info={info}
          shareableMode={shareableMode}
          onSaved={onSaved}
          onCancel={onClose}
          submitLabel="Bağlantıyı güncelle"
        />

        {error && <p className="form-error settings-error" role="alert">{error}</p>}

        <div className="settings-danger">
          <div className="settings-danger-copy">
            <strong>Bağlantıyı kaldır</strong>
            <p>{shareableMode ? 'Bu sekmedeki API anahtarı bellekten silinir.' : 'Kayıtlı API anahtarı ve sporcu ID bu bilgisayardan silinir.'}</p>
          </div>
          <Button
            variant="destructive"
            className="settings-danger-action"
            onClick={handleDisconnect}
            disabled={disconnecting || !info?.configured}
          >
            {disconnecting ? 'Kaldırılıyor…' : 'Bağlantıyı kaldır'}
          </Button>
        </div>
      </div>
    </div>
  )
}