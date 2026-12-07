import React, { useState, useEffect } from 'react'

export default function SyncButton({ 
  onSync, 
  isSyncing, 
  lastSync, 
  rateLimited,
  rateLimitReset 
}) {
  const [countdown, setCountdown] = useState(0)

  useEffect(() => {
    if (rateLimited && rateLimitReset) {
      const interval = setInterval(() => {
        const remaining = Math.max(0, Math.ceil((rateLimitReset - Date.now()) / 1000))
        setCountdown(remaining)
        if (remaining <= 0) clearInterval(interval)
      }, 1000)
      return () => clearInterval(interval)
    }
  }, [rateLimited, rateLimitReset])

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m}:${s.toString().padStart(2, '0')}`
  }

  return (
    <button
      className={`sync-button ${isSyncing ? 'syncing' : ''} ${rateLimited ? 'rate-limited' : ''}`}
      onClick={onSync}
      disabled={isSyncing || rateLimited}
      aria-busy={isSyncing}
    >
      {isSyncing && <span className="spinner" aria-hidden="true"></span>}
      <span className="button-text">
        {isSyncing ? 'Senkronize Ediliyor...' : 'Senkronize Et'}
      </span>
      {rateLimited && (
        <span className="rate-limit-badge">
          {countdown > 0 ? formatTime(countdown) : 'Bekleyin...'}
        </span>
      )}
    </button>
  )
}