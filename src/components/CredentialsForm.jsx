import React, { useState } from 'react'
import { saveSettings } from '../services/intervalsApi'

export default function CredentialsForm({
  mode = 'setup',
  info,
  shareableMode = false,
  onSaved,
  onCancel,
  submitLabel,
}) {
  const [apiKey, setApiKey] = useState('')
  const [athleteId, setAthleteId] = useState(info?.athleteId || '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const editing = mode === 'edit'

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
      onSaved?.(result)
    } catch (requestError) {
      setError(requestError.message || 'Bağlantı kaydedilemedi.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="credentials-form" onSubmit={handleSubmit}>
      <label className="field">
        <span>Intervals.icu API anahtarı</span>
        <input
          type="password"
          name="apiKey"
          value={apiKey}
          onChange={event => setApiKey(event.target.value)}
          placeholder={editing && info?.configured ? 'Değiştirmeyecekseniz boş bırakın' : 'API anahtarınızı yapıştırın'}
          autoComplete="off"
          spellCheck="false"
          disabled={saving}
        />
        <small>
          Intervals.icu → Ayarlar → API anahtarı bölümünden oluşturabilirsiniz.{' '}
          {shareableMode
            ? 'Anahtar yalnızca bu sekmenin belleğinde tutulur ve doğrudan Intervals.icu’ya gönderilir.'
            : 'Anahtar yalnızca Intervals.icu isteklerinde kullanılır.'}
        </small>
      </label>

      <label className="field">
        <span>Sporcu ID</span>
        <input
          type="text"
          name="athleteId"
          value={athleteId}
          onChange={event => setAthleteId(event.target.value)}
          placeholder="i123456"
          autoComplete="off"
          spellCheck="false"
          disabled={saving}
        />
        <small>
          Intervals.icu profil adresinizin sonundaki <code>i</code> ile başlayan numaradır
          (ör. intervals.icu/athlete/<strong>i123456</strong>).
        </small>
      </label>

      {error && <p className="form-error" role="alert">{error}</p>}

      <div className="credentials-form-actions">
        {onCancel && (
          <button type="button" className="toggle-button" onClick={onCancel} disabled={saving}>
            Vazgeç
          </button>
        )}
        <button type="submit" className="primary-button" disabled={saving}>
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
