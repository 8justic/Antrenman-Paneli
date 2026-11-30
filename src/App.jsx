import React, { useCallback, useEffect, useState } from 'react'
import Dashboard from './components/Dashboard'
import ConnectionScreen from './components/ConnectionScreen'
import SettingsDialog from './components/SettingsDialog'
import { getDashboardData, getSettings } from './services/intervalsApi'
import { normalizeActivities, normalizeFitnessRows, normalizeWellnessRows } from './utils/trainingAnalysis'
import './design-tokens.css'
import './App.css'

const initialData = { fitnessData: [], activitiesData: [], wellnessData: [], athleteProfile: {}, fetchedAt: null }
const shareableDashboard = window.__SHAREABLE_DASHBOARD__ === true

export default function App() {
  const [data, setData] = useState(initialData)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [booting, setBooting] = useState(true)
  const [settings, setSettings] = useState(null)
  const [settingsError, setSettingsError] = useState('')
  const [needsSetup, setNeedsSetup] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  const fetchData = useCallback(async signal => {
    setLoading(true)
    setError('')
    try {
      const response = await getDashboardData(signal)
      setData({
        fitnessData: normalizeFitnessRows(response.fitness),
        activitiesData: normalizeActivities(response.activities),
        wellnessData: normalizeWellnessRows(response.wellness),
        athleteProfile: response.athlete || {},
        fetchedAt: response.fetchedAt,
      })
    } catch (requestError) {
      if (requestError.name === 'AbortError') return
      setError(requestError.message || 'Veriler alınamadı.')
      if (requestError.status === 401 || requestError.code === 'AUTH_FAILED' || requestError.code === 'NOT_CONFIGURED') {
        setNeedsSetup(true)
        setSettingsOpen(false)
      }
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    if (shareableDashboard) {
      setSettings({ configured: false, athleteId: '', source: 'memory', encrypted: false })
      setNeedsSetup(true)
      setBooting(false)
      setLoading(false)
      return () => controller.abort()
    }

    async function boot() {
      setBooting(true)
      setSettingsError('')
      try {
        const info = await getSettings(controller.signal)
        if (controller.signal.aborted) return
        setSettings(info)
        setBooting(false)
        if (info.configured) {
          await fetchData(controller.signal)
        } else {
          setLoading(false)
          setNeedsSetup(true)
        }
      } catch (requestError) {
        if (requestError.name === 'AbortError') return
        setBooting(false)
        setLoading(false)
        setSettingsError(requestError.message || 'Bağlantı ayarları okunamadı.')
      }
    }

    boot()
    return () => controller.abort()
  }, [fetchData, reloadKey])

  const refresh = () => fetchData()

  function handleConnected(info) {
    setSettings(info)
    setNeedsSetup(false)
    setSettingsOpen(false)
    setError('')
    fetchData()
  }

  function handleDisconnected() {
    setData(initialData)
    setSettings({ configured: false, athleteId: '', source: '', encrypted: false })
    setSettingsOpen(false)
    setNeedsSetup(true)
    setError('')
    setLoading(false)
  }

  if (booting) {
    return (
      <main className="app-shell">
        <div className="app-message" role="status" aria-live="polite">
          <span className="loading-mark" aria-hidden="true" />
          <h1>Panel hazırlanıyor</h1>
          <p>Bağlantı ayarları okunuyor…</p>
        </div>
      </main>
    )
  }

  if (settingsError) {
    return (
      <main className="app-shell">
        <div className="app-message error-message" role="alert">
          <span className="eyebrow">YEREL SUNUCU</span>
          <h1>Ayarlar okunamadı</h1>
          <p>{settingsError}</p>
          <button className="primary-button" onClick={() => setReloadKey(value => value + 1)}>Yeniden dene</button>
        </div>
      </main>
    )
  }

  if (needsSetup) {
    return (
      <main className="app-shell">
        <ConnectionScreen initialError={error} shareableMode={shareableDashboard} onConnected={handleConnected} />
      </main>
    )
  }

  return (
    <main className="app-shell">
      {loading && !data.fetchedAt ? (
        <div className="app-message" role="status" aria-live="polite">
          <span className="loading-mark" aria-hidden="true" />
          <h1>Panel hazırlanıyor</h1>
          <p>Intervals.icu verileriniz alınıyor…</p>
        </div>
      ) : error && !data.fetchedAt ? (
        <div className="app-message error-message" role="alert">
          <span className="eyebrow">BAĞLANTI SORUNU</span>
          <h1>Veriler yüklenemedi</h1>
          <p>{error}</p>
          <div className="app-message-actions">
            <button className="primary-button" onClick={refresh}>Yeniden dene</button>
            <button className="toggle-button" onClick={() => setSettingsOpen(true)}>Bağlantı ayarları</button>
          </div>
        </div>
      ) : (
        <>
          {error && <div className="inline-error" role="alert">Yenileme başarısız: {error}</div>}
          <Dashboard
            fitnessData={data.fitnessData}
            activitiesData={data.activitiesData}
            wellnessData={data.wellnessData}
            athleteProfile={data.athleteProfile}
            fetchedAt={data.fetchedAt}
            loading={loading}
            shareableMode={shareableDashboard}
            onRefresh={refresh}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        </>
      )}

      {settingsOpen && (
        <SettingsDialog
          info={settings}
          shareableMode={shareableDashboard}
          onClose={() => setSettingsOpen(false)}
          onSaved={handleConnected}
          onDisconnected={handleDisconnected}
        />
      )}
    </main>
  )
}