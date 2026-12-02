import React, { useMemo } from 'react'
import { AutoResponsiveGrid } from '../layout/ResponsiveGrid'
import MetricWidget from '../widgets/MetricWidget'
import FitnessTrendMini from '../widgets/FitnessTrendMini'
import ReadinessBadge from '../widgets/ReadinessBadge'
import WeeklyLoadBar from '../widgets/WeeklyLoadBar'
import ZoneDistributionDonut from '../widgets/ZoneDistributionDonut'
import UpcomingRaces from '../widgets/UpcomingRaces'
import RecentActivityFeed from '../widgets/RecentActivityFeed'
import AIInsightCard from '../widgets/AIInsightCard'
import EmptyStateWidget from '../widgets/EmptyStateWidget'
import { buildLoadModel, projectFutureLoad } from '../../utils/loadModel'
import { buildReadinessSummary } from '../../utils/readinessModel'
import { buildHrvBaseline } from '../../utils/hrvModel'
import { buildSleepBaseline } from '../../utils/sleepModel'
import { buildDataQuality } from '../../utils/dataQuality'
import { getLatestFitnessMetrics, filterFitnessHistory } from '../../utils/trainingAnalysis'
import { getWeeklyActivityInsight, getFitnessTrendInsight } from '../../utils/dashboardView'
import './OverviewView.css'

export default function OverviewView({
  fitnessData,
  activitiesData,
  wellnessData,
  athleteProfile,
  upcomingRaces = [],
  loading,
}) {
  const latestFitness = useMemo(() => getLatestFitnessMetrics(fitnessData), [fitnessData])
  const latestWellness = wellnessData[0] || {}

  // Computed values
  const loadModel = useMemo(() => buildLoadModel(activitiesData, fitnessData), [activitiesData, fitnessData])
  const loadProjections = useMemo(() => projectFutureLoad(loadModel, 14), [loadModel])
  const hrvBaseline = useMemo(() => buildHrvBaseline(wellnessData), [wellnessData])
  const sleepBaseline = useMemo(() => buildSleepBaseline(wellnessData), [wellnessData])
  const dataQuality = useMemo(() => buildDataQuality({ activities: activitiesData, fitnessData, wellnessData }), [activitiesData, fitnessData, wellnessData])
  const readiness = useMemo(() => buildReadinessSummary({ load: loadModel, hrv: hrvBaseline, sleep: sleepBaseline, dataQuality }), [loadModel, hrvBaseline, sleepBaseline, dataQuality])

  // Metric definitions
  const metrics = useMemo(() => [
    { 
      key: 'ctl', 
      label: 'Fitness (CTL)', 
      value: latestFitness.ctl, 
      unit: '', 
      trend: { 
        direction: loadModel.rampRate > 0 ? 'up' : loadModel.rampRate < 0 ? 'down' : 'stable', 
        percent: Math.abs(Math.round(loadModel.rampRate * 7)), 
        period: 'hafta' 
      }, 
      sparklineData: fitnessData.slice(-30).map(d => d.ctl).filter(Boolean), 
      status: latestFitness.ctl > 80 ? 'good' : latestFitness.ctl > 50 ? 'warning' : 'critical',
      onClick: () => navigateToDetail('fitness'),
    },
    { 
      key: 'atl', 
      label: 'Antrenman Yükü (ATL)', 
      value: latestFitness.atl, 
      unit: '', 
      trend: null, 
      sparklineData: fitnessData.slice(-30).map(d => d.atl).filter(Boolean), 
      status: 'neutral',
      onClick: () => navigateToDetail('fitness'),
    },
    { 
      key: 'tsb', 
      label: 'Form Dengesi (TSB)', 
      value: latestFitness.tsb, 
      unit: '', 
      trend: { 
        direction: latestFitness.tsb > 0 ? 'up' : 'down', 
        percent: Math.abs(latestFitness.tsb), 
        period: 'gün' 
      }, 
      sparklineData: fitnessData.slice(-30).map(d => d.tsb).filter(Boolean), 
      status: latestFitness.tsb > 10 ? 'good' : latestFitness.tsb > -10 ? 'warning' : 'critical',
      onClick: () => navigateToDetail('fitness'),
    },
    { 
      key: 'vo2max', 
      label: 'VO₂max', 
      value: latestFitness.vo2max ?? latestWellness.vo2max, 
      unit: 'ml/kg/dk', 
      trend: null, 
      sparklineData: fitnessData.slice(-90).map(d => d.vo2max).filter(Boolean), 
      status: 'neutral',
      onClick: () => navigateToDetail('fitness'),
    },
    { 
      key: 'hrv', 
      label: 'HRV', 
      value: latestWellness.hrv ?? latestWellness.hrvSDNN, 
      unit: 'ms', 
      trend: { 
        direction: hrvBaseline.trend > 0 ? 'up' : 'down', 
        percent: Math.abs(Math.round(hrvBaseline.trend * 100)), 
        period: 'hafta' 
      }, 
      sparklineData: wellnessData.slice(-30).map(d => d.hrv ?? d.hrvSDNN).filter(Boolean), 
      status: hrvBaseline.status === 'good' ? 'good' : hrvBaseline.status === 'warning' ? 'warning' : 'critical',
      onClick: () => navigateToDetail('wellness'),
    },
    { 
      key: 'rhr', 
      label: 'Dinlenik Nabız', 
      value: latestWellness.resting_hr ?? latestWellness.restingHR, 
      unit: 'bpm', 
      trend: null, 
      sparklineData: wellnessData.slice(-30).map(d => d.resting_hr ?? d.restingHR).filter(Boolean), 
      status: 'neutral',
      onClick: () => navigateToDetail('wellness'),
    },
  ], [latestFitness, latestWellness, loadModel, hrvBaseline, fitnessData, wellnessData])

  if (loading) return <OverviewSkeleton />

  return (
    <div className="overview-view">
      {/* 1. HERO: Ana Metrikler - 4-6 kolon */}
      <section className="hero-metrics" aria-labelledby="hero-title">
        <h2 id="hero-title" className="visually-hidden">Ana Performans Metrikleri</h2>
        <AutoResponsiveGrid>
          {metrics.map(m => (
            <MetricWidget
              key={m.key}
              span={1}
              label={m.label}
              value={m.value}
              unit={m.unit}
              trend={m.trend}
              sparklineData={m.sparklineData}
              status={m.status}
              onClick={m.onClick}
            />
          ))}
        </AutoResponsiveGrid>
      </section>

      {/* 2. READINESS + FITNESS TREND - 2 kolon */}
      <section className="secondary-row" aria-labelledby="secondary-title">
        <h2 id="secondary-title" className="visually-hidden">Hazırlık ve Trendler</h2>
        <AutoResponsiveGrid>
          <div span={2} minWidth={500}>
            <ReadinessBadge 
              readiness={readiness} 
              athleteName={athleteProfile?.name} 
              showDetails={true}
              onClick={() => navigateToDetail('readiness')}
            />
          </div>
          <div span={2} minWidth={500}>
            <FitnessTrendMini
              fitnessData={fitnessData}
              loadModel={loadModel}
              loadProjections={loadProjections}
              compact={false}
              showProjection={true}
            />
          </div>
        </AutoResponsiveGrid>
      </section>

      {/* 3. WEEKLY LOAD + ZONE DISTRIBUTION - 2 kolon */}
      <section className="tertiary-row" aria-labelledby="tertiary-title">
        <h2 id="tertiary-title" className="visually-hidden">Haftalık Yük ve Bölge Dağılımı</h2>
        <AutoResponsiveGrid>
          <div span={2} minWidth={400}>
            <WeeklyLoadBar activities={activitiesData} weeks={8} />
          </div>
          <div span={2} minWidth={400}>
            <ZoneDistributionDonut activities={activitiesData} size={300} />
          </div>
        </AutoResponsiveGrid>
      </section>

      {/* 4. UPCOMING RACES + RECENT ACTIVITY - 2 kolon */}
      <section className="quaternary-row" aria-labelledby="quaternary-title">
        <h2 id="quaternary-title" className="visually-hidden">Yaklaşan Yarışlar ve Son Aktiviteler</h2>
        <AutoResponsiveGrid>
          <div span={2} minWidth={350}>
            <UpcomingRaces races={upcomingRaces} max={3} onViewAll={() => navigateTo('calendar')} onRaceClick={() => navigateToDetail('race')} />
          </div>
          <div span={2} minWidth={350}>
            <RecentActivityFeed activities={activitiesData} max={5} onViewAll={() => navigateTo('activities')} onActivityClick={() => navigateToDetail('activity')} />
          </div>
        </AutoResponsiveGrid>
      </section>

      {/* 5. AI INSIGHT - Full width */}
      <section className="ai-insight" aria-labelledby="ai-title">
        <h2 id="ai-title" className="visually-hidden">AI Koç İçgörüsü</h2>
        <AIInsightCard
          loadModel={loadModel}
          loadProjections={loadProjections}
          readiness={readiness}
          wellness={wellnessData}
          activities={activitiesData}
          raceCalendar={upcomingRaces}
        />
      </section>

      {/* 6. INSIGHT SUMMARY - Alt bilgi */}
      <section className="insight-summary" aria-live="polite">
        <p className="insight-fitness">{getFitnessTrendInsight(fitnessData).summary}</p>
        <p className="insight-activity">{getWeeklyActivityInsight(activitiesData)}</p>
      </section>
    </div>
  )
}

function OverviewSkeleton() {
  return (
    <div className="overview-skeleton" aria-busy="true" aria-label="Dashboard yükleniyor">
      <AutoResponsiveGrid>
        {[...Array(6)].map((_, i) => (
          <div key={i} className="skeleton metric-widget" span={1} />
        ))}
        <div className="skeleton" span={2} minWidth={500} style={{ height: 200 }} />
        <div className="skeleton" span={2} minWidth={500} style={{ height: 200 }} />
        <div className="skeleton" span={2} minWidth={400} style={{ height: 250 }} />
        <div className="skeleton" span={2} minWidth={400} style={{ height: 250 }} />
        <div className="skeleton" span={2} minWidth={350} style={{ height: 300 }} />
        <div className="skeleton" span={2} minWidth={350} style={{ height: 300 }} />
        <div className="skeleton" span={4} style={{ height: 150 }} />
      </AutoResponsiveGrid>
    </div>
  )
}

// Helper functions
function navigateTo(view) {
  console.log('Navigate to:', view)
  // In real app: router.push(`/${view}`)
}

function navigateToDetail(type) {
  console.log('Navigate to detail:', type)
  // In real app: router.push(`/detail/${type}`)
}