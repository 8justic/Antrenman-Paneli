import React from 'react'

const PROVIDER_INFO = {
  strava: { label: 'Strava', color: '#FC4C02', icon: '🏃' },
  trainingpeaks: { label: 'TrainingPeaks', color: '#0077B6', icon: '📊' },
  intervals: { label: 'intervals.icu', color: '#126F55', icon: '📈' },
}

export default function ProviderBadge({ provider, className = '' }) {
  const info = PROVIDER_INFO[provider] || { label: provider, color: '#666', icon: '❓' }
  
  return (
    <span className={`provider-badge ${className}`} style={{ backgroundColor: info.color }}>
      <span className="provider-icon">{info.icon}</span>
      <span>{info.label}</span>
    </span>
  )
}