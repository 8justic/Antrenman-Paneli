import React, { useState } from 'react'
import CredentialsForm from './CredentialsForm'
import StravaConnect from './StravaConnect'

export default function ConnectionScreen({ initialError, shareableMode = false, onConnected }) {
  const [activeProvider, setActiveProvider] = useState('intervals');

  // Strava için authService gerekli; şu anda authService tanımlı olmadığı için Strava seçeneği gizlenir.
  const showStrava = false;

  return (
    <div className="setup-shell">
      <section className="setup-card" aria-labelledby="setup-title">
        <div className="setup-intro">
          <span className="eyebrow">İLK KURULUM</span>
          <h1 id="setup-title">Antrenman Veri Kaynağı Seçin</h1>
          <p>
            {shareableMode
              ? 'Bu paylaşılabilir panel kişisel veri içermez. Kendi API anahtarınızla bağlanın.'
              : 'Panel, antrenman ve toplanma verilerinizi Intervals.icu hesabınızdan okur.'}
          </p>
        </div>

        {/* Provider Selection Tabs */}
        <div className="setup-provider-tabs">
          <button
            type="button"
            className={`provider-tab ${activeProvider === 'intervals' ? 'active' : ''} ${shareableMode && activeProvider === 'intervals' ? '' : 'disabled'}`}
            onClick={() => setActiveProvider('intervals')}
            disabled={shareableMode && activeProvider !== 'intervals'}
            aria-pressed={activeProvider === 'intervals'}
          >
            <span className="provider-icon" style={{ backgroundColor: 'var(--color-success)' }}>
              <span className="provider-letter">I</span>
            </span>
            <strong>Intervals.icu</strong>
          </button>
          {showStrava && (
            <button
              type="button"
              className={`provider-tab ${activeProvider === 'strava' ? 'active' : ''}`}
              onClick={() => setActiveProvider('strava')}
              aria-pressed={activeProvider === 'strava'}
            >
              <span className="provider-icon" style={{ backgroundColor: 'var(--color-warning)' }}>
                <span className="provider-letter">S</span>
              </span>
              <strong>Strava</strong>
            </button>
          )}
        </div>

        {/* Intervals Section */}
        <div className={`setup-section ${activeProvider === 'intervals' ? 'active' : 'hidden'}`} id="intervals" data-section="intervals">
          <div className="setup-section-header">
            <span className="eyebrow">INTERVALS.ICU</span>
            <h2 className="setup-section-title">Intervals.icu Bağlantısı</h2>
          </div>
          <p className="setup-description">
            Intervals.icu API anahtarınızla veri senkronizasyonu. API anahtarınızı Intervals.icu ayarlar sayfasından alabilirsiniz.
          </p>
          {initialError && <p className="form-error setup-error" role="alert">{initialError}</p>}
          <CredentialsForm mode="setup" shareableMode={shareableMode} onSaved={onConnected} />
        </div>

        {showStrava && (
          <div className={`setup-section ${activeProvider === 'strava' ? 'active' : 'hidden'}`} id="strava" data-section="strava">
            <div className="setup-section-header">
              <span className="eyebrow">STRAVA</span>
              <h2 className="setup-section-title">Strava Bağlantısı</h2>
            </div>
            <p className="setup-description">
              Strava OAuth ile aktivitelerinizi senkronize edin. Strava'dan aktivite verilerinizi içe aktarabilirsiniz.
            </p>
            <StravaConnect
              onConnected={() => onConnected()}
              onError={(err) => console.error('Strava connection error:', err)}
            />
          </div>
        )}

        <p className="setup-footnote">
          Bu uygulama tıbbi tanı koymaz. Gösterilen değerlendirmeler antrenman verilerinizin betimsel
          yorumudur; sağlık kararları için bir spor hekimine veya uzmana danışın.
        </p>
      </section>
    </div>
  )
}