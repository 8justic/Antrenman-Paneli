import React, { useCallback, useEffect, useState } from 'react'
import { desktopLogin, getStravaShoes, isStravaConnected } from '../services/intervalsApi'

function formatDistance(meters) {
  const distance = Number(meters)
  if (!Number.isFinite(distance) || distance < 0) return '—'
  return `${new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 }).format(distance / 1000)} km`
}

export default function ShoesView() {
  const [shoes, setShoes] = useState([])
  const [connectionState, setConnectionState] = useState('checking')
  const [loading, setLoading] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [error, setError] = useState('')
  const [fetchedAt, setFetchedAt] = useState(null)

  const loadShoes = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setShoes(await getStravaShoes())
      setFetchedAt(new Date())
    } catch (requestError) {
      setError(requestError.message || 'Ayakkabı verileri Strava’dan alınamadı.')
    } finally {
      setLoading(false)
    }
  }, [])

  const checkConnection = useCallback(async () => {
    setConnectionState('checking')
    setError('')
    try {
      const connected = await isStravaConnected()
      setConnectionState(connected ? 'connected' : 'disconnected')
      if (connected) await loadShoes()
    } catch (requestError) {
      setConnectionState('error')
      setError(requestError.message || 'Strava bağlantı durumu okunamadı.')
    }
  }, [loadShoes])

  useEffect(() => {
    if (!window.desktopApp?.isDesktop) {
      setConnectionState('unsupported')
      return
    }

    checkConnection()
  }, [checkConnection])

  async function connectStrava() {
    setConnecting(true)
    setError('')
    try {
      const authUrl = await desktopLogin('strava')
      window.location.assign(authUrl)
    } catch (requestError) {
      setError(requestError.message || 'Strava bağlantısı başlatılamadı.')
    } finally {
      setConnecting(false)
    }
  }

  return (
    <section className="shoe-view" aria-labelledby="shoes-title">
      <header className="shoe-view-header">
        <div>
          <h2 className="section-title" id="shoes-title">Ayakkabılar</h2>
          <p className="shoe-view-description">
            Strava’daki koşu, patika koşusu, yürüyüş ve doğa yürüyüşlerine atanmış ayakkabılar.
          </p>
        </div>
        {connectionState === 'connected' && (
          <button type="button" className="btn btn-secondary" onClick={loadShoes} disabled={loading}>
            {loading ? 'Yenileniyor…' : 'Strava’dan yenile'}
          </button>
        )}
      </header>

      <p className="shoe-view-note">
        Veriler sayfa açıldığında veya yenileme yaptığınızda doğrudan Strava’dan alınır.
      </p>

      {connectionState === 'checking' && (
        <p role="status" aria-live="polite">Strava bağlantısı kontrol ediliyor…</p>
      )}

      {connectionState === 'unsupported' && (
        <p className="shoe-empty">
          Strava ayakkabı bağlantısı Antrenman Paneli masaüstü uygulamasında kullanılabilir.
        </p>
      )}

      {connectionState === 'disconnected' && (
        <div className="shoe-empty">
          <h3>Strava hesabı bağlı değil</h3>
          <p>Ayakkabı adları ve toplam mesafeleri için Strava hesabınızı bağlayın.</p>
          <div className="shoe-actions">
            <button type="button" className="btn btn-primary" onClick={connectStrava} disabled={connecting}>
              {connecting ? 'Strava açılıyor…' : 'Strava ile bağlan'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={checkConnection}>
              Bağlantıyı kontrol et
            </button>
          </div>
        </div>
      )}

      {connectionState === 'connected' && loading && !fetchedAt && (
        <p role="status" aria-live="polite">Strava ayakkabı verileri alınıyor…</p>
      )}

      {error && <p className="shoe-error" role="alert">{error}</p>}

      {connectionState === 'connected' && !loading && !error && shoes.length === 0 && (
        <p className="shoe-empty">
          Strava’da koşu veya yürüyüş etkinliklerine atanmış ayakkabı bulunamadı.
        </p>
      )}

      {connectionState === 'connected' && shoes.length > 0 && (
        <>
          {fetchedAt && (
            <p className="shoe-fetched-at">
              Son Strava sorgusu: {new Intl.DateTimeFormat('tr-TR', {
                dateStyle: 'medium',
                timeStyle: 'short',
              }).format(fetchedAt)}
            </p>
          )}
          <ul className="shoe-list">
            {shoes.map(shoe => (
              <li className="shoe-row" key={shoe.id}>
                <span className="shoe-name">{shoe.name}</span>
                <span className="shoe-distance">{formatDistance(shoe.distance)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
