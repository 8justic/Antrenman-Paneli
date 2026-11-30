import React from 'react'
import { getWellnessMetrics } from '../utils/wellnessCoach'

export default function WellnessMetricsDetails({ wellness }) {
  const metrics = getWellnessMetrics(wellness)

  return metrics.length ? (
    <dl className="coach-metrics wellness-metrics-details">
      {metrics.map(metric => (
        <React.Fragment key={metric.key}>
          <dt>{metric.label}</dt>
          <dd>{metric.value}</dd>
        </React.Fragment>
      ))}
    </dl>
  ) : <p className="muted-copy">Bu gün için toparlanma ölçüsü kaydedilmemiş.</p>
}
