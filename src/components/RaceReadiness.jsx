import React from 'react'
import { formatPace } from '../utils/trainingAnalysis'

export default function RaceReadiness({ analysis }) {
  const status = analysis.score >= 75 ? 'strong' : analysis.score >= 50 ? 'building' : 'caution'

  return (
    <section className="readiness-panel" aria-labelledby="readiness-title">
      <div className="readiness-heading">
        <div>
          <span className="eyebrow">YARIŞA ÖZEL ANALİZ</span>
          <h2 id="readiness-title">1 Kasım İstanbul 15K</h2>
          <p className="muted-copy">
            {analysis.daysToRace >= 0 ? `Yarışa ${analysis.daysToRace} gün` : 'Yarış tarihi geçti'}
            {' · '}{analysis.level}
          </p>
        </div>
        <div className={`readiness-score ${status}`} aria-label={`Hazırlık göstergesi ${analysis.score} üzerinden 100`}>
          <strong>{analysis.score}</strong><span>/100</span>
          <small>HAZIRLIK</small>
        </div>
      </div>

      <div className="readiness-progress" role="progressbar" aria-valuenow={analysis.score} aria-valuemin={0} aria-valuemax={100}>
        <span className={status} style={{ width: `${analysis.score}%` }} />
      </div>

      <div className="readiness-stats">
        <ReadinessStat label="En uzun koşu · 6 hf" value={`${analysis.longestRecentRun.toFixed(1)} km`} />
        <ReadinessStat label="Bu hafta · koşu" value={`${analysis.currentWeeklyKm.toFixed(1)} km`} />
        <ReadinessStat label="Koşu · 6 hf" value={analysis.runCount} />
        <ReadinessStat label="CTL / TSB" value={`${analysis.ctl ?? '—'} / ${analysis.tsb ?? '—'}`} />
        <ReadinessStat label="Ort. kayıtlı tempo" value={formatPace(analysis.estimatedPace)} />
      </div>

      <div className="recommendation-block">
        <h3>Veriye dayalı öneriler</h3>
        <ul>
          {analysis.recommendations.map((recommendation, index) => <li key={`${index}-${recommendation}`}>{recommendation}</li>)}
        </ul>
      </div>
      <p className="analysis-caveat">{analysis.caveat}</p>
    </section>
  )
}

function ReadinessStat({ label, value }) {
  return <div className="readiness-stat"><span>{label}</span><strong>{value}</strong></div>
}
