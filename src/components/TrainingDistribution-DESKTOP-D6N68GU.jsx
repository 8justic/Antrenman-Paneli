import React, { useMemo } from 'react'
import { buildTrainingDistribution } from '../utils/trainingDistribution.js'

const verdictLabels = {
  polarized: 'Polarize',
  balanced: 'Dengeli',
  too_hard: 'Yoğunluk yüksek',
  insufficient: 'Veri yetersiz',
}

const basisLabels = {
  zones: 'Nabız bölgesi sürelerinden hesaplandı.',
  'session-estimate': 'Nabız bölgesi verisi yok; seans türü ve süreden tahmin edildi.',
  mixed: 'Bir kısmı nabız bölgelerinden, bir kısmı seans türünden tahmin edildi.',
  none: 'Yoğunluk dağılımı için yeterli süre/bölge verisi yok.',
}

export default function TrainingDistribution({ activities = [], activityTags = {}, athleteName = '' }) {
  const distribution = useMemo(
    () => buildTrainingDistribution({ activities, tags: activityTags }),
    [activities, activityTags],
  )

  const { polarization, totals, weeks, sessionMix, coverage } = distribution
  const hasPolarData = totals.totalSec > 0
  const subtitle = athleteName
    ? `${athleteName} · son ${distribution.period.weekCount} takvim haftası`
    : `Son ${distribution.period.weekCount} takvim haftası`

  return (
    <section className="training-distribution" aria-labelledby="distribution-title">
      <div className="distribution-heading">
        <div>
          <span className="eyebrow">KOÇ ANALİZİ</span>
          <h2 id="distribution-title" className="section-title">Antrenman dağılımı</h2>
          <p className="distribution-subtitle">{subtitle} · düşük / orta / yüksek yoğunluk</p>
        </div>
        <span className={`distribution-badge ${polarization.verdict}`}>
          {verdictLabels[polarization.verdict] || polarization.verdict}
        </span>
      </div>

      <div className={`distribution-verdict ${polarization.verdict}`}>
        <span className="distribution-verdict-dot" aria-hidden="true" />
        <div>
          <strong>{polarization.title}</strong>
          <p>{polarization.note}</p>
        </div>
      </div>

      {hasPolarData && (
        <>
          <div
            className="distribution-bar"
            role="img"
            aria-label={`Düşük yoğunluk %${Math.round(polarization.lowPct)}, orta yoğunluk %${Math.round(polarization.moderatePct)}, yüksek yoğunluk %${Math.round(polarization.highPct)}`}
          >
            <span className="distribution-segment low" style={{ width: `${polarization.lowPct}%` }} />
            <span className="distribution-segment moderate" style={{ width: `${polarization.moderatePct}%` }} />
            <span className="distribution-segment high" style={{ width: `${polarization.highPct}%` }} />
          </div>

          <ul className="distribution-legend">
            <li><span className="legend-dot low" aria-hidden="true" />Düşük (Z1–Z2) <strong>%{Math.round(polarization.lowPct)}</strong> · {formatDuration(totals.lowSec)}</li>
            <li><span className="legend-dot moderate" aria-hidden="true" />Orta (Z3) <strong>%{Math.round(polarization.moderatePct)}</strong> · {formatDuration(totals.moderateSec)}</li>
            <li><span className="legend-dot high" aria-hidden="true" />Yüksek (Z4+) <strong>%{Math.round(polarization.highPct)}</strong> · {formatDuration(totals.highSec)}</li>
          </ul>
        </>
      )}

      <div className="distribution-stats">
        <DistributionStat label="Seans" value={totals.sessions} />
        <DistributionStat label="Kayıtlı süre" value={hasPolarData ? formatDuration(totals.totalSec) : '—'} />
        <DistributionStat label="Düşük yoğunluk" value={hasPolarData ? `%${Math.round(polarization.lowPct)}` : '—'} />
        <DistributionStat label="Yüksek yoğunluk" value={hasPolarData ? `%${Math.round(polarization.highPct)}` : '—'} />
        <DistributionStat label="Kuvvet seansı" value={distribution.bucketSessions.strength || 0} />
      </div>

      <div className="distribution-weekly">
        <h3>Haftalık görünüm</h3>
        <div className="distribution-week-list">
          {weeks.map(week => (
            <div className="distribution-week" key={week.startKey}>
              <span className="distribution-week-label" title={week.rangeLabel}>{week.label}</span>
              <div className="distribution-week-bar" aria-hidden="true">
                {week.totalSec > 0 ? (
                  <>
                    <span className="distribution-segment low" style={{ width: `${(week.lowSec / week.totalSec) * 100}%` }} />
                    <span className="distribution-segment moderate" style={{ width: `${(week.moderateSec / week.totalSec) * 100}%` }} />
                    <span className="distribution-segment high" style={{ width: `${(week.highSec / week.totalSec) * 100}%` }} />
                  </>
                ) : <span className="distribution-week-empty" />}
              </div>
              <span className="distribution-week-meta">
                {week.sessions} seans{week.totalSec > 0 ? ` · ${formatDuration(week.totalSec)}` : ''}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="distribution-mix">
        <h3>Seans türleri</h3>
        {sessionMix.length ? (
          <ul>
            {sessionMix.map(item => (
              <li key={item.type}>
                <span className="distribution-mix-label">{item.label}</span>
                <div className="distribution-mix-bar" aria-hidden="true">
                  <span style={{ width: `${item.sharePct}%` }} />
                </div>
                <span className="distribution-mix-value">{item.count} · %{Math.round(item.sharePct)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="muted-copy">Bu dönemde seans kaydı bulunamadı.</p>}
      </div>

      <p className="distribution-caveat">
        {basisLabels[coverage.basis]}
        {' '}80/20 hedefi yaklaşık bir planlama kılavuzudur; tıbbi değerlendirme değildir.
      </p>
    </section>
  )
}

function DistributionStat({ label, value }) {
  return (
    <div className="distribution-stat">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

function formatDuration(seconds) {
  const total = Math.round(Number(seconds) / 60)
  if (!Number.isFinite(total) || total <= 0) return '0 dk'
  const hours = Math.floor(total / 60)
  const minutes = total % 60
  if (!hours) return `${minutes} dk`
  return minutes ? `${hours} sa ${minutes} dk` : `${hours} sa`
}
