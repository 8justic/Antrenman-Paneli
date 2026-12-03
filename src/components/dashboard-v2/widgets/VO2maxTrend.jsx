import React, { useMemo } from 'react'
import './VO2maxTrend.css'

/**
 * VO2max Trend - VO2max development over time with predictions
 * Shows trend line, race-day predictions, and training effect correlation
 */
export default function VO2maxTrend({ 
  fitnessData, 
  activities,
  size = 400,
  showPrediction = true,
  predictionDays = 90,
  compact = false,
}) {
  const trendData = useMemo(() => {
    if (!fitnessData?.length) return null
    
    const vo2Data = fitnessData
      .filter(d => d.vo2max != null && d.vo2max > 0)
      .map(d => ({
        date: new Date(d.date),
        vo2max: d.vo2max,
        ctl: d.ctl,
        atl: d.atl,
      }))
      .sort((a, b) => a.date - b.date)
    
    if (vo2Data.length < 2) return null
    
    return vo2Data
  }, [fitnessData])

  const trendLine = useMemo(() => {
    if (!trendData || trendData.length < 3) return null
    
    // Linear regression for trend
    const n = trendData.length
    const xVals = trendData.map((_, i) => i)
    const yVals = trendData.map(d => d.vo2max)
    
    const sumX = xVals.reduce((a, b) => a + b, 0)
    const sumY = yVals.reduce((a, b) => a + b, 0)
    const sumXY = xVals.reduce((sum, x, i) => sum + x * yVals[i], 0)
    const sumX2 = xVals.reduce((sum, x) => sum + x * x, 0)
    
    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX)
    const intercept = (sumY - slope * sumX) / n
    
    // R-squared
    const yMean = sumY / n
    const ssTot = yVals.reduce((sum, y) => sum + Math.pow(y - yMean, 2), 0)
    const ssRes = trendData.reduce((sum, d, i) => {
      const predicted = slope * i + intercept
      return sum + Math.pow(d.vo2max - predicted, 2)
    }, 0)
    const rSquared = 1 - (ssRes / ssTot)
    
    return { slope, intercept, rSquared }
  }, [trendData])

  const prediction = useMemo(() => {
    if (!trendLine || !showPrediction) return null
    
    const lastDate = trendData[trendData.length - 1].date
    const lastIndex = trendData.length - 1
    const predictions = []
    
    for (let i = 1; i <= predictionDays; i += 7) {
      const futureIndex = trendData.length + Math.floor(i / 7)
      const predictedVO2 = trendLine.slope * futureIndex + trendLine.intercept
      const date = new Date(trendData[trendData.length - 1].date)
      date.setDate(date.getDate() + i)
      
      predictions.push({
        date,
        vo2max: Math.max(0, predictedVO2),
        daysFromNow: i,
      })
    }
    
    return predictions
  }, [trendData, trendLine, predictionDays])

  const currentVO2 = trendData?.length ? trendData[trendData.length - 1].vo2max : null
  const firstVO2 = trendData?.length ? trendData[0].vo2max : null
  const totalChange = currentVO2 && firstVO2 ? currentVO2 - firstVO2 : 0
  const weeklyChange = trendLine ? trendLine.slope * 7 : 0

  // Training effect correlation
  const trainingCorrelation = useMemo(() => {
    if (!activities?.length || !trendData) return null
    
    const recentActivities = activities.filter(a => {
      const date = new Date(a.start_date_local || a.start_date)
      const cutoff = new Date()
      cutoff.setDate(cutoff.getDate() - 90)
      return date >= cutoff && (a.type === 'Run' || a.type === 'Ride')
    })
    
    if (recentActivities.length < 5) return null
    
    // Correlate weekly TSS with VO2max changes
    const weeklyData = {}
    recentActivities.forEach(a => {
      const date = new Date(a.start_date_local || a.start_date)
      const weekKey = `${date.getFullYear()}-W${Math.ceil(date.getDate() / 7)}`
      if (!weeklyData[weekKey]) weeklyData[weekKey] = { tss: 0, count: 0 }
      weeklyData[weekKey].tss += a.icu_training_load || 0
      weeklyData[weekKey].count++
    })
    
    const weeks = Object.values(weeklyData).map(w => w.tss)
    if (weeks.length < 3) return null
    
    const avgWeeklyTSS = weeks.reduce((a, b) => a + b, 0) / weeks.length
    return { avgWeeklyTSS, weeksCount: weeks.length }
  }, [activities, trendData])

  if (!trendData) {
    return (
      <div className="vo2max-trend empty" style={{ width: size, height: size }}>
        <div className="empty-state">
          <span className="empty-icon">🫁</span>
          <p>VO2max verisi yok</p>
          <small>En az 2 VO2max ölçümü gerekli</small>
        </div>
      </div>
    )
  }

  const width = compact ? 300 : size
  const height = compact ? 200 : size - 40
  const padding = { top: 20, right: 20, bottom: 40, left: 60 }
  const innerWidth = width - padding.left - padding.right
  const innerHeight = height - padding.top - padding.bottom

  const vo2Values = trendData.map(d => d.vo2max)
  const minVO2 = Math.min(...vo2Values) - 2
  const maxVO2 = Math.max(...vo2Values) + 2
  const vo2Range = maxVO2 - minVO2

  const dates = trendData.map(d => d.date)
  const minDate = dates[0]
  const maxDate = dates[dates.length - 1]
  const dateRange = maxDate - minDate

  const xScale = (date) => padding.left + ((date - minDate) / dateRange) * innerWidth
  const yScale = (vo2) => padding.top + innerHeight - ((vo2 - minVO2) / vo2Range) * innerHeight

  // Trend line path
  const trendPath = trendLine ? (
    <path
      d={trendData.map((d, i) => `${i === 0 ? 'M' : 'L'} ${xScale(d.date)} ${yScale(trendLine.slope * i + trendLine.intercept)}`).join(' ')}
      stroke="var(--color-primary)"
      strokeWidth={2}
      strokeDasharray="8,4"
      fill="none"
      strokeLinecap="round"
      opacity="0.8"
    />
  ) : null

  // Prediction path
  const predictionPath = prediction && prediction.length > 1 ? (
    <path
      d={prediction.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xScale(p.date)} ${yScale(p.vo2max)}`).join(' ')}
      stroke="var(--color-warning)"
      strokeWidth={2}
      strokeDasharray="6,4"
      fill="none"
      strokeLinecap="round"
      opacity="0.6"
    />
  ) : null

  // VO2max data line
  const dataPath = trendData.map((d, i) => `${i === 0 ? 'M' : 'L'} ${xScale(d.date)} ${yScale(d.vo2max)}`).join(' ')

  const xScaleFn = (date) => padding.left + ((date - minDate) / dateRange) * innerWidth
  const yScaleFn = (vo2) => padding.top + innerHeight - ((vo2 - minVO2) / vo2Range) * innerHeight

  return (
    <div className={`vo2max-trend ${compact ? 'compact' : ''}`} style={{ width: size, height: size }}>
      <header className="vo2-header">
        <div className="vo2-title">
          <h3 className="vo2-heading">VO₂max Trendi</h3>
          <span className="vo2-subtitle">Maksimal oksijen tüketimi gelişimi</span>
        </div>
        <div className="vo2-current">
          <MetricPill label="Mevcut" value={currentVO2?.toFixed(1) || '—'} unit="ml/kg/dk" color="var(--color-primary)" />
          <MetricPill label="Değişim" value={`${totalChange >= 0 ? '+' : ''}${totalChange.toFixed(1)}`} unit="ml/kg/dk" color={totalChange >= 0 ? 'var(--color-success)' : 'var(--color-danger)'} />
          <MetricPill label="Haftalık" value={`${weeklyChange >= 0 ? '+' : ''}${weeklyChange.toFixed(2)}`} unit="ml/kg/dk/hafta" color={weeklyChange >= 0 ? 'var(--color-success)' : 'var(--color-danger)'} />
        </div>
      </header>

      <div className="vo2-chart-wrapper" style={{ width: size, height }}>
        <svg
          width={size}
          height={size - 40}
          viewBox={`0 0 ${size} ${size - 40}`}
          className="vo2-svg"
          role="img"
          aria-label={`VO2max trendi: ${trendData.length} ölçüm, değişim: ${totalChange >= 0 ? '+' : ''}${totalChange.toFixed(1)}`}
        >
          <defs>
            <linearGradient id="vo2Gradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.3" />
              <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="trendGradient" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.8" />
              <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0.3" />
            </linearGradient>
          </defs>

          {/* Y-axis grid */}
          [0, 0.25, 0.5, 0.75, 1].map((ratio, i) => (
            <line
              key={`grid-${i}`}
              x1={padding.left}
              y1={padding.top + innerHeight * ratio}
              x2={size - padding.right}
              y2={padding.top + innerHeight * ratio}
              stroke="var(--color-border-subtle)"
              strokeWidth="1"
              strokeDasharray={i === 2 ? "4,2" : "2,4"}
            />
          )}

          {/* Area fill */}
          {trendData.length > 1 && (
            <path
              d={`${trendData.map((d, i) => `${i === 0 ? 'M' : 'L'} ${xScaleFn(d.date)} ${yScaleFn(d.vo2max)}`).join(' ')} L${xScaleFn(trendData[trendData.length - 1].date)} ${padding.top + innerHeight} L${padding.left} ${padding.top + innerHeight} Z`}
              fill="url(#vo2Gradient)"
              opacity="0.3"
            />
          )}

          {/* Data line */}
          <path
            d={trendData.map((d, i) => `${i === 0 ? 'M' : 'L'} ${xScaleFn(d.date)} ${yScaleFn(d.vo2max)}`).join(' ')}
            stroke="var(--color-primary)"
            strokeWidth={2.5}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="vo2-data-line"
          />

          {/* Trend line */}
          {trendLine && (
            <>
              <path
                d={trendData.map((d, i) => `${i === 0 ? 'M' : 'L'} ${xScaleFn(d.date)} ${yScaleFn(trendLine.slope * i + trendLine.intercept)}`).join(' ')}
                stroke="var(--color-accent)"
                strokeWidth={2}
                strokeDasharray="8,4"
                fill="none"
                strokeLinecap="round"
                opacity="0.8"
              />
              <text
                x={size - padding.right - 5}
                y={yScaleFn(trendLine.slope * (trendData.length - 1) + trendLine.intercept) - 8}
                fontSize={10}
                fill="var(--color-accent)"
                fontWeight={600}
                textAnchor="end"
              >
                Trend: {trendLine.slope > 0 ? '▲' : '▼'} {Math.abs(trendLine.slope * 7).toFixed(2)}/hafta (R²={trendLine.rSquared?.toFixed(2)})
              </text>
            </>
          )}

          {/* Prediction */}
          {prediction && prediction.length > 1 && (
            <>
              <path
                d={prediction.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xScaleFn(p.date)} ${yScaleFn(p.vo2max)}`).join(' ')}
                stroke="var(--color-warning)"
                strokeWidth={2}
                strokeDasharray="6,4"
                fill="none"
                strokeLinecap="round"
                opacity="0.6"
              />
              <text
                x={padding.left + 5}
                y={padding.top + 12}
                fontSize={10}
                fill="var(--color-warning)"
                fontWeight={600}
              >
                Tahmin: {predictionDays} gün
              </text>
            </>
          )}

          {/* Data points */}
          {trendData.map((d, i) => (
            <g key={i} className="vo2-point">
              <circle
                cx={xScaleFn(d.date)}
                cy={yScaleFn(d.vo2max)}
                r={4}
                fill="var(--color-primary)"
                stroke="var(--color-bg-surface)"
                strokeWidth={2}
              />
              {i === trendData.length - 1 && (
                <text
                  x={xScaleFn(d.date) + 8}
                  y={yScaleFn(d.vo2max) + 4}
                  fontSize={10}
                  fill="var(--color-text-primary)"
                  fontWeight={600}
                >
                  {d.vo2max.toFixed(1)}
                </text>
              )}
            </g>
          )}

          {/* Y-axis labels */}
          <text
            x={padding.left - 35}
            y={padding.top + 12}
            fontSize={10}
            fill="var(--color-text-tertiary)"
            textAnchor="end"
            dominantBaseline="middle"
          >
            {Math.round(maxVO2)}
          </text>
          <text
            x={padding.left - 35}
            y={padding.top + innerHeight / 2 + 4}
            fontSize={10}
            fill="var(--color-text-tertiary)"
            textAnchor="end"
            dominantBaseline="middle"
          >
            {Math.round((maxVO2 + minVO2) / 2)}
          </text>
          <text
            x={padding.left - 35}
            y={padding.top + innerHeight + 4}
            fontSize={10}
            fill="var(--color-text-tertiary)"
            textAnchor="end"
            dominantBaseline="middle"
          >
            {Math.round(minVO2)}
          </text>

          {/* X-axis labels */}
          <text
            x={padding.left + innerWidth / 2}
            y={size - padding.bottom + 28}
            fontSize={10}
            fill="var(--color-text-tertiary)"
            textAnchor="middle"
          >
            Tarih
          </text>
        </svg>
      </div>

      {/* Correlation Insights */}
      {trainingCorrelation && (
        <div className="vo2-correlation">
          <h4 className="correlation-title">Antrenman Etkisi Analizi</h4>
          <div className="correlation-grid">
            <div className="correlation-item">
              <span className="corr-label">Ort. Haftalık TSS (90 gün)</span>
              <span className="corr-value" style={{ color: 'var(--color-primary)' }}>
                {Math.round(trainingCorrelation.avgWeeklyTSS)}
              </span>
            </div>
            <div className="correlation-item">
              <span className="corr-label">Hafta Sayısı</span>
              <span className="corr-value">{trainingCorrelation.weeksCount}</span>
            </div>
            <div className="correlation-item">
              <span className="corr-label">VO2max Değişimi</span>
              <span className="corr-value" style={{ color: totalChange >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>
                {totalChange >= 0 ? '+' : ''}{totalChange.toFixed(1)}
              </span>
            </div>
            <div className="correlation-item">
              <span className="corr-label">Haftalık Değişim</span>
              <span className="corr-value" style={{ color: weeklyChange >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>
                {weeklyChange >= 0 ? '+' : ''}{weeklyChange.toFixed(2)}
              </span>
            </div>
          </div>
          <p className="correlation-note">
            {trainingCorrelation.avgWeeklyTSS > 300 
              ? 'Yüksek haftalık yük VO2max artışını destekliyor.' 
              : 'Daha yüksek haftalık yük VO2max gelişimini hızlandırabilir.'}
          </p>
        </div>
      )}

      <style jsx>{`
        .vo2-trend {
          background: var(--color-bg-surface);
          border: 1px solid var(--color-border-subtle);
          border-radius: var(--radius-xl);
          padding: var(--space-4);
          display: flex;
          flex-direction: column;
          gap: var(--space-4);
        }
        .vo2-trend.compact {
          padding: var(--space-3);
        }
        .vo2-trend.empty {
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 280px;
          text-align: center;
        }
        .empty-state { display: flex; flex-direction: column; align-items: center; gap: var(--space-2); color: var(--color-text-tertiary); }
        .empty-icon { font-size: 3rem; opacity: 0.5; }
        .vo2-header { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); flex-wrap: wrap; margin-bottom: var(--space-2); }
        .vo2-title { flex: 1; min-width: 150px; }
        .vo2-heading { font-size: var(--font-size-lg); font-weight: var(--font-weight-semibold); color: var(--color-text-primary); margin: 0 0 2px; }
        .vo2-subtitle { font-size: var(--font-size-sm); color: var(--color-text-tertiary); margin: 0; }
        .vo2-current { display: flex; align-items: center; gap: var(--space-2); flex-wrap: wrap; }
        .metric-pill { display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; border-radius: var(--radius-full); border: 1px solid; background: var(--color-bg-canvas); font-size: var(--font-size-sm); }
        .metric-pill span:first-child { font-size: var(--font-size-xs); color: var(--color-text-tertiary); text-transform: uppercase; letter-spacing: 0.03em; }
        .vo2-chart-wrapper { flex: 1; display: flex; align-items: center; justify-content: center; min-height: 200px; overflow: visible; }
        .vo2-svg { display: block; max-width: 100%; height: auto; }
        .vo2-trend path[stroke="var(--color-primary)"] { transition: stroke-dashoffset 1s ease-out; }
        .vo2-correlation { padding-top: var(--space-3); border-top: 1px solid var(--color-border-subtle); }
        .correlation-title { font-size: var(--font-size-sm); font-weight: var(--font-weight-semibold); color: var(--color-text-secondary); margin: 0 0 var(--space-3); text-transform: uppercase; letter-spacing: 0.05em; }
        .correlation-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: var(--space-3); margin-bottom: var(--space-3); }
        .correlation-item { background: var(--color-bg-canvas); padding: var(--space-3); border-radius: var(--radius-lg); border: 1px solid var(--color-border-subtle); }
        .corr-label { font-size: var(--font-size-xs); color: var(--color-text-tertiary); text-transform: uppercase; letter-spacing: 0.03em; display: block; margin-bottom: 4px; }
        .corr-value { font-size: var(--font-size-base); font-weight: var(--font-weight-bold); color: var(--color-text-primary); }
        .correlation-note { font-size: var(--font-size-xs); color: var(--color-text-tertiary); margin: 0; padding: var(--space-2); background: var(--color-bg-canvas); border-radius: var(--radius-md); border-left: 3px solid var(--color-primary); }
        .vo2-trend.compact .vo2-heading { font-size: var(--font-size-base); }
        .vo2-trend.compact .vo2-current { gap: var(--space-1); }
        .vo2-trend.compact .metric-pill { padding: 3px 8px; font-size: var(--font-size-xs); }
      `}
    </div>
  )
}

function MetricPill({ label, value, unit = '', color }) {
  return (
    <span className="metric-pill" style={{ borderColor: color }}>
      <span className="pill-label">{label}</span>
      <span className="pill-value" style={{ color }}>
        {value}
        {unit && <span className="pill-unit">{unit}</span>}
      </span>
    </span>
  )
}

export default VO2maxTrend