import React from 'react'

export default function LoginScreen({ onLogin }) {
  const providers = [
    { id: 'strava', label: 'Strava ile Bağlan', color: '#FC4C02', icon: '🏃' },
    { id: 'trainingpeaks', label: 'TrainingPeaks ile Bağlan', color: '#0077B6', icon: '📊' },
    { id: 'intervals', label: 'intervals.icu ile Bağlan', color: '#126F55', icon: '📈' },
  ]

  return (
    <div className="login-screen">
      <div className="login-card">
        <div className="login-header">
          <h1>Antrenman Paneli</h1>
          <p>Hesap bağlayarak verilerinizi getirin</p>
        </div>
        
        <div className="provider-buttons">
          {providers.map(p => (
            <button
              key={p.id}
              className="provider-btn"
              style={{ backgroundColor: p.color }}
              onClick={() => onLogin(p.id)}
            >
              <span className="provider-icon">{p.icon}</span>
              <span>{p.label}</span>
            </button>
          ))}
        </div>

        <div className="login-footer">
          <p>Strava: OAuth ile tek tık giriş, aktivite verisi Strava'dan</p>
          <p>TrainingPeaks: OAuth ile giriş, antrenman/wellness verisi TP'den</p>
          <p>intervals.icu: API Key + Athlete ID ile mevcut akış</p>
        </div>
      </div>
    </div>
  )
}