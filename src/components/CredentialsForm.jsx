import React, { useId, useState } from 'react'
import { saveSettings } from '../services/intervalsApi'

export default function CredentialsForm({
  mode = 'setup',
  info,
  shareableMode = false,
  onSaved,
  onCancel,
  submitLabel,
}) {
  const idPrefix = useId()
  const [apiKey, setApiKey] = useState('')
  const [athleteId, setAthleteId] = useState(info?.athleteId || '')
  const [saving, setSaving] = useState(false)
  const [apiKeyVisible, setApiKeyVisible] = useState(false)
  const [error, setError] = useState('')
  const editing = mode === 'edit'
  const apiKeyId = `${idPrefix}-api-key`
  const apiKeyHintId = `${idPrefix}-api-key-hint`
  const athleteIdId = `${idPrefix}-athlete-id`
  const athleteIdHintId = `${idPrefix}-athlete-id-hint`

  async function handleSubmit(event) {
    event.preventDefault()
    const trimmedKey = apiKey.trim()
    const trimmedId = athleteId.trim()

    if (!editing && !trimmedKey) {
      setError('Intervals.icu API anahtarını girin.')
      return
    }
    if (!trimmedId) {
      setError('Sporcu ID bilgisini girin. Örnek: i123456.')
      return
    }

    setSaving(true)
    setError('')
    try {
      const result = await saveSettings({ apiKey: trimmedKey, athleteId: trimmedId })
      setApiKey('')
      setApiKeyVisible(false)
      onSaved?.(result)
    } catch (requestError) {
      setError(requestError.message || 'Bağlantı kaydedilemedi.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      className={`credentials-form ${editing ? 'is-editing' : 'is-setup'}`}
      onSubmit={handleSubmit}
      aria-busy={saving}
    >
      <div className="credentials-field">
        <label className="credentials-field-label" htmlFor={apiKeyId}>Intervals.icu API anahtarı</label>
        <div className="credentials-input-wrap">
          <input
            id={apiKeyId}
            className="credentials-input"
            type={apiKeyVisible ? 'text' : 'password'}
            name="apiKey"
            value={apiKey}
            onChange={event => {
              const value = event.target.value
              setApiKey(value)
              if (!value) setApiKeyVisible(false)
            }}
            placeholder={editing && info?.configured ? 'Mevcut anahtar korunur' : 'API anahtarınızı yapıştırın'}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-describedby={apiKeyHintId}
            disabled={saving}
          />
          {apiKey.length > 0 && (
            <button
              type="button"
              className="credentials-visibility-toggle"
              onClick={() => setApiKeyVisible(visible => !visible)}
              disabled={saving}
              aria-label={apiKeyVisible ? 'API anahtarını gizle' : 'API anahtarını göster'}
              aria-pressed={apiKeyVisible}
            >
              {apiKeyVisible ? 'Gizle' : 'Göster'}
            </button>
          )}
        </div>
        <small id={apiKeyHintId}>
          Intervals.icu → Ayarlar → API anahtarı bölümünden oluşturabilirsiniz.
          {editing && info?.configured && ' Yeni anahtar girmeden güncellerseniz mevcut anahtar korunur.'}
        </small>
      </div>

      <div className="credentials-field">
        <label className="credentials-field-label" htmlFor={athleteIdId}>Sporcu ID</label>
        <input
          id={athleteIdId}
          className="credentials-input"
          type="text"
          name="athleteId"
          value={athleteId}
          onChange={event => setAthleteId(event.target.value)}
          placeholder="i123456"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          aria-describedby={athleteIdHintId}
          disabled={saving}
        />
        <small id={athleteIdHintId}>
          Profil adresinizin sonunda yer alır; <code>i</code> ile başlayan kimlik
          (ör. intervals.icu/athlete/<strong>i123456</strong>).
        </small>
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}

      <div className="credentials-form-actions">
        {onCancel && (
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={saving}>
            Vazgeç
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Bağlantı doğrulanıyor…' : submitLabel || (editing ? 'Bağlantıyı güncelle' : 'Bağlan')}
        </button>
      </div>

      <p className="credentials-privacy">
        {shareableMode
          ? 'Bu paylaşılabilir sürümde API anahtarı dosyaya veya kalıcı depoya yazılmaz. Sayfa kapatılınca bellekten silinir. Canlı veri için internet bağlantısı gerekir.'
          : 'Anahtar uygulamanın yerel sunucusunda saklanır ve arayüze geri gönderilmez. Bağlantı kaydedilmeden önce Intervals.icu üzerinden doğrulanır.'}
      </p>
    </form>
  )
}
