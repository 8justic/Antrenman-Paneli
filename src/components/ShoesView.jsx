import React, { useCallback, useEffect, useState } from 'react'
import { desktopLogin, getRunRepeatShoeInfo, getStravaShoes, isStravaConnected, isStravaConfigured } from '../services/intervalsApi'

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
  const [reviewByShoeId, setReviewByShoeId] = useState({})

  const loadReviews = useCallback(async shoeList => {
    const entries = await Promise.all(
      shoeList.map(async shoe => {
        try {
          return [shoe.id, await getRunRepeatShoeInfo(shoe.name)]
        } catch {
          return [shoe.id, null]
        }
      }),
    )
    setReviewByShoeId(previous => ({ ...previous, ...Object.fromEntries(entries) }))
  }, [])

  const loadShoes = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const shoeList = await getStravaShoes()
      setShoes(shoeList)
      setFetchedAt(new Date())
      void loadReviews(shoeList)
    } catch (requestError) {
      setError(requestError.message || 'Ayakkabı verileri Strava’dan alınamadı.')
    } finally {
      setLoading(false)
    }
  }, [loadReviews])

  const checkConnection = useCallback(async () => {
    setConnectionState('checking')
    setError('')
    try {
      const configured = await isStravaConfigured()
      if (!configured) {
        setConnectionState('unconfigured')
        return
      }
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

      {connectionState === 'unconfigured' && (
        <div className="shoe-empty">
          <h3>Strava yapılandırılmamış</h3>
          <p>
            Ayakkabı verilerini görüntülemek için Strava API uygulaması anahtarları gerekli.{' '}
            <code>.env</code> dosyasına <code>STRAVA_CLIENT_ID</code> ve{' '}
            <code>STRAVA_CLIENT_SECRET</code> ekleyin; Strava uygulamasının
            Authorization Callback Domain değerini <code>127.0.0.1</code> yapın.
          </p>
        </div>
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
            {shoes.map(shoe => {
              const review = reviewByShoeId[shoe.id]
              const hasReview = Boolean(review?.found)
              return (
                <li className="shoe-row" key={shoe.id}>
                  <div className="shoe-review-media">
                    {hasReview && review.imageUrl ? (
                      <img
                        className="shoe-photo"
                        src={review.imageUrl}
                        alt={`${shoe.name} fotoğrafı`}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="shoe-photo-placeholder" aria-hidden="true">👟</div>
                    )}
                  </div>
                  <div className="shoe-main">
                    <span className="shoe-name">{shoe.name}</span>
                    {hasReview && (
                      <>
                        <span className="shoe-review-meta">
                          {review.score != null && (
                            <span className="shoe-score">
                              RunRepeat {review.score}/100{review.scoreLabel ? ` · ${review.scoreLabel}` : ''}
                            </span>
                          )}
                          <a
                            className="shoe-review-link"
                            href={review.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            İncelemeyi aç ↗
                          </a>
                        </span>
                        {review.description && (
                          <p className="shoe-review-desc">{review.description}</p>
                        )}
                      </>
                    )}
                  </div>
                  <span className="shoe-distance">{formatDistance(shoe.distance)}</span>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </section>
  )
}
