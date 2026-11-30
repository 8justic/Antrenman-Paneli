import React, { useEffect, useState } from 'react'
import { desktopLogin, desktopHandleCallback } from '../services/intervalsApi'

export default function OAuthCallback({ onComplete }) {
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')

  useEffect(() => {
    async function handleCallback() {
      const params = new URLSearchParams(window.location.search)
      const code = params.get('code')
      const provider = params.get('state') || 'strava'
      const errorParam = params.get('error')

      if (errorParam) {
        setError(`OAuth hatası: ${errorParam}`)
        setStatus('error')
        return
      }

      if (!code) {
        setError('Yetkilendirme kodu bulunamadı.')
        setStatus('error')
        return
      }

      try {
        setStatus('exchanging')
        // Try desktop first, then fallback to server-side callback
        let result
        if (typeof window !== 'undefined' && window.desktopApp?.auth) {
          result = await desktopHandleCallback(provider, code)
        } else {
          // For web mode, we need a server-side callback endpoint
          // This will be handled by the server
          const response = await fetch(`/api/auth/callback/${provider}?code=${encodeURIComponent(code)}`)
          if (!response.ok) {
            const err = await response.json().catch(() => ({}))
            throw new Error(err.error || 'OAuth callback başarısız')
          }
          result = await response.json()
        }
        setStatus('success')
        onComplete?.(result)
      } catch (err) {
        setError(err.message || 'Giriş yapılamadı.')
        setStatus('error')
      }
    }

    handleCallback()
  }, [onComplete])

  if (status === 'loading') {
    return (
      <div className="app-shell">
        <div className="app-message">
          <span className="loading-mark" aria-hidden="true">◌</span>
          <h1>Yönlendiriliyor…</h1>
          <p>Strava ile bağlantı kuruluyor</p>
        </div>
      </div>
    )
  }

  if (status === 'exchanging') {
    return (
      <div className="app-shell">
        <div className="app-message">
          <span className="loading-mark" aria-hidden="true">◌</span>
          <h1>Bağlantı doğrulanıyor…</h1>
          <p>Lütfen bekleyin</p>
        </div>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="app-shell">
        <div className="app-message error-message" role="alert">
          <span className="eyebrow">GİRİŞ HATASI</span>
          <h1>Bağlantı kurulamadı</h1>
          <p>{error}</p>
          <button className="primary-button" onClick={() => window.history.back()}>Geri dön</button>
        </div>
      </div>
    )
  }

  return (
    <div className="app-shell">
      <div className="app-message">
        <span className="loading-mark" aria-hidden="true">✓</span>
        <h1>Bağlantı başarılı!</h1>
        <p>Yönlendiriliyorsunuz…</p>
      </div>
    </div>
  )
}