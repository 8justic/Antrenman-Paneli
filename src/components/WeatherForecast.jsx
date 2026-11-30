import React, { useCallback, useEffect, useState } from 'react'
import { getWeatherForecast } from '../services/intervalsApi'
import './WeatherForecast.css'

const DEFAULT_LOCATION_NOTE = 'Varsayılan konum kullanılıyor (İstanbul).'

function weatherIcon(code) {
  if (code === 0) return '☀️'
  if (code === 1 || code === 2) return '🌤️'
  if (code === 3) return '☁️'
  if (code === 45 || code === 48) return '🌫️'
  if (code >= 51 && code <= 57) return '🌦️'
  if (code >= 61 && code <= 67) return '🌧️'
  if (code >= 71 && code <= 77) return '❄️'
  if (code >= 80 && code <= 86) return '🌨️'
  if (code >= 95) return '⛈️'
  return '🌡️'
}

function formatDay(date) {
  const value = new Date(`${String(date).slice(0, 10)}T12:00:00`)
  if (!Number.isFinite(value.getTime())) return date
  return new Intl.DateTimeFormat('tr-TR', { weekday: 'short', day: 'numeric', month: 'short' }).format(value)
}

function formatNumber(value, suffix = '') {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—'
  return `${Math.round(Number(value))}${suffix}`
}

function formatFetchedAt(value) {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return '—'
  return new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

export default function WeatherForecast({ shareableMode = false }) {
  const [payload, setPayload] = useState(null)
  const [coords, setCoords] = useState(null)
  const [locationNote, setLocationNote] = useState(DEFAULT_LOCATION_NOTE)
  const [loading, setLoading] = useState(!shareableMode)
  const [error, setError] = useState('')

  const requestLocation = useCallback(() => {
    if (!navigator.geolocation?.getCurrentPosition) {
      setLocationNote('Bu tarayıcı konum desteklemiyor; varsayılan konum kullanılıyor.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      position => {
        setCoords({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        })
        setLocationNote('Tarayıcı konumu kullanılıyor.')
      },
      () => {
        setCoords(null)
        setLocationNote('Konum izni alınamadı; varsayılan konum kullanılıyor.')
      },
      { timeout: 8000, maximumAge: 10 * 60 * 1000 },
    )
  }, [])

  useEffect(() => {
    if (shareableMode) return undefined
    requestLocation()
    return undefined
  }, [requestLocation, shareableMode])

  const loadWeather = useCallback(async (refresh = false, signal) => {
    setLoading(true)
    setError('')
    try {
      const result = await getWeatherForecast({ ...(coords || {}), refresh, signal })
      setPayload(result)
    } catch (requestError) {
      if (requestError.name !== 'AbortError') {
        setError(requestError.message || 'Hava tahmini alınamadı. Yeniden deneyin.')
      }
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [coords])

  useEffect(() => {
    if (shareableMode) return undefined
    const controller = new AbortController()
    loadWeather(false, controller.signal)
    return () => controller.abort()
  }, [loadWeather, shareableMode])

  if (shareableMode) {
    return (
      <section className="card weather-forecast" aria-labelledby="weather-forecast-title">
        <header className="card-header weather-forecast-header">
          <div>
            <h2 className="section-title" id="weather-forecast-title">Hava durumu tahmini</h2>
            <p className="weather-forecast-summary">Paylaşılabilir sürüm çevrimdışı çalışır; hava tahmini kullanılamaz.</p>
          </div>
        </header>
      </section>
    )
  }

  return (
    <section className="card weather-forecast" aria-labelledby="weather-forecast-title">
      <header className="card-header weather-forecast-header">
        <div>
          <h2 className="section-title" id="weather-forecast-title">Hava durumu tahmini</h2>
          <p className="weather-forecast-summary">Open-Meteo · 5 günlük tahmin</p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => loadWeather(true)}
          disabled={loading}
        >
          {loading ? 'Yükleniyor…' : 'Tahmini yenile'}
        </button>
      </header>

      <div className="card-body">
        <div className="weather-forecast-toolbar">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={requestLocation}
            disabled={loading}
          >
            Konumumu kullan
          </button>
          <span className="weather-location-note">{locationNote}</span>
          {payload?.fetchedAt && (
            <span className="weather-updated-at">Son kontrol: {formatFetchedAt(payload.fetchedAt)}</span>
          )}
        </div>

        {error && (
          <p className="weather-forecast-message weather-forecast-error" role="alert">
            {error} {payload?.days?.length ? 'Önceki tahmin gösterilmeye devam ediyor.' : ''}
          </p>
        )}
        {loading && !payload && <p className="weather-forecast-message" role="status">Hava tahmini yükleniyor…</p>}
        {!loading && !error && !payload?.days?.length && (
          <p className="weather-forecast-message">Hava tahmini bulunamadı. Daha sonra yeniden deneyin.</p>
        )}

        {payload?.days?.length > 0 && (
          <ol className="weather-day-list">
            {payload.days.map(day => (
              <li className="weather-day" key={day.date}>
                <span className="weather-day-icon" aria-hidden="true">{weatherIcon(day.code)}</span>
                <div className="weather-day-copy">
                  <span className="weather-day-date">{formatDay(day.date)}</span>
                  <span className="weather-day-description">{day.description}</span>
                </div>
                <span className="weather-day-temperatures">
                  <strong>{formatNumber(day.temperatureMax, '°')}</strong>
                  <span>{formatNumber(day.temperatureMin, '°')}</span>
                </span>
                <span className="weather-day-meta">
                  Yağış {formatNumber(day.precipitationProbability, '%')} · Rüzgâr {formatNumber(day.windSpeedMax, ' km/sa')}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  )
}
