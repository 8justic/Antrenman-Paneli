import React, { useEffect, useMemo, useState, useCallback, Suspense, lazy } from 'react'
import FitnessChart from './FitnessChart'
import MetricsCard from './MetricsCard'
import RecordTable from './RecordTable'
import ActivityCoachDetails from './ActivityCoachDetails'
import WellnessMetricsDetails from './WellnessMetricsDetails'
import ReadinessDialog from './ReadinessDialog'
import WatchDashboard from './WatchDashboard'
import RaceCalendar from './RaceCalendar'
import ActivityFileUpload from './ActivityFileUpload'
import ActivityAnalysisView from './ActivityAnalysisView'
import { analyzeActivity } from '../utils/activityFileAnalyzer'
import ProviderBadge from './ProviderBadge.jsx'
import ProviderDropdown from './ProviderDropdown.jsx'
import SyncButton from './SyncButton.jsx'
import ProviderManager from './ProviderManager.jsx'
import WeeklySummaryDialog from './WeeklySummaryDialog'
import TrainingDistribution from './TrainingDistribution'
import ViolinPlot from './ViolinPlot'
import ActivityHeatmap from './ActivityHeatmap'
import CoachNotes from './CoachNotes'
import RacePredictions from './RacePredictions'
import NewsFeed from './NewsFeed'
import WeatherForecast from './WeatherForecast'
import ShoesView from './ShoesView'
import { ACTIVITY_TAG_STORAGE_KEY, getActivityTagKey, parseActivityTags } from '../utils/activityTags'
import { getActivityIntervals } from '../services/intervalsApi'
import { RACE_TYPE_STORAGE_KEY, parseRaceTypes } from '../utils/raceClassification'
import { downloadShareableDashboard } from '../utils/offlineSnapshot'
import { buildDataQuality } from '../utils/dataQuality'
import { buildHrvBaseline } from '../utils/hrvModel'
import { buildLoadModel, projectFutureLoad } from '../utils/loadModel'
import { buildReadinessSummary } from '../utils/readinessModel'
import { buildSleepBaseline } from '../utils/sleepModel'
import {
  filterFitnessHistory,
  formatDistance,
  formatDuration,
  formatMetricValue,
  getFitnessMetricsForDate,
  getLatestFitnessMetrics,
  formatPace,
} from '../utils/trainingAnalysis'
import {
  formatRecordValue,
  getFitnessTrendInsight,
  getWeeklyActivityInsight,
} from '../utils/dashboardView'
import {
  filterActivitiesInRange,
  filterWellnessInRange,
  formatSummaryDate,
  getDefaultSummaryRange,
  openWeeklySummaryPrint,
  resolveSummaryRange,
} from '../utils/weeklySummary'
import '../App.css'

const labEnabled = import.meta.env.VITE_LAB_MODE !== 'false'

export default function Dashboard({ 
  fitnessData, 
  activitiesData, 
  wellnessData, 
  athleteProfile, 
  fetchedAt, 
  loading, 
  shareableMode = false, 
  onRefresh, 
  onOpenSettings = () => {},
  authService,
}) {
  const [activeTab, setActiveTab] = useState('overview')
  const [activityTags, setActivityTags] = useState({})
  const [activityTagError, setActivityTagError] = useState('')
  const [raceTypes, setRaceTypes] = useState({})
  const [raceTypeError, setRaceTypeError] = useState('')
  const [activityIntervalDetails, setActivityIntervalDetails] = useState({})
  const [showProviderManager, setShowProviderManager] = useState(false)
  const [connectedProviders, setConnectedProviders] = useState([])
  const [activeProvider, setActiveProvider] = useState(null)
  const [lastSync, setLastSync] = useState(null)
  const [isSyncing, setIsSyncing] = useState(false)
  const [rateLimited, setRateLimited] = useState(false)
  const [rateLimitReset, setRateLimitReset] = useState(null)
  const [weeklyDialogOpen, setWeeklyDialogOpen] = useState(false)
  const [weeklyAthleteNote, setWeeklyAthleteNote] = useState('')
  const [weeklyRangeStart, setWeeklyRangeStart] = useState('')
  const [weeklyRangeEnd, setWeeklyRangeEnd] = useState('')
  const [weeklySummaryError, setWeeklySummaryError] = useState('')
  const [readinessDialogOpen, setReadinessDialogOpen] = useState(false)
  const [uploadedFiles, setUploadedFiles] = useState([])
  const [selectedActivity, setSelectedActivity] = useState(null)

  useEffect(() => {
    try {
      setActivityTags(parseActivityTags(window.localStorage.getItem(ACTIVITY_TAG_STORAGE_KEY)))
    } catch (error) {
      console.error('Etkinlik etiketleri tarayıcıdan okunamadı.', error)
      setActivityTagError('Etkinlik etiketleri tarayıcıdan okunamadı; yeni seçimler bu cihazda saklanamayabilir.')
    }
  }, [])

  useEffect(() => {
    try {
      setRaceTypes(parseRaceTypes(window.localStorage.getItem(RACE_TYPE_STORAGE_KEY)))
    } catch (error) {
      console.error('Yarış sınıflandırmaları tarayıcıdan okunamadı.', error)
      setRaceTypeError('Yarış sınıflandırmaları okunamadı; yeni seçimler bu cihazda saklanamayabilir.')
    }
  }, [])

  useEffect(() => {
    if (!authService) return
    const unsubscribe = authService.onAuthChange(() => {
      authService.getActiveProvider().then(setActiveProvider)
      authService.store.info().then(info => {
        setConnectedProviders(Object.keys(info.providers))
      })
    })
    return unsubscribe
  }, [authService])

  async function handleSync() {
    if (!authService) return
    setIsSyncing(true)
    try {
      await authService.syncActiveProvider()
    } catch (error) {
      if (error.message?.includes('rate limit') || error.message?.includes('429')) {
        setRateLimited(true)
        setRateLimitReset(Date.now() + 60000)
      }
    } finally {
      setIsSyncing(false)
      const info = await authService.store.info()
      setLastSync(info.lastSync[info.activeProvider] || null)
    }
  }

  function handleSwitchProvider(provider) {
    if (!authService) return
    authService.setActiveProvider(provider)
    setActiveProvider(provider)
  }

  function openWeeklySummaryDialog() {
    const defaults = getDefaultSummaryRange()
    setWeeklyRangeStart(defaults.startKey)
    setWeeklyRangeEnd(defaults.endKey)
    setWeeklySummaryError('')
    setWeeklyDialogOpen(true)
  }

  function resetWeeklySummaryRange() {
    const defaults = getDefaultSummaryRange()
    setWeeklyRangeStart(defaults.startKey)
    setWeeklyRangeEnd(defaults.endKey)
    setWeeklySummaryError('')
  }

  function handleWeeklySummaryPrint() {
    const range = resolveSummaryRange({ rangeStart: weeklyRangeStart, rangeEnd: weeklyRangeEnd })
    if (range.error) {
      setWeeklySummaryError(range.error)
      return
    }

    const opened = openWeeklySummaryPrint({
      activities: activitiesData,
      wellness: wellnessData,
      athleteNote: weeklyAthleteNote,
      loadSummary: rangeLoadSummary,
      rangeStart: range.startKey,
      rangeEnd: range.endKey,
    })
    if (!opened) {
      setWeeklySummaryError('Tarayıcı yeni pencereyi engelledi. Yazdırma raporu için açılır pencerelere izin verin.')
      return
    }
    setWeeklyDialogOpen(false)
  }

  function updateActivityTag(activity, tag) {
    const key = getActivityTagKey(activity)
    const nextTags = { ...activityTags }
    if (tag) nextTags[key] = tag
    else delete nextTags[key]
    setActivityTags(nextTags)

    try {
      window.localStorage.setItem(ACTIVITY_TAG_STORAGE_KEY, JSON.stringify(nextTags))
      setActivityTagError('')
    } catch (error) {
      console.error('Etkinlik etiketi tarayıcıya kaydedilemedi.', error)
      setActivityTagError('Etkinlik etiketi tarayıcıya kaydedilemedi.')
    }

    if (tag === 'interval') loadActivityIntervals(activity)
  }

  function updateRaceType(activity, raceType) {
    const key = getActivityTagKey(activity)
    const nextTypes = { ...raceTypes }
    if (raceType) nextTypes[key] = raceType
    else delete nextTypes[key]
    setRaceTypes(nextTypes)

    try {
      window.localStorage.setItem(RACE_TYPE_STORAGE_KEY, JSON.stringify(nextTypes))
      setRaceTypeError('')
    } catch (error) {
      console.error('Yarış sınıflandırması tarayıcıya kaydedilemedi.', error)
      setRaceTypeError('Yarış sınıflandırması tarayıcıya kaydedilemedi.')
    }
  }

  async function loadActivityIntervals(activity) {
    const key = getActivityTagKey(activity)
    if (activityIntervalDetails[key]?.status === 'loading' || activityIntervalDetails[key]?.status === 'loaded') return

    setActivityIntervalDetails(previous => ({ ...previous, [key]: { status: 'loading' } }))
    try {
      const data = await getActivityIntervals(activity.id)
      setActivityIntervalDetails(previous => ({ ...previous, [key]: { status: 'loaded', data } }))
    } catch (error) {
      console.error(`Etkinlik tur verileri alınamadı (${activity.id}).`, error)
      setActivityIntervalDetails(previous => ({
        ...previous,
        [key]: { status: 'error', message: error.message || 'Tur verileri alınamadı.' },
      }))
    }
  }

  async function exportShareableApp() {
    if (!window.confirm('İndirilecek dosya kişisel antrenman verisi veya API anahtarı içermez. Dosyayı alan kişiler kendi API anahtarlarını girmeli ve canlı veri için internete bağlanmalıdır. Uygulama indirilsin mi?')) return
    try {
      await downloadShareableDashboard()
    } catch (error) {
      console.error('Paylaşılabilir panel dosyası oluşturulamadı.', error)
      window.alert(error.message || 'Dosya oluşturulamadı. Tarayıcı indirme izinlerini kontrol edip tekrar deneyin.')
    }
  }

  const latestFitness = getLatestFitnessMetrics(fitnessData)
  const fitnessHistory = useMemo(() => filterFitnessHistory(fitnessData), [fitnessData])
  const weeklyRange = useMemo(
    () => resolveSummaryRange({ rangeStart: weeklyRangeStart, rangeEnd: weeklyRangeEnd }),
    [weeklyRangeStart, weeklyRangeEnd],
  )
  const rangeActivities = useMemo(
    () => filterActivitiesInRange(activitiesData, weeklyRange),
    [activitiesData, weeklyRange],
  )
  const rangeWellness = useMemo(
    () => filterWellnessInRange(wellnessData, weeklyRange),
    [wellnessData, weeklyRange],
  )
  const rangeLoadSummary = useMemo(
    () => getFitnessMetricsForDate(fitnessData, weeklyRange.endKey),
    [fitnessData, weeklyRange.endKey],
  )
  const rangeLabel = weeklyRange.error
    ? ''
    : `${formatSummaryDate(weeklyRange.startKey)} – ${formatSummaryDate(weeklyRange.endKey)}`
  const latestWellness = wellnessData[0] || {}
  const loadModel = useMemo(() => buildLoadModel(activitiesData, fitnessData), [activitiesData, fitnessData])
  const hrvBaseline = useMemo(() => buildHrvBaseline(wellnessData), [wellnessData])
  const sleepBaseline = useMemo(() => buildSleepBaseline(wellnessData), [wellnessData])
  const dataQuality = useMemo(
    () => buildDataQuality({ activities: activitiesData, fitnessData, wellnessData }),
    [activitiesData, fitnessData, wellnessData],
  )
  const readiness = useMemo(
    () => buildReadinessSummary({ load: loadModel, hrv: hrvBaseline, sleep: sleepBaseline, dataQuality }),
    [loadModel, hrvBaseline, sleepBaseline, dataQuality],
  )
  const recentVo2 = [...fitnessData].reverse().find(row => row.vo2max != null)?.vo2max
  const metricCtl = latestFitness.ctl ?? latestWellness.ctl
  const metricAtl = latestFitness.atl ?? latestWellness.atl
  const metricTsb = latestFitness.tsb ?? latestWellness.tsb ?? (
    metricCtl != null && metricAtl != null ? Number(metricCtl) - Number(metricAtl) : null
  )
  const fitnessTrend = getFitnessTrendInsight(fitnessData)

  // Load model projections
  const loadProjections = useMemo(
    () => projectFutureLoad(loadModel, 14, 0),
    [loadModel]
  )

  const metrics = [
    { label: 'Fitness', value: formatMetricValue(metricCtl), unit: 'CTL', color: '#16a34a' },
    { label: 'Antrenman yükü', value: formatMetricValue(metricAtl), unit: 'ATL', color: '#ea580c' },
    { label: 'Form dengesi', value: formatMetricValue(metricTsb), unit: 'TSB', color: '#2563eb' },
    { label: 'VO₂max', value: formatMetricValue(recentVo2 ?? latestWellness.vo2max), unit: 'ml/kg/dk', color: '#8b5cf6' },
    { label: 'Dinlenik nabız', value: formatMetricValue(latestWellness.resting_hr ?? latestWellness.restingHR), unit: 'bpm', color: '#ec4899' },
    { label: 'HRV', value: formatMetricValue(latestWellness.hrv ?? latestWellness.hrvSDNN), unit: 'ms', color: '#8b5cf6' },
  ]

  const tabGroups = [
    {
      id: 'overview',
      label: 'Genel bakış',
      tabs: [
        { id: 'overview', label: 'Özet' },
        { id: 'ai-coach', label: '🤖 AI Koç' },
      ],
    },
    {
      id: 'training',
      label: 'Antrenman verileri',
      tabs: [
        { id: 'heatmap', label: 'Isı Haritası' },
        { id: 'predictions', label: 'Yarış Tahminleri' },
        { id: 'watch', label: 'Akıllı Saat' },
        { id: 'distribution', label: 'Dağılım' },
        { id: 'activities', label: 'Etkinlikler', count: activitiesData.length },
        { id: 'shoes', label: 'Ayakkabılar' },
        { id: 'fitness', label: 'Fitness', count: fitnessHistory.length },
        { id: 'wellness', label: 'Wellness', count: wellnessData.length },
        { id: 'local-files', label: 'Yerel Dosyalar', count: uploadedFiles.length },
      ],
    },
    {
      id: 'calendar-news',
      label: 'Takvim ve haberler',
      tabs: [
        { id: 'news', label: 'Haberler' },
        { id: 'calendar', label: 'Takvim' },
        { id: 'weather', label: 'Hava durumu' },
      ],
    },
  ]
  const activityColumns = [
    {
      key: 'start_date_local',
      label: 'Tarih',
      render: activity => formatDate(activity.start_date_local || activity.start_date || activity.date),
    },
    { key: 'name', label: 'Etkinlik', render: activity => formatRecordValue(activity.name ?? activity.type) },
    { key: 'type', label: 'Tür', render: activity => formatRecordValue(activity.type ?? activity.sport) },
    { key: 'distance', label: 'Mesafe', render: activity => `${formatDistance(activity.distance)} km` },
    { key: 'moving_time', label: 'Süre', render: activity => formatDuration(activity.moving_time) },
    {
      key: 'pace',
      label: 'Pace',
      render: activity => formatActivityPace(activity, formatPace),
    },
    {
      key: 'average_heartrate',
      label: 'Ort. nabız',
      render: activity => formatRecordValue(activity.average_heartrate),
    },
    {
      key: 'icu_training_load',
      label: 'Yük',
      render: activity => formatRecordValue(activity.icu_training_load ?? activity.training_load),
    },
  ]
  const fitnessColumns = [
    { key: 'date', label: 'Tarih' },
    { key: 'ctl', label: 'CTL' },
    { key: 'atl', label: 'ATL' },
    { key: 'tsb', label: 'TSB' },
    { key: 'vo2max', label: 'VO₂max' },
  ]
  const wellnessColumns = [
    { key: 'date', label: 'Tarih', render: row => formatDate(row.date || row.id) },
    {
      key: 'resting_hr',
      label: 'Dinlenik nabız',
      render: row => formatRecordValue(row.resting_hr ?? row.restingHR),
    },
    { key: 'hrv', label: 'HRV', render: row => formatRecordValue(row.hrv ?? row.hrvSDNN) },
    {
      key: 'sleep_score',
      label: 'Uyku skoru',
      render: row => formatRecordValue(row.sleep_score ?? row.sleepScore),
    },
    { key: 'steps', label: 'Adım', render: row => formatRecordValue(row.steps) },
  ]

  return (
    <div className="app-shell">
      <main className="app-main">
        <div className="dashboard-container">
          <header className="dashboard-header">
            <div className="brand-block">
              <h1 className="dashboard-title">Antrenman Paneli</h1>
              <p className="dashboard-subtitle">{athleteProfile.name || 'Sporcu'}</p>
            </div>
            <div className="header-actions">
              <span className="sync-indicator" aria-live="polite">
                <span className={loading ? 'sync-dot syncing' : 'sync-dot'} aria-hidden="true" />
                {loading ? 'Yenileniyor' : fetchedAt ? `Güncelleme ${formatTime(fetchedAt)}` : 'Canlı veri'}
              </span>
              {!shareableMode && activeProvider && (
                <React.Fragment>
                  <ProviderBadge provider={activeProvider} />
                  <ProviderDropdown
                    connectedProviders={connectedProviders}
                    activeProvider={activeProvider}
                    onSwitchProvider={handleSwitchProvider}
                  />
                  <SyncButton
                    onSync={handleSync}
                    isSyncing={isSyncing}
                    lastSync={lastSync}
                    rateLimited={rateLimited}
                    rateLimitReset={rateLimitReset}
                  />
                </React.Fragment>
              )}
              {readiness && (
                <button
                  type="button"
                  className="btn btn-ghost hekim-not-button"
                  onClick={() => setReadinessDialogOpen(true)}
                  aria-haspopup="dialog"
                  title="Spor hekimi değerlendirme notu"
                >
                  <span className={`status-dot ${readiness.status}`} aria-hidden="true" />
                  Spor hekimi notu
                </button>
              )}
              {labEnabled && (
                <a className="header-link" href="#/lab">Lab</a>
              )}
              <button type="button" onClick={onOpenSettings} className="btn btn-secondary">
                Ayarlar
              </button>
              {!shareableMode && (
                <button type="button" onClick={exportShareableApp} className="btn btn-ghost">
                  Paylaşılabilir uygulamayı indir
                </button>
              )}
              <button type="button" onClick={onRefresh} className="btn btn-secondary" disabled={loading}>
                {loading ? 'Yenileniyor…' : 'Yenile'}
              </button>
              {!shareableMode && authService && (
                <button type="button" onClick={() => setShowProviderManager(true)} className="btn btn-ghost">
                  ⚙ Hesaplar
                </button>
              )}
            </div>
          </header>

          <nav className="tabs" aria-label="Veri kategorileri">
            {tabGroups.map(group => (
              <div key={group.id} className="tab-group" role="group" aria-label={group.label}>
                <span className="tab-group-label" aria-hidden="true">{group.label}</span>
                <div className="tab-group-items">
                  {group.tabs.map(tab => (
                    <button
                      key={tab.id}
                      type="button"
                      className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
                      aria-pressed={activeTab === tab.id}
                      onClick={() => setActiveTab(tab.id)}
                    >
                      {tab.label}{tab.count !== undefined && <span className="badge badge-gray">{tab.count}</span>}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </nav>

          <section className="dashboard-panel" aria-live="polite">
            {activeTab === 'overview' && (
              <>
                <div className="section-header">
                  <h2 className="section-title">Güncel Durum</h2>
                  <div className="heading-actions">
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={openWeeklySummaryDialog}
                    >
                      📊 Haftalık Özet
                    </button>
                  </div>
                </div>
                <div className="metrics-grid">
                  {metrics.map(metric => (
                    <div key={metric.label} className="metric-card">
                      <div className="metric-label">{metric.label}</div>
                      <div className="metric-value" style={{ color: metric.color }}>
                        {metric.value}
                        <span className="metric-unit">{metric.unit}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="fitness-verdict">
                  <span className={`verdict-dot verdict-${fitnessTrend.ctlDirection}`} aria-hidden="true" />
                  <span className="verdict-text">{fitnessTrend.verdict}</span>
                </div>

                <div className="summary-insights">
                  <p className="insight-fitness">{fitnessTrend.summary}</p>
                  <p className="insight-activity">{getWeeklyActivityInsight(activitiesData)}</p>
                </div>

                <FitnessChart data={fitnessData} activities={activitiesData} compact projections={loadProjections} />
              </>
            )}

            {activeTab === 'ai-coach' && (
              <div className="card">
                <div className="card-body">
                  <CoachNotes
                    weeklySummary={{
                      activityCount: activitiesData.length,
                      totalDuration: Math.round(activitiesData.reduce((sum, a) => sum + (a.moving_time || 0), 0) / 60),
                      totalTSS: Math.round(activitiesData.reduce((sum, a) => sum + (a.icu_training_load || 0), 0)),
                      avgSleep: latestWellness.sleep_hours,
                      avgHRV: latestWellness.hrv ?? latestWellness.hrvSDNN,
                      avgRHR: latestWellness.resting_hr ?? latestWellness.restingHR,
                    }}
                    loadModel={{
                      latest: { ctl: latestFitness.ctl, atl: latestFitness.atl, tsb: latestFitness.tsb },
                      rampRate: loadModel.rampRate,
                      projections: loadProjections?.projections,
                    }}
                    wellness={wellnessData}
                    raceCalendar={[]}
                    activities={activitiesData}
                  />
                </div>
              </div>
            )}

            {activeTab === 'heatmap' && (
              <div className="card">
                <div className="card-header">
                  <h2 className="section-title">📅 Yıllık Aktivite Isı Haritası</h2>
                  <span className="section-meta">{new Date().getFullYear()} yılı</span>
                </div>
                <div className="card-body">
                  <div className="heatmap-info-banner">
                    <div className="heatmap-info-icon">ℹ️</div>
                    <span>
                      Isı haritası, {new Date().getFullYear()} yılındaki {activitiesData.length} etkinliği günlük yüke göre renklendirir.
                      <br/>Renk açıktan koyuya doğru günlük antrenman yükünü (TSS) gösterir; koyu yeşil yüksek yük demektir.
                      <br/>Her hücreyi tıklayın: O günün TSS, süre, aktivite ve zona dağılımı detaylarını görürsünüz.
                    </span>
                  </div>
                  <ActivityHeatmap activities={activitiesData} />
                </div>
              </div>
            )}

            {activeTab === 'predictions' && (
              <RacePredictions activities={activitiesData} raceTypes={raceTypes} />
            )}

            {activeTab === 'news' && <NewsFeed shareableMode={shareableMode} />}

            {activeTab === 'watch' && (
              <WatchDashboard
                wellnessData={wellnessData}
                activitiesData={activitiesData}
                athleteName={athleteProfile.name}
              />
            )}

            {activeTab === 'calendar' && <RaceCalendar />}

            {activeTab === 'weather' && <WeatherForecast shareableMode={shareableMode} />}

            {activeTab === 'distribution' && (
              <TrainingDistribution
                activities={activitiesData}
                activityTags={activityTags}
                athleteName={athleteProfile.name}
              />
            )}

            {activeTab === 'activities' && (
              <div className="card">
                <div className="card-header">
                  <h2 className="section-title">Tüm etkinlikler</h2>
                  <span className="text-sm text-gray-500">{activitiesData.length} kayıt</span>
                </div>
                <div className="card-body p-0">
                  <RecordTable
                    records={activitiesData}
                    columns={activityColumns}
                    emptyMessage="Etkinlik kaydı bulunamadı."
                    detailsLabel="Koç notu"
                    detailsFullWidth
                    renderDetails={activity => (
                      <ActivityCoachDetails
                        activity={activity}
                        activities={activitiesData}
                        wellnessHistory={wellnessData}
                        selectedTag={activityTags[getActivityTagKey(activity)] || ''}
                        onTagChange={tag => updateActivityTag(activity, tag)}
                        raceType={raceTypes[getActivityTagKey(activity)] || ''}
                        onRaceTypeChange={raceType => updateRaceType(activity, raceType)}
                        intervalDetails={activityIntervalDetails[getActivityTagKey(activity)]}
                        onLoadIntervals={loadActivityIntervals}
                      />
                    )}
                  />
                </div>
                {activityTagError && <p className="mt-2 text-red-600 text-sm">{activityTagError}</p>}
                {raceTypeError && <p className="mt-2 text-red-600 text-sm">{raceTypeError}</p>}
              </div>
            )}

            {activeTab === 'shoes' && <ShoesView />}

            {activeTab === 'fitness' && (
              <div className="card">
                <div className="card-header">
                  <h2 className="section-title">Fitness geçmişi</h2>
                  <span className="section-meta">{fitnessHistory.length} kayıt · son 6 ay</span>
                </div>
                <div className="card-body">
                  <FitnessChart data={fitnessHistory} activities={activitiesData} projections={loadProjections} />
                </div>
                <div className="card-body p-0">
                  <RecordTable
                    records={[...fitnessHistory].reverse()}
                    columns={fitnessColumns}
                    emptyMessage="Son 6 ayda fitness kaydı bulunamadı."
                  />
                </div>
              </div>
            )}

            {activeTab === 'wellness' && (
              <div className="card">
                <div className="card-header">
                  <h2 className="section-title">Wellness geçmişi</h2>
                  <span className="section-meta">{wellnessData.length} kayıt</span>
                </div>
                <div className="card-body p-0">
                  <RecordTable
                    records={wellnessData}
                    columns={wellnessColumns}
                    emptyMessage="Wellness kaydı bulunamadı."
                    detailsLabel="Toparlanma ölçüleri"
                    renderDetails={wellness => <WellnessMetricsDetails wellness={wellness} />}
                  />
                </div>
              </div>
            )}

            {activeTab === 'local-files' && (
              <div className="card">
                <div className="card-header">
                  <h2 className="section-title">Yerel Aktivite Dosyaları</h2>
                  <span className="text-sm text-gray-500">{uploadedFiles.length} dosya · FIT / KML</span>
                </div>
                <div className="card-body p-0">
                  <ActivityFileUpload
                    onFileAnalyzed={analyzedFiles => {
                      setUploadedFiles(prev => [...prev, ...analyzedFiles])
                      if (analyzedFiles.length > 0) {
                        // Analyze the first file and attach metadata to activity
                        const analyzed = analyzedFiles[0]
                        if (analyzed?.session) {
                          const analysis = analyzeActivity(analyzed)
                          // Attach analysisMetadata to the activity object
                          analyzed.analysisMetadata = {
                            sport: analysis.metrics?.sport,
                            totalDistance: analysis.metrics?.totalDistance * 1000, // convert to meters
                            timerTime: analysis.metrics?.timerTime,
                            elapsedTime: analysis.metrics?.elapsedTime,
                            maxHeartRate: analysis.metrics?.maxHeartRate,
                            averageHeartRate: analysis.metrics?.averageHeartRate,
                            maxCadence: analysis.metrics?.maxCadence,
                            effectiveCadence: analysis.metrics?.effectiveCadence,
                            averagePaceSecondsPerKm: analysis.metrics?.averagePaceSecondsPerKm,
                            ascent: analysis.metrics?.ascent,
                            descent: analysis.metrics?.descent,
                            hasTimeData: analysis.metrics?.hasTimeData,
                            hasHeartRate: analysis.metrics?.hasHeartRate,
                            hasPower: analysis.metrics?.hasPower,
                            cadenceCoveragePercent: analysis.metrics?.cadenceCoveragePercent,
                          }
                        }
                        setSelectedActivity(analyzedFiles[0])
                      }
                    }}
                    acceptMultiple
                  />
                  {uploadedFiles.length > 0 && (
                    <div className="mt-6">
                      <h3 className="text-sm font-medium text-gray-700 mb-3">Aktivite Seçin</h3>
                      <div className="flex gap-2 overflow-x-auto pb-2">
                        {uploadedFiles.map((file, index) => (
                          <button
                            key={index}
                            type="button"
                            className={`btn btn-sm ${selectedActivity === file ? 'btn-primary' : 'btn-secondary'} whitespace-nowrap`}
                            onClick={() => setSelectedActivity(file)}
                          >
                            {file.source}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {selectedActivity && (
                    <ActivityAnalysisView activity={selectedActivity} />
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      </main>

      {weeklyDialogOpen && (
        <WeeklySummaryDialog
          athleteNote={weeklyAthleteNote}
          onAthleteNoteChange={setWeeklyAthleteNote}
          rangeStart={weeklyRangeStart}
          rangeEnd={weeklyRangeEnd}
          rangeDays={weeklyRange.days}
          rangeLabel={rangeLabel}
          rangeActivityCount={rangeActivities.length}
          rangeWellnessCount={rangeWellness.length}
          rangeError={weeklyRange.error || weeklySummaryError}
          error={weeklySummaryError}
          onRangeStartChange={setWeeklyRangeStart}
          onRangeEndChange={setWeeklyRangeEnd}
          onResetRange={resetWeeklySummaryRange}
          onPrint={handleWeeklySummaryPrint}
          onClose={() => setWeeklyDialogOpen(false)}
        />
      )}

      {readinessDialogOpen && readiness && (
        <ReadinessDialog
          open={readinessDialogOpen}
          readiness={readiness}
          onClose={() => setReadinessDialogOpen(false)}
        />
      )}

      {showProviderManager && (
        <ProviderManager
          onClose={() => setShowProviderManager(false)}
          authService={authService}
        />
      )}
    </div>
  )
}

function formatActivityPace(activity, formatPaceValue) {
  const sport = String(activity.type || activity.sport || activity.activity_type || '').toLocaleLowerCase()
  if (!/\b(run|running|treadmill|trail|course|koşu)\b/.test(sport)) return '—'

  const speed = Number(activity.average_speed)
  const distance = Number(activity.distance)
  const duration = Number(activity.moving_time ?? activity.elapsed_time)
  const secondsPerKm = Number.isFinite(speed) && speed > 0
    ? 1000 / speed
    : Number.isFinite(distance) && distance > 0 && Number.isFinite(duration) && duration > 0
      ? duration / (distance / 1000)
      : null
  return secondsPerKm === null ? '—' : formatPaceValue(secondsPerKm)
}

function formatDate(value) {
  if (!value || Number.isNaN(new Date(value).valueOf())) return '—'
  return new Date(value).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' })
}

function formatTime(value) {
  if (!value || Number.isNaN(new Date(value).valueOf())) return '—'
  return new Date(value).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
}