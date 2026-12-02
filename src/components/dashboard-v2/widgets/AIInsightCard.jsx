import React, { useMemo } from 'react'
import { getFitnessTrendInsight, getWeeklyActivityInsight } from '../../../utils/dashboardView'
import { getFitnessMetricsForDate } from '../../../utils/trainingAnalysis'
import './AIInsightCard.css'

function AIInsightCard({ 
  loadModel, 
  loadProjections, 
  readiness, 
  wellness, 
  activities, 
  raceCalendar = [],
  title = '🤖 AI Koç İçgörüsü',
  subtitle = 'Verilerinize dayalı öneriler',
  maxInsights = 3,
}) {
  const insights = useMemo(() => {
    const allInsights = []
    
    // 1. Fitness trend insight
    if (loadModel) {
      const trend = getFitnessTrendInsight(
        activities?.map(a => ({ ...a, date: a.start_date_local || a.start_date }))
      )
      if (trend.verdict !== 'stable') {
        allInsights.push({
          type: 'fitness-trend',
          priority: trend.ctlDirection === 'up' ? 'positive' : 'negative',
          title: 'Fitness Trendi',
          message: trend.summary,
          action: trend.ctlDirection === 'up' ? 'Mevcut yükü sürdürün' : 'Yükü artırmayı düşünün',
          icon: trend.ctlDirection === 'up' ? '📈' : '📉',
        })
      }
    }
    
    // 2. Readiness insight
    if (readiness) {
      if (readiness.status === 'critical' || readiness.status === 'poor') {
        allInsights.push({
          type: 'readiness',
          priority: 'warning',
          title: 'Toparlanma Riski',
          message: readiness.status === 'critical' 
            ? 'Hazırlık skorunuz düşük. Aşırı eğirim riski var.' 
            : 'Hazırlık skorunuz orta. Dinlenmeyi önceliklendirin.',
          action: 'Bugün dinlenme veya çok hafif antrenman planlayın',
          icon: '⚠️',
        })
      } else if (readiness.status === 'optimal') {
        allInsights.push({
          type: 'readiness',
          priority: 'positive',
          title: 'Mükemmel Hazırlık',
          message: 'Vücudunuz yüksek yoğunluk için hazır.',
          action: 'Bugün kaliteli bir antrenman (interval/tempo) yapabilirsiniz',
          icon: '🟢',
        })
      }
    }
    
    // 3. Weekly load insight
    const weeklyInsight = getWeeklyActivityInsight(activities)
    if (weeklyInsight && weeklyInsight.includes('az')) {
      allInsights.push({
        type: 'weekly-load',
        priority: 'info',
        title: 'Haftalık Yük Düşük',
        message: 'Bu hafta antrenman yükünüz düşük.',
        action: 'Yarın hafif bir koşu eklemeyi düşünün',
        icon: '📊',
      })
    }
    
    // 4. Upcoming race insight
    const upcomingRace = raceCalendar.find(r => new Date(r.date) >= new Date())
    if (upcomingRace) {
      const daysUntil = Math.ceil((new Date(upcomingRace.date) - new Date()) / 86400000)
      if (daysUntil <= 14) {
        allInsights.push({
          type: 'upcoming-race',
          priority: daysUntil <= 7 ? 'warning' : 'info',
          title: `Yaklaşan Yarış: ${upcomingRace.name}`,
          message: `${daysUntil} gün kaldı. ${daysUntil <= 7 ? 'Taper aşamasına girmeniz gerekebilir.' : 'Yarış haftalığı planlamaya başlayın.'}`,
          action: daysUntil <= 7 ? 'Yükü azaltın, dinlenme artırın' : 'Son uzun koşuyu planlayın',
          icon: '🏁',
        })
      }
    }
    
    // 5. HRV trend
    if (wellness?.length && readiness?.factors?.hrv !== undefined) {
      const hrvTrend = readiness.factors.hrv
      if (hrvTrend < 40) {
        allInsights.push({
          type: 'hrv',
          priority: 'warning',
          title: 'HRV Düşük',
          message: 'HRV trendiniz düşük. Stres veya yorgunluk göstergesi.',
          action: 'Uyku kalitesine odaklanın, alkol kaçının',
          icon: '💓',
        })
      }
    }
    
    // 6. Ramp rate warning
    if (loadModel?.rampRate > 7) {
      allInsights.push({
        type: 'ramp-rate',
        priority: 'warning',
        title: 'Hızlı Yük Artışı',
        message: `Haftalık yük artışınız ${loadModel.rampRate.toFixed(1)} TSS/hafta. >5-7 TSS/hafta riskli.`,
        action: 'Bu hafta yükü sabitleyin veya azaltın',
        icon: '⚡',
      })
    }
    
    // 7. Projection insight
    if (loadProjections?.projections?.length) {
      const finalCTL = loadProjections.projections[loadProjections.projections.length - 1]?.ctl
      const currentCTL = loadModel?.latest?.ctl
      if (finalCTL && currentCTL && finalCTL > currentCTL + 5) {
        allInsights.push({
          type: 'projection',
          priority: 'positive',
          title: 'Fitness Artışı Öngörülüyor',
          message: `14 gün içinde CTL ${currentCTL.toFixed(0)} → ${finalCTL.toFixed(0)} olabilir.`,
          action: 'Mevcut planı sürdürün',
          icon: '🔮',
        })
      }
    }
    
    return allInsights.slice(0, maxInsights)
  }, [loadModel, loadProjections, readiness, wellness, activities, raceCalendar, maxInsights])

  if (!insights.length) {
    return (
      <div className="ai-insight-card empty">
        <header className="insight-header">
          <h3 className="insight-title">{title}</h3>
          <p className="insight-subtitle">{subtitle}</p>
        </header>
        <div className="insight-empty">
          <span className="empty-icon">🤖</span>
          <p>Yeni içgörü yok</p>
          <small>Daha fazla veri toplandığında öneriler gelecek</small>
        </div>
      </div>
    )
  }

  return (
    <article className="ai-insight-card">
      <header className="insight-header">
        <h3 className="insight-title">{title}</h3>
        <p className="insight-subtitle">{subtitle}</p>
      </header>
      
      <ul className="insights-list" role="list" aria-label="AI koç önerileri">
        {insights.map((insight, index) => (
          <li key={insight.type} className={`insight-item ${insight.priority}`}>
            <div className="insight-icon" aria-hidden="true">{insight.icon}</div>
            <div className="insight-content">
              <h4 className="insight-item-title">{insight.title}</h4>
              <p className="insight-message">{insight.message}</p>
              <div className="insight-action">
                <span className="action-label">Öneri:</span>
                <span className="action-text">{insight.action}</span>
              </div>
            </div>
            <div className="insight-priority-indicator" aria-hidden="true">
              {insight.priority === 'positive' && '✓'}
              {insight.priority === 'warning' && '⚠'}
              {insight.priority === 'negative' && '✕'}
              {insight.priority === 'info' && 'ℹ'}
            </div>
          </li>
        ))}
      </ul>
      
      <footer className="insight-footer">
        <small>AI önerileri sadece rehberdir. Spor hekiminize danışın.</small>
      </footer>
    </article>
  )
}

