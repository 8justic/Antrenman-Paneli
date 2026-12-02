import React from 'react'
import './EmptyStateWidget.css'

const EMPTY_STATES = {
  no_activities: {
    icon: '🏃',
    title: 'Henüz aktivite yok',
    description: 'Intervals.icu\'dan veri çekmek için ayarlardan API bilgilerinizi girin veya yerel dosya yükleyin.',
    primaryAction: { label: 'Ayarları Aç', action: 'open-settings' },
    secondaryAction: { label: 'Dosya Yükle', action: 'upload-file' },
  },
  no_fitness: {
    icon: '📈',
    title: 'Fitness verisi yok',
    description: 'En az 2 hafta düzenli antrenman verisi girildiğinde CTL/ATL/TSB hesaplanır.',
    primaryAction: { label: 'Veri Senkronize Et', action: 'sync' },
  },
  no_wellness: {
    icon: '🌙',
    title: 'Wellness verisi yok',
    description: 'Uyku, HRV, dinlenik nabız verileri için Garmin/Apple Health/Intervals.icu bağlantısı gerekir.',
    primaryAction: { label: 'Bağlantı Kur', action: 'connect-wellness' },
  },
  no_races: {
    icon: '🏁',
    title: 'Planlı yarış yok',
    description: 'Yarış tahminleri için etkinliklerinizi "yarış" olarak etiketleyin veya takvime ekleyin.',
    primaryAction: { label: 'Yarış Ekle', action: 'add-race' },
  },
  no_hrv: {
    icon: '💓',
    title: 'HRV verisi yok',
    description: 'HRV (Kalp Hızı Değişkenliği) için uyku takibi cihazı (Garmin, Whoop, Oura, Apple Watch) gerekir.',
    primaryAction: { label: 'Cihaz Bağla', action: 'connect-hrv' },
  },
  generic: {
    icon: '📭',
    title: 'Veri bulunamadı',
    description: 'Bu bölüm için henüz veri yok.',
    primaryAction: { label: 'Yenile', action: 'refresh' },
  },
}

function EmptyStateWidget({ 
  type = 'generic', 
  compact = false, 
  title,
  description,
  primaryAction,
  secondaryAction,
  onAction,
  className = '',
}) {
  const state = title && description 
    ? { icon: '📭', title, description, primaryAction, secondaryAction }
    : EMPTY_STATES[type] || EMPTY_STATES.generic

  // Override with props if provided
  const finalState = {
    ...state,
    ...(title && { title }),
    ...(description && { description }),
    ...(primaryAction && { primaryAction }),
    ...(secondaryAction && { secondaryAction }),
  }

  const handleAction = (action) => {
    onAction?.(action)
  }

  if (compact) {
    return (
      <div className={`empty-state compact ${className}`} role="status" aria-live="polite">
        <span className="empty-icon" aria-hidden="true">{finalState.icon}</span>
        <div className="empty-content">
          <h4 className="empty-title">{finalState.title}</h4>
          <p className="empty-description">{finalState.description}</p>
        </div>
        <div className="empty-actions">
          {finalState.primaryAction && (
            <button 
              className="btn btn-primary btn-sm" 
              onClick={() => handleAction(finalState.primaryAction.action)}
            >
              {finalState.primaryAction.label}
            </button>
          )}
          {finalState.secondaryAction && (
            <button 
              className="btn btn-secondary btn-sm" 
              onClick={() => handleAction(finalState.secondaryAction.action)}
            >
              {finalState.secondaryAction.label}
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className={`empty-state ${className}`} role="status" aria-live="polite">
      <div className="empty-illustration" aria-hidden="true">{finalState.icon}</div>
      <h3 className="empty-title">{finalState.title}</h3>
      <p className="empty-description">{finalState.description}</p>
      <div className="empty-actions">
        {finalState.primaryAction && (
          <button 
            className="btn btn-primary" 
            onClick={() => handleAction(finalState.primaryAction.action)}
          >
            {finalState.primaryAction.label}
          </button>
        )}
        {finalState.secondaryAction && (
          <button 
            className="btn btn-secondary" 
            onClick={() => handleAction(finalState.secondaryAction.action)}
          >
            {finalState.secondaryAction.label}
          </button>
        )}
      </div>
    </div>
  )
}

