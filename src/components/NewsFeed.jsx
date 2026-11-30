import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { getRunningNews } from '../services/intervalsApi'
import './NewsFeed.css'

const categories = [
  { id: 'all', label: 'Tümü' },
  { id: 'road', label: 'Yol koşusu' },
  { id: 'trail', label: 'Patika koşusu' },
]

function formatPublishedAt(value) {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return 'Tarih yok'
  return new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function buildSearchUrl(category) {
  const query = category === 'trail'
    ? 'trail running OR patika koşusu OR ultramaraton'
    : 'road running OR koşu OR maraton'
  const url = new URL('https://news.google.com/search')
  url.searchParams.set('q', query)
  url.searchParams.set('hl', 'tr')
  url.searchParams.set('gl', 'TR')
  url.searchParams.set('ceid', 'TR:tr')
  return url.href
}

export default function NewsFeed({ shareableMode = false }) {
  const [payload, setPayload] = useState(null)
  const [category, setCategory] = useState('all')
  const [loading, setLoading] = useState(!shareableMode)
  const [error, setError] = useState('')

  const loadNews = useCallback(async (refresh = false, signal) => {
    setLoading(true)
    setError('')
    try {
      const result = await getRunningNews({ refresh, signal })
      setPayload(result)
    } catch (requestError) {
      if (requestError.name !== 'AbortError') {
        setError(requestError.message || 'Haberler alınamadı. Yeniden deneyin.')
      }
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (shareableMode) return undefined
    const controller = new AbortController()
    loadNews(false, controller.signal)
    return () => controller.abort()
  }, [loadNews, shareableMode])

  const visibleItems = useMemo(() => {
    if (!payload?.items) return []
    return category === 'all'
      ? payload.items
      : payload.items.filter(item => item.category === category)
  }, [category, payload])

  if (shareableMode) {
    return (
      <section className="card news-feed" aria-labelledby="news-feed-title">
        <header className="card-header news-feed-header">
          <div>
            <h2 className="section-title" id="news-feed-title">Koşu haberleri</h2>
            <p className="news-feed-summary">Paylaşılabilir sürüm çevrimdışı çalışır; haberleri kaynağında açabilirsiniz.</p>
          </div>
        </header>
        <div className="card-body">
          <ul className="news-source-links">
            {['road', 'trail'].map(id => (
              <li key={id}>
                <a href={buildSearchUrl(id)} target="_blank" rel="noopener noreferrer">
                  {id === 'road' ? 'Yol koşusu haberlerini Google Haberler’de aç' : 'Patika koşusu haberlerini Google Haberler’de aç'}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    )
  }

  return (
    <section className="card news-feed" aria-labelledby="news-feed-title">
      <header className="card-header news-feed-header">
        <div>
          <h2 className="section-title" id="news-feed-title">Koşu haberleri</h2>
          <p className="news-feed-summary">Türkiye ve uluslararası kaynaklardan son 7 gün.</p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => loadNews(true)}
          disabled={loading}
        >
          {loading ? 'Yükleniyor…' : 'Haberleri yenile'}
        </button>
      </header>

      <div className="card-body">
        <div className="news-feed-toolbar">
          <div className="news-filter-group" role="group" aria-label="Haber konusu">
            {categories.map(option => (
              <button
                key={option.id}
                type="button"
                className={`news-filter-button ${category === option.id ? 'active' : ''}`}
                aria-pressed={category === option.id}
                onClick={() => setCategory(option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>
          {payload?.fetchedAt && (
            <span className="news-updated-at">Son kontrol: {formatPublishedAt(payload.fetchedAt)}</span>
          )}
        </div>

        {error && (
          <p className="news-feed-message news-feed-error" role="alert">
            {error} {payload?.items?.length ? 'Önceki başlıklar gösterilmeye devam ediyor.' : ''}
          </p>
        )}
        {payload?.warnings?.length > 0 && (
          <p className="news-feed-message" role="status">{payload.warnings.join(' ')}</p>
        )}
        {loading && !payload && <p className="news-feed-message" role="status">Son haberler yükleniyor…</p>}
        {!loading && !error && visibleItems.length === 0 && (
          <p className="news-feed-message">Son 7 günde bu konuda haber bulunamadı. Daha geniş arama için Google Haberler’i açabilirsiniz.</p>
        )}
        {visibleItems.length > 0 && (
          <ol className="news-article-list">
            {visibleItems.map((item, index) => (
              <li className="news-article" key={`${item.url}-${index}`}>
                <div className="news-article-copy">
                  <a className="news-article-link" href={item.url} target="_blank" rel="noopener noreferrer">
                    {item.title}
                  </a>
                  <div className="news-article-meta">
                    <span>{item.source}</span>
                    <span>{item.locale}</span>
                    <time dateTime={item.publishedAt}>{formatPublishedAt(item.publishedAt)}</time>
                  </div>
                </div>
                <span className={`news-category-label news-category-${item.category}`}>
                  {item.category === 'trail' ? 'Patika' : 'Yol'}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  )
}
