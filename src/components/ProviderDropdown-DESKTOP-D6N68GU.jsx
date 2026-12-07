import React from 'react'
import ProviderBadge from './ProviderBadge.jsx'

const PROVIDER_INFO = {
  strava: { label: 'Strava', color: '#FC4C02', icon: '🏃' },
  trainingpeaks: { label: 'TrainingPeaks', color: '#0077B6', icon: '📊' },
  intervals: { label: 'intervals.icu', color: '#126F55', icon: '📈' },
}

export default function ProviderDropdown({ 
  connectedProviders, 
  activeProvider, 
  onSwitchProvider 
}) {
  if (!connectedProviders.length) return null

  return (
    <div className="provider-dropdown">
      <button 
        className="dropdown-trigger"
        onClick={() => document.getElementById('provider-dropdown')?.classList.toggle('open')}
        aria-haspopup="true"
        aria-expanded="false"
      >
        <ProviderBadge provider={activeProvider} />
        <span className="dropdown-label">Veri Kaynağı Değiştir</span>
        <span className="dropdown-arrow">▼</span>
      </button>

      <div className="dropdown-menu" id="provider-dropdown" role="menu">
        {connectedProviders.map(p => (
          <button
            key={p}
            className={`dropdown-item ${p === activeProvider ? 'active' : ''}`}
            role="menuitem"
            onClick={() => onSwitchProvider(p)}
            style={{ borderLeftColor: PROVIDER_INFO[p]?.color || '#666' }}
          >
            <span className="provider-icon">{PROVIDER_INFO[p]?.icon || '❓'}</span>
            <span>{PROVIDER_INFO[p]?.label || p}</span>
            {p === activeProvider && <span className="active-indicator">✓</span>}
          </button>
        ))}
      </div>
    </div>
  )
}