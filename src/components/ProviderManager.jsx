import React, { useState } from 'react'
import ProviderBadge from './ProviderBadge.jsx'

const PROVIDER_INFO = {
  strava: { label: 'Strava', color: '#FC4C02', icon: '🏃', oauth: true },
  trainingpeaks: { label: 'TrainingPeaks', color: '#0077B6', icon: '📊', oauth: true },
  intervals: { label: 'intervals.icu', color: '#126F55', icon: '📈', oauth: false },
}

export default function ProviderManager({ 
  connectedProviders, 
  activeProvider,
  authService,
  onClose 
}) {
  const [connecting, setConnecting] = useState(null)
  const [intervalsApiKey, setIntervalsApiKey] = useState('')
  const [intervalsAthleteId, setIntervalsAthleteId] = useState('')

  const availableProviders = Object.entries(PROVIDER_INFO).filter(
    ([id]) => !connectedProviders.includes(id)
  )

  const handleOAuthLogin = async (providerId) => {
    setConnecting(providerId)
    try {
      const authUrl = await authService.login(providerId)
      window.location.href = authUrl
    } catch (error) {
      console.error('OAuth login failed:', error)
      alert(`Giriş başarısız: ${error.message}`)
    } finally {
      setConnecting(null)
    }
  }

  const handleIntervalsConnect = async () => {
    if (!intervalsApiKey || !intervalsAthleteId) {
      alert('API Key ve Athlete ID gerekli')
      return
    }

    setConnecting('intervals')
    try {
      const result = await authService.handleCallback('intervals', JSON.stringify({
        apiKey: intervalsApiKey,
        athleteId: intervalsAthleteId,
      }))
      alert('intervals.icu başarıyla bağlandı!')
    } catch (error) {
      alert(`Bağlantı başarısız: ${error.message}`)
    } finally {
      setConnecting(null)
      setIntervalsApiKey('')
      setIntervalsAthleteId('')
    }
  }

  const handleDisconnect = async (providerId) => {
    if (!confirm(`${PROVIDER_INFO[providerId]?.label} bağlantısını kaldırmak istediğinize emin misiniz?`)) return
    try {
      await authService.logout(providerId)
    } catch (error) {
      alert(`Bağlantı kaldırılamadı: ${error.message}`)
    }
  }

  const handleResync = async (providerId) => {
    try {
      await authService.syncActiveProvider()
    } catch (error) {
      alert(`Senkronizasyon başarısız: ${error.message}`)
    }
  }

  return (
    <div className="provider-manager">
      <div className="manager-header">
        <h2>Hesap Yönetimi</h2>
        <button className="close-btn" onClick={onClose}>×</button>
      </div>

      <section className="connected-section">
        <h3>Bağlı Hesaplar</h3>
        {connectedProviders.length === 0 ? (
          <p className="empty-state">Henüz bağlı hesap yok</p>
        ) : (
          <ul className="connected-list">
            {connectedProviders.map(id => {
              const info = PROVIDER_INFO[id]
              return (
                <li key={id} className={`connected-item ${id === 'intervals' ? 'api-key' : ''}`}>
                  <ProviderBadge provider={id} />
                  <div className="provider-details">
                    <span className="provider-name">{info.label}</span>
                    <span className="provider-status">Bağlı</span>
                  </div>
                  <div className="provider-actions">
                    <button 
                      className="resync-btn"
                      onClick={() => handleResync(id)}
                      title="Senkronize Et"
                    >⟳</button>
                    <button 
                      className="disconnect-btn"
                      onClick={() => handleDisconnect(id)}
                      title="Bağlantıyı Kaldır"
                    >🗑</button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="add-section">
        <h3>Yeni Hesap Bağla</h3>
        <div className="provider-options">
          {availableProviders.map(([id, info]) => (
            <button
              key={id}
              className={`provider-option ${info.oauth ? 'oauth' : 'api-key'}`}
              onClick={() => info.oauth ? handleOAuthLogin(id) : setShowIntervalsForm(true)}
              disabled={connecting === id}
            >
              <span className="option-icon">{info.icon}</span>
              <span className="option-label">{info.label}</span>
              <span className="option-type">{info.oauth ? 'OAuth' : 'API Key'}</span>
            </button>
          ))}
        </div>

        {/* intervals.icu API Key form */}
        <div className="intervals-form" style={{ display: 'none' }}>
          <h4>intervals.icu Bağlantısı</h4>
          <input
            type="text"
            placeholder="API Key"
            value={intervalsApiKey}
            onChange={e => setIntervalsApiKey(e.target.value)}
          />
          <input
            type="text"
            placeholder="Athlete ID (örn: i123456)"
            value={intervalsAthleteId}
            onChange={e => setIntervalsAthleteId(e.target.value)}
          />
          <button onClick={handleIntervalsConnect} disabled={connecting === 'intervals'}>
            {connecting === 'intervals' ? 'Bağlanıyor...' : 'Bağlan'}
          </button>
        </div>
      </section>
    </div>
  )
}