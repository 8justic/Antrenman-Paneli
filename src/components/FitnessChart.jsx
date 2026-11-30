import React, { useMemo } from 'react'
import {
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  ReferenceLine,
} from 'recharts'
import { filterFitnessHistory, toDateKey } from '../utils/trainingAnalysis.js'

const CHART_COLORS = {
  ctl: '#0ca30c',
  atl: '#fab219',
  tsb: '#3987e5',
  vo2max: '#e24b4a',
}

const METRIC_DESCRIPTIONS = {
  ctl: 'Kalıcı kondisyon (CTL): uzun dönemli antrenman yükünüzün ortalaması. Yüksek = daha iyi dayanıklılık tabanı.',
  atl: 'Kısa dönem yük (ATL): son 7 gündeki ortalama antrenman yoğunluğu.',
  tsb: 'Form dengesi (TSB = CTL − ATL). Negatif = yorgunluk riski, pozitif = toparlanmış.',
  vo2max: 'VO₂max: maksimum oksijen alım kapasitesi. Kondisyonunuzun genel göstergesi.',
}

const TOOLTIP_UNITS = {
  ctl: '',
  atl: '',
  tsb: '',
  vo2max: ' ml/kg/dk',
}

export default function FitnessChart({ data, activities = [], compact = false, projections = null }) {
  const historyRows = useMemo(() => filterFitnessHistory(data), [data])
  const fitnessRows = useMemo(
    () =>
      historyRows.filter(
        row => row.ctl !== null || row.atl !== null || row.tsb !== null || row.vo2max !== null
      ),
    [historyRows]
  )
  const ctlAtlRows = fitnessRows.filter(row => row.ctl !== null || row.atl !== null || row.tsb !== null)
  const vo2Rows = fitnessRows.filter(row => row.vo2max !== null)
  const mainHeight = compact ? 200 : 280
  const vo2Height = compact ? 150 : 200

  const activitiesByDate = useMemo(() => {
    const map = new Map()
    for (const activity of Array.isArray(activities) ? activities : []) {
      const key = toDateKey(activity?.start_date_local || activity?.start_date || activity?.date)
      if (!key) continue
      if (!map.has(key)) map.set(key, [])
      map.get(key).push(activity)
    }
    return map
  }, [activities])

  // Trend direction: compare last vs 7-days-ago CTL
  let trendDirection = 'stable'
  let trendText = 'Veri yetersiz'
  if (ctlAtlRows.length >= 2) {
    const latest = ctlAtlRows[ctlAtlRows.length - 1]
    const cutoffDate = new Date(new Date(latest.date).valueOf() - 7 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10)
    const baseline = [...ctlAtlRows]
      .reverse()
      .find(row => row.date && row.date <= cutoffDate && row.ctl !== null)
    if (baseline && latest.ctl !== null) {
      const delta = latest.ctl - baseline.ctl
      if (delta > 1) {
        trendDirection = 'improving'
        trendText = `Kondisyon iyileşiyor (+${delta.toFixed(1)})`
      } else if (delta < -1) {
        trendDirection = 'declining'
        trendText = `Kondisyon düşüyor (${delta.toFixed(1)})`
      } else {
        trendDirection = 'stable'
        trendText = 'Kondisyon stabil'
      }
    }
  }

  return (
    <section className={`chart-section ${compact ? 'compact' : ''}`}>
      <div className="section-heading">
        <h2 className="chart-title">Fitness eğilimi</h2>
        <div className="chart-heading-meta">
          <span className="section-meta">Son 6 ay</span>
          <span className={`trend-badge trend-${trendDirection}`} aria-hidden="true">
            {trendText}
          </span>
        </div>
      </div>

      {ctlAtlRows.length ? (
        <>
          <ResponsiveContainer width="100%" height={mainHeight}>
            <AreaChart data={ctlAtlRows}>
              <defs>
                <linearGradient id="colorCtl" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={CHART_COLORS.ctl} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={CHART_COLORS.ctl} stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorAtl" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={CHART_COLORS.atl} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={CHART_COLORS.atl} stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorCtlProj" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={CHART_COLORS.ctl} stopOpacity={0.15} />
                  <stop offset="95%" stopColor={CHART_COLORS.ctl} stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorAtlProj" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={CHART_COLORS.atl} stopOpacity={0.15} />
                  <stop offset="95%" stopColor={CHART_COLORS.atl} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="var(--text-muted)" minTickGap={28} />
              <YAxis tick={{ fontSize: 11 }} stroke="var(--text-muted)" domain={['auto', 'auto']} width={40} />
              <Tooltip
                content={<FitnessDayTooltip activitiesByDate={activitiesByDate} />}
                cursor={{ stroke: 'var(--border-strong)', strokeDasharray: '3 3' }}
              />
              <Legend
                verticalAlign="top"
                align="right"
                height={36}
                formatter={name => {
                  const map = { CTL: 'CTL (kalıcı)', ATL: 'ATL (kısa dönem)', TSB: 'TSB (form dengesi)', 'CTL (tahmin)': 'CTL (tahmin)', 'ATL (tahmin)': 'ATL (tahmin)' }
                  return map[name] || name
                }}
              />
              <Area type="monotone" dataKey="ctl" stroke={CHART_COLORS.ctl} strokeWidth={2} fill="url(#colorCtl)" name="CTL" />
              <Area type="monotone" dataKey="atl" stroke={CHART_COLORS.atl} strokeWidth={2} fill="url(#colorAtl)" name="ATL" />
              <Line type="monotone" dataKey="tsb" stroke={CHART_COLORS.tsb} strokeWidth={2} dot={false} name="TSB" />
              {projections?.projections?.length && (
                <>
                  <Line
                    type="monotone"
                    data={projections.projections.map(p => ({ date: p.date, ctl: p.ctl }))}
                    dataKey="ctl"
                    stroke={CHART_COLORS.ctl}
                    strokeWidth={1.5}
                    strokeDasharray="5 5"
                    dot={false}
                    name="CTL (tahmin)"
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    data={projections.projections.map(p => ({ date: p.date, atl: p.atl }))}
                    dataKey="atl"
                    stroke={CHART_COLORS.atl}
                    strokeWidth={1.5}
                    strokeDasharray="5 5"
                    dot={false}
                    name="ATL (tahmin)"
                    connectNulls
                  />
                  <ReferenceLine
                    x={projections.projections[0]?.date}
                    stroke="var(--text-muted)"
                    strokeWidth={1}
                    strokeDasharray="3 3"
                    label={{ value: 'Tahmin başlangıcı', position: 'top', fill: 'var(--text-muted)', fontSize: 10 }}
                  />
                </>
              )}
            </AreaChart>
          </ResponsiveContainer>

          <div className="chart-legend">
            <p style={{ color: CHART_COLORS.ctl, fontWeight: 600, margin: '0 0 2px 0', fontSize: '0.85rem' }}>
              CTL
            </p>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.75rem', margin: 0 }}>
              {METRIC_DESCRIPTIONS.ctl}
            </p>
            <p style={{ color: CHART_COLORS.atl, fontWeight: 600, margin: '0 0 2px 0', fontSize: '0.85rem' }}>
              ATL
            </p>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.75rem', margin: 0 }}>
              {METRIC_DESCRIPTIONS.atl}
            </p>
            <p style={{ color: CHART_COLORS.tsb, fontWeight: 600, margin: '0 0 2px 0', fontSize: '0.85rem' }}>
              TSB
            </p>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.75rem', margin: 0 }}>
              {METRIC_DESCRIPTIONS.tsb}
            </p>
          </div>
        </>
      ) : (
        <p className="empty-state">Fitness eğilimi için veri yok.</p>
      )}

      {vo2Rows.length > 0 && (
        <div className="vo2max-section">
          <div className="vo2max-header">
            <h3 className="chart-title">VO₂max</h3>
            <span className="vo2max-latest">
              {vo2Rows[vo2Rows.length - 1]?.vo2max?.toFixed(1)} ml/kg/dk
            </span>
          </div>
          <ResponsiveContainer width="100%" height={vo2Height}>
            <LineChart data={vo2Rows}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="var(--text-muted)" minTickGap={28} />
              <YAxis tick={{ fontSize: 11 }} stroke="var(--text-muted)" domain={['auto', 'auto']} width={36} />
              <Tooltip
                content={<FitnessDayTooltip activitiesByDate={activitiesByDate} />}
                cursor={{ stroke: 'var(--border-strong)', strokeDasharray: '3 3' }}
              />
              <Line type="monotone" connectNulls dataKey="vo2max" stroke={CHART_COLORS.vo2max} strokeWidth={2} dot={false} name="VO₂max" />
            </LineChart>
          </ResponsiveContainer>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginTop: '6px' }}>
            {METRIC_DESCRIPTIONS.vo2max}
          </p>
        </div>
      )}
    </section>
  )
}

function FitnessDayTooltip({ active, payload, label, activitiesByDate }) {
  if (!active || !payload?.length) return null

  const metrics = payload.filter(item => item.value !== null && item.value !== undefined && Number.isFinite(Number(item.value)))
  const dayActivities = activitiesByDate.get(label) || []

  return (
    <div className="fitness-tooltip">
      <p className="fitness-tooltip-date">{formatTooltipDate(label)}</p>

      {metrics.length > 0 && (
        <ul className="fitness-tooltip-metrics">
          {metrics.map(item => (
            <li key={item.dataKey || item.name}>
              <span
                className="fitness-tooltip-dot"
                style={{ background: item.color || item.stroke || 'var(--accent)' }}
                aria-hidden="true"
              />
              <span>{item.name}</span>
              <strong>{formatTooltipValue(item.value)}{TOOLTIP_UNITS[item.dataKey] || ''}</strong>
            </li>
          ))}
        </ul>
      )}

      <div className="fitness-tooltip-day">
        <p className="fitness-tooltip-day-title">O günkü antrenmanlar</p>
        {dayActivities.length > 0 ? (
          <ul>
            {dayActivities.map((activity, index) => (
              <li key={activity?.id != null ? activity.id : `${label}-${index}`}>
                <strong>{activity?.name || activity?.type || 'Antrenman'}</strong>
                <span>{formatActivitySummary(activity)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="fitness-tooltip-empty">Antrenman kaydı yok.</p>}
      </div>
    </div>
  )
}

function formatTooltipDate(value) {
  if (!value || Number.isNaN(new Date(`${value}T00:00:00`).valueOf())) return value || ''
  return new Date(`${value}T00:00:00`).toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function formatTooltipValue(value) {
  const numeric = Number(value)
  return Number.isFinite(numeric)
    ? numeric.toLocaleString('tr-TR', { maximumFractionDigits: 1 })
    : String(value)
}

function formatActivitySummary(activity) {
  const parts = []
  const distance = Number(activity?.distance)
  if (Number.isFinite(distance) && distance > 0) {
    parts.push(`${(distance / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} km`)
  }
  const duration = formatActivityDuration(activity?.moving_time ?? activity?.elapsed_time)
  if (duration) parts.push(duration)
  const load = Number(activity?.icu_training_load ?? activity?.training_load)
  if (Number.isFinite(load) && load > 0) parts.push(`Yük ${Math.round(load)}`)
  return parts.join(' · ') || (activity?.type || 'Antrenman')
}

function formatActivityDuration(seconds) {
  const total = Math.round(Number(seconds) / 60)
  if (!Number.isFinite(total) || total <= 0) return ''
  const hours = Math.floor(total / 60)
  const minutes = total % 60
  if (!hours) return `${minutes} dk`
  return minutes ? `${hours} sa ${minutes} dk` : `${hours} sa`
}
