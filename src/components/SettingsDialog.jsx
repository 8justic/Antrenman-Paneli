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
            <span className="eyebrow">BAĞLANTI</span>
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

        <div className="settings-status">
          <span className={info?.configured ? 'status-dot connected' : 'status-dot'} aria-hidden="true" />
          <div>
            <strong>{info?.configured ? `Bağlı: ${info.athleteId || 'sporcu'}` : 'Bağlantı yok'}</strong>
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

        {error && <p className="form-error" role="alert">{error}</p>}

        <div className="settings-danger">
          <div>
            <strong>Bağlantıyı kaldır</strong>
            <p>{shareableMode ? 'Bu sekmedeki API anahtarı bellekten silinir.' : 'Kayıtlı API anahtarı ve sporcu ID bu bilgisayardan silinir.'}</p>
          </div>
          <Button
            variant="destructive"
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