import React, { useMemo } from 'react'
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { buildWatchDashboard, WATCH_METRIC_DEFINITIONS } from '../utils/watchModel'
import { formatDuration, formatPace } from '../utils/trainingAnalysis'

const METRIC_BY_ID = Object.fromEntries(WATCH_METRIC_DEFINITIONS.map(definition => [definition.id, definition]))

const KPI_METRICS = [
  { id: 'sleep', label: 'Son uyku' },
  { id: 'sleepScore', label: 'Uyku skoru' },
  { id: 'sleepQuality', label: 'Uyku kalitesi' },
  { id: 'hrv', label: 'HRV' },
  { id: 'restingHr', label: 'Dinlenik nabız' },
  { id: 'spo2', label: 'SpO₂' },
  { id: 'steps', label: 'Adım' },
  { id: 'vo2max', label: 'VO₂max' },
]

const chartTooltipStyle = {
  background: 'var(--surface-2)',
  border: '1px solid var(--border)',
  fontSize: '12px',
  borderRadius: '6px',
  color: 'var(--text-primary)',
}

export default function WatchDashboard({ wellnessData, activitiesData, athleteName = '' }) {
  const watch = useMemo(
    () => buildWatchDashboard({ wellnessData, activitiesData }),
    [wellnessData, activitiesData],
  )
  const watchDevice = watch.sync.watchDevices[0] || watch.sync.devices[0] || 'Cihaz bilgisi yok'
  const lastSync = watch.sync.latestWellnessUpdatedAt || watch.sync.latestWellnessDate

  return (
    <section className="watch-shell" aria-labelledby="watch-dashboard-title">
      <div className="watch-hero">
        <div>
          <span className="watch-eyebrow">SAAT VERİSİ · KİŞİSEL PANO</span>
          <h2 id="watch-dashboard-title">{athleteName ? `${athleteName} · saat panosu` : 'Saat panosu'}</h2>
          <p className="watch-hero-subtitle">
            {watchDevice}
            {lastSync ? ` · son senkron ${formatDateTime(lastSync)}` : ' · senkron bilgisi yok'}
          </p>
          <p className="watch-hero-summary">{watch.summary}</p>
        </div>
        <div className="watch-hero-badges">
          <span>{watch.coverage.wellness.days}/{watch.coverage.wellness.total} gün saat verisi</span>
          <span>{watch.recentActivities.length} son etkinlik</span>
        </div>
      </div>

      <div className="watch-kpis">
        {KPI_METRICS.map(({ id, label }) => {
          const definition = METRIC_BY_ID[id]
          const baseline = watch.baselines[id]
          const snapshot = watch.snapshot[id]
          const status = getBaselineStatus(baseline, definition)
          return (
            <article key={id} className={`watch-kpi ${status}`}>
              <div className="watch-kpi-heading">
                <span className="watch-kpi-label">{label}</span>
                <span className={`watch-kpi-status ${status}`}>{statusLabel(status)}</span>
              </div>
              <p className="watch-kpi-value">
                {snapshot ? formatNumber(snapshot.value, definition.decimals) : '—'}
                <span>{definition.unit}</span>
              </p>
              <p className="watch-kpi-detail">
                {baseline?.baselineMean !== null && baseline?.baselineMean !== undefined
                  ? `7g ${formatNumber(baseline.currentMean, definition.decimals)} ${definition.unit} · taban ${formatNumber(baseline.baselineMean, definition.decimals)} ${definition.unit}`
                  : 'Kişisel taban için yeterli veri yok'}
              </p>
              <p className="watch-kpi-meta">
                {snapshot ? `Son ölçüm: ${formatShortDate(snapshot.date)}` : 'Kayıt bulunamadı'}
              </p>
            </article>
          )
        })}
      </div>

      <div className="watch-grid">
        <ChartPanel title="Uyku süresi ve skoru" meta={`${watch.dailyTrend.length} gün`}>
          <SleepChart data={watch.dailyTrend} />
        </ChartPanel>
        <ChartPanel title="HRV ve dinlenik nabız" meta="Son 30 gün">
          <RecoveryChart data={watch.dailyTrend} />
        </ChartPanel>
        <ChartPanel title="SpO₂ ve günlük adım" meta="Son 30 gün">
          <Spo2StepsChart data={watch.dailyTrend} />
        </ChartPanel>
        <ChartPanel title="Antrenman yükü ve mesafe" meta="Son 30 gün">
          <LoadChart data={watch.dailyTrend} />
        </ChartPanel>
      </div>

      <section className="watch-panel">
        <div className="watch-panel-heading">
          <h3>Saat sinyalleri</h3>
          <span>Kişisel 7/28 günlük taban karşılaştırması</span>
        </div>
        <div className="watch-signals">
          {watch.signals.map(signal => (
            <article key={signal.id} className={`watch-signal ${signal.status}`}>
              <div className="watch-signal-heading">
                <strong>{signal.label}</strong>
                <span className={`watch-signal-status ${signal.status}`}>{signal.statusLabel}</span>
              </div>
              <p className="watch-signal-value">{signal.valueLabel}</p>
              <p className="watch-signal-baseline">{signal.baselineLabel}</p>
              <p className="watch-signal-detail">{signal.detail}</p>
              {signal.note && <p className="watch-signal-note">{signal.note}</p>}
            </article>
          ))}
        </div>
      </section>

      <div className="watch-grid">
        <CoveragePanel coverage={watch.coverage} />
        <DevicePanel sync={watch.sync} />
      </div>

      <section className="watch-panel">
        <div className="watch-panel-heading">
          <h3>Son antrenmanlar</h3>
          <span>İlk {watch.recentActivities.length} kayıt</span>
        </div>
        {watch.recentActivities.length ? (
          <div className="watch-table-scroll">
            <table className="watch-table">
              <thead>
                <tr>
                  <th>Tarih</th>
                  <th>Etkinlik</th>
                  <th>Mesafe</th>
                  <th>Süre</th>
                  <th>Pace</th>
                  <th>Nabız</th>
                  <th>Kadans</th>
                  <th>Tırmanış</th>
                  <th>Yük</th>
                  <th>Cihaz</th>
                </tr>
              </thead>
              <tbody>
                {watch.recentActivities.map(activity => (
                  <tr key={activity.id}>
                    <td>{formatShortDate(activity.date)}</td>
                    <td>
                      <strong>{activity.name}</strong>
                      <span>{activity.type}</span>
                    </td>
                    <td>{activity.distanceKm !== null ? `${formatNumber(activity.distanceKm, 2)} km` : '—'}</td>
                    <td>{activity.durationSeconds !== null ? formatDuration(activity.durationSeconds) : '—'}</td>
                    <td>{activity.paceSeconds !== null ? formatPace(activity.paceSeconds) : '—'}</td>
                    <td>
                      {activity.averageHeartRate !== null
                        ? `${formatNumber(activity.averageHeartRate, 0)}${activity.maxHeartRate !== null ? ` / ${formatNumber(activity.maxHeartRate, 0)}` : ''}`
                        : '—'}
                    </td>
                    <td>{activity.cadence !== null ? formatNumber(activity.cadence, 0) : '—'}</td>
                    <td>{activity.elevationGain !== null ? `${formatNumber(activity.elevationGain, 0)} m` : '—'}</td>
                    <td>{activity.load !== null ? formatNumber(activity.load, 0) : '—'}</td>
                    <td>{activity.device || activity.source || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="empty-state">Saat verisiyle eşleşen etkinlik kaydı bulunamadı.</p>}
      </section>

      <p className="watch-caveat">{watch.caveat}</p>
    </section>
  )
}

function ChartPanel({ title, meta, children }) {
  return (
    <section className="watch-panel watch-chart-panel">
      <div className="watch-panel-heading">
        <h3>{title}</h3>
        <span>{meta}</span>
      </div>
      {children}
    </section>
  )
}

function SleepChart({ data }) {
  const rows = data.filter(row => row.sleepHours !== null || row.sleepScore !== null)
  if (!rows.length) return <p className="empty-state">Uyku grafiği için veri yok.</p>

  return (
    <div className="watch-chart">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={rows} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="date" tickFormatter={formatShortDate} tick={{ fontSize: 10 }} stroke="var(--text-muted)" minTickGap={26} />
          <YAxis yAxisId="sleep" domain={[0, 12]} tick={{ fontSize: 10 }} stroke="var(--text-muted)" width={36} />
          <YAxis yAxisId="score" orientation="right" domain={[0, 100]} tick={{ fontSize: 10 }} stroke="var(--text-muted)" width={30} />
          <Tooltip contentStyle={chartTooltipStyle} labelFormatter={formatLongDate} />
          <Legend wrapperStyle={{ fontSize: '11px' }} />
          <Bar yAxisId="sleep" dataKey="sleepHours" name="Uyku (sa)" fill="var(--color-success)" radius={[3, 3, 0, 0]} />
          <Line yAxisId="score" type="monotone" connectNulls dataKey="sleepScore" name="Skor" stroke="var(--color-warning)" strokeWidth={2} dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

function RecoveryChart({ data }) {
  const rows = data.filter(row => row.hrv !== null || row.restingHr !== null)
  if (!rows.length) return <p className="empty-state">HRV ve dinlenik nabız grafiği için veri yok.</p>

  return (
    <div className="watch-chart">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={rows} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="date" tickFormatter={formatShortDate} tick={{ fontSize: 10 }} stroke="var(--text-muted)" minTickGap={26} />
          <YAxis yAxisId="hrv" tick={{ fontSize: 10 }} stroke="var(--text-muted)" width={36} />
          <YAxis yAxisId="rhr" orientation="right" tick={{ fontSize: 10 }} stroke="var(--text-muted)" width={30} />
          <Tooltip contentStyle={chartTooltipStyle} labelFormatter={formatLongDate} />
          <Legend wrapperStyle={{ fontSize: '11px' }} />
          <Line yAxisId="hrv" type="monotone" connectNulls dataKey="hrv" name="HRV (ms)" stroke="var(--color-primary)" strokeWidth={2} dot={false} />
          <Line yAxisId="rhr" type="monotone" connectNulls dataKey="restingHr" name="Dinlenik nabız" stroke="var(--color-danger)" strokeWidth={2} dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

function Spo2StepsChart({ data }) {
  const rows = data.filter(row => row.spo2 !== null || row.steps !== null)
  if (!rows.length) return <p className="empty-state">SpO₂ ve adım grafiği için veri yok.</p>

  return (
    <div className="watch-chart">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={rows} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="watchStepsFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--color-brand-600)" stopOpacity={0.25} />
              <stop offset="95%" stopColor="var(--color-brand-600)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="date" tickFormatter={formatShortDate} tick={{ fontSize: 10 }} stroke="var(--text-muted)" minTickGap={26} />
          <YAxis yAxisId="steps" tick={{ fontSize: 10 }} stroke="var(--text-muted)" width={36} />
          <YAxis yAxisId="spo2" orientation="right" domain={[85, 100]} tick={{ fontSize: 10 }} stroke="var(--text-muted)" width={30} />
          <Tooltip contentStyle={chartTooltipStyle} labelFormatter={formatLongDate} />
          <Legend wrapperStyle={{ fontSize: '11px' }} />
          <Area yAxisId="steps" type="monotone" connectNulls dataKey="steps" name="Adım" stroke="var(--color-brand-600)" strokeWidth={1.5} fill="url(#watchStepsFill)" />
          <Line yAxisId="spo2" type="monotone" connectNulls dataKey="spo2" name="SpO₂ (%)" stroke="var(--color-danger)" strokeWidth={2} dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

function LoadChart({ data }) {
  const rows = data.filter(row => row.load !== null || row.distanceKm !== null)
  if (!rows.length) return <p className="empty-state">Antrenman yükü grafiği için veri yok.</p>

  return (
    <div className="watch-chart">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={rows} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="date" tickFormatter={formatShortDate} tick={{ fontSize: 10 }} stroke="var(--text-muted)" minTickGap={26} />
          <YAxis yAxisId="load" tick={{ fontSize: 10 }} stroke="var(--text-muted)" width={36} />
          <YAxis yAxisId="distance" orientation="right" tick={{ fontSize: 10 }} stroke="var(--text-muted)" width={30} />
          <Tooltip contentStyle={chartTooltipStyle} labelFormatter={formatLongDate} />
          <Legend wrapperStyle={{ fontSize: '11px' }} />
          <Bar yAxisId="load" dataKey="load" name="Yük" fill="var(--color-success)" radius={[3, 3, 0, 0]} />
          <Line yAxisId="distance" type="monotone" connectNulls dataKey="distanceKm" name="Mesafe (km)" stroke="var(--color-warning)" strokeWidth={2} dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

function CoveragePanel({ coverage }) {
  return (
    <section className="watch-panel">
      <div className="watch-panel-heading">
        <h3>Saat verisi kapsamı</h3>
        <span>Son {coverage.windowDays} gün</span>
      </div>
      <p className="watch-panel-note">
        Kapsam yalnızca kaydın var olup olmadığını gösterir; ölçüm doğruluğu veya sağlık değerlendirmesi değildir.
      </p>
      <h4 className="watch-coverage-title">Wellness / saat</h4>
      <div className="watch-coverage-list">
        {coverage.wellness.metrics.map(metric => (
          <CoverageRow
            key={metric.id}
            label={metric.label}
            value={`${metric.days}/${metric.total} gün`}
            ratio={metric.ratio}
          />
        ))}
      </div>
      <h4 className="watch-coverage-title">Etkinlik telemetrisi · {coverage.activities.count} etkinlik</h4>
      {coverage.activities.count ? (
        <div className="watch-coverage-list">
          {coverage.activities.metrics.map(metric => (
            <CoverageRow
              key={metric.id}
              label={metric.label}
              value={`${metric.days}/${metric.total} etkinlik`}
              ratio={metric.ratio}
            />
          ))}
        </div>
      ) : <p className="empty-state">Son 28 günde etkinlik kaydı yok.</p>}
    </section>
  )
}

function CoverageRow({ label, value, ratio }) {
  const percent = Math.round((Number(ratio) || 0) * 100)
  const level = percent >= 70 ? 'good' : percent > 0 ? 'partial' : 'missing'
  return (
    <div className={`watch-coverage-row ${level}`}>
      <span className="watch-coverage-label">{label}</span>
      <span className="watch-coverage-value">{value}</span>
      <span className="watch-coverage-track" aria-hidden="true">
        <span style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} />
      </span>
    </div>
  )
}

function DevicePanel({ sync }) {
  const latestActivity = sync.latestActivity
  return (
    <section className="watch-panel">
      <div className="watch-panel-heading">
        <h3>Cihaz ve senkronizasyon</h3>
        <span>Intervals.icu kaynağı</span>
      </div>
      <dl className="watch-device-list">
        <div>
          <dt>Cihazlar</dt>
          <dd>{sync.devices.length ? sync.devices.join(', ') : 'Cihaz adı kayıtlı değil'}</dd>
        </div>
        <div>
          <dt>Kaynaklar</dt>
          <dd>{sync.sources.length ? sync.sources.join(', ') : 'Kaynak bilgisi yok'}</dd>
        </div>
        <div>
          <dt>Son aktivite</dt>
          <dd>
            {latestActivity
              ? `${latestActivity.name} · ${formatShortDate(latestActivity.date)}${latestActivity.device ? ` · ${latestActivity.device}` : ''}`
              : 'Etkinlik kaydı yok'}
          </dd>
        </div>
        <div>
          <dt>Son wellness</dt>
          <dd>
            {sync.latestWellnessDate
              ? `${formatLongDate(sync.latestWellnessDate)}${sync.daysSinceWellness !== null ? ` · ${sync.daysSinceWellness === 0 ? 'bugün' : `${sync.daysSinceWellness} gün önce`}` : ''}`
              : 'Wellness kaydı yok'}
          </dd>
        </div>
        <div>
          <dt>Son senkron</dt>
          <dd>{sync.latestWellnessUpdatedAt ? formatDateTime(sync.latestWellnessUpdatedAt) : sync.latestWellnessDate ? formatLongDate(sync.latestWellnessDate) : '—'}</dd>
        </div>
        <div>
          <dt>İzlenen saat</dt>
          <dd>{sync.watchDevices.length ? sync.watchDevices.join(', ') : 'Saat olarak tanınan cihaz yok'}</dd>
        </div>
      </dl>
      <p className="watch-panel-note">
        Intervals.icu yalnızca cihazın gönderdiği alanları aktarır. Gelişmiş koşu dinamiği veya uyku evreleri kaynakta yoksa panelde tahmin üretilmez.
      </p>
    </section>
  )
}

function getBaselineStatus(baseline, definition) {
  if (!baseline || baseline.status === 'insufficient') return 'insufficient'
  if (baseline.status === 'in-range') return 'good'
  if (definition.higherIsBetter) return baseline.status === 'below' ? 'watch' : 'good'
  return baseline.status === 'above' ? 'watch' : 'good'
}

function statusLabel(status) {
  if (status === 'good') return 'Dengeli'
  if (status === 'watch') return 'İzle'
  return 'Yetersiz'
}

function formatNumber(value, decimals = 0) {
  if (value === null || value === undefined || value === '') return '—'
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return '—'
  return numeric.toLocaleString('tr-TR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}

function formatShortDate(value) {
  if (!value || Number.isNaN(new Date(`${value}T00:00:00`).valueOf())) return '—'
  return new Date(`${value}T00:00:00`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })
}

function formatLongDate(value) {
  if (!value || Number.isNaN(new Date(`${value}T00:00:00`).valueOf())) return '—'
  return new Date(`${value}T00:00:00`).toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function formatDateTime(value) {
  if (!value || Number.isNaN(new Date(value).valueOf())) return '—'
  return new Date(value).toLocaleString('tr-TR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}