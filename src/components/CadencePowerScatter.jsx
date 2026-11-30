import React, { useMemo } from 'react';
import PropTypes from 'prop-types';
import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
  TrendLine,
} from 'recharts';

/**
 * Cadence-Power Scatter Plot for cycling efficiency analysis
 * X: Cadence (rpm), Y: Power (watts), Color: HR Zone / Gradient
 * Shows optimal cadence regions and pedaling efficiency
 */
export default function CadencePowerScatter({
  data = [],           // Array of { cadence, power, heartRate, speed, grade, timestamp, lap? }
  width = 600,
  height = 400,
  hrZones = [120, 140, 160, 180, 200],  // HR zone boundaries
  powerZones = [100, 180, 250, 320, 400], // Power zone boundaries (optional)
  showTrendLine = true,
  showQuadrants = true,
  showOptimalRegion = true,
  className = '',
  title,
  xLabel = 'Kadans (rpm)',
  yLabel = 'Güç (W)',
  colorBy = 'hr',     // 'hr' | 'power' | 'grade' | 'speed' | 'lap'
  filter = {},        // { minCadence, maxCadence, minPower, maxPower, sport }
}) {
  // Filter and prepare data points
  const points = useMemo(() => {
    return data
      .filter(d => {
        if (d.cadence == null || d.power == null) return false;
        if (!isFinite(d.cadence) || !isFinite(d.power)) return false;
        if (filter.minCadence && d.cadence < filter.minCadence) return false;
        if (filter.maxCadence && d.cadence > filter.maxCadence) return false;
        if (filter.minPower && d.power < filter.minPower) return false;
        if (filter.maxPower && d.power > filter.maxPower) return false;
        if (filter.sport && d.sport !== filter.sport) return false;
        return d.cadence > 30 && d.cadence < 130 && d.power >= 0;
      })
      .map(d => {
        let colorValue = d.heartRate;
        let colorScale = 'hr';
        switch (colorBy) {
          case 'power':
            colorValue = d.power;
            colorScale = 'power';
            break;
          case 'grade':
            colorValue = d.grade;
            colorScale = 'grade';
            break;
          case 'speed':
            colorValue = d.speed;
            colorScale = 'speed';
            break;
          case 'lap':
            colorValue = d.lap;
            colorScale = 'lap';
            break;
          default:
            colorValue = d.heartRate;
            colorScale = 'hr';
        }
        return {
          x: Math.round(d.cadence),
          y: Math.round(d.power),
          cadence: Math.round(d.cadence),
          power: Math.round(d.power),
          heartRate: d.heartRate ? Math.round(d.heartRate) : null,
          speed: d.speed ? Number(d.speed.toFixed(1)) : null,
          grade: d.grade ? Number(d.grade.toFixed(1)) : null,
          lap: d.lap,
          timestamp: d.timestamp,
          colorValue,
          colorScale,
        };
      });
  }, [data, filter, colorBy]);

  // Compute color for each point based on HR zones
  const getPointColor = (hr) => {
    if (hr == null || !isFinite(hr)) return '#999';
    if (hr < hrZones[0]) return '#3498db';      // Zone 1 - Blue
    if (hr < hrZones[1]) return '#2ecc71';      // Zone 2 - Green
    if (hr < hrZones[2]) return '#f1c40f';      // Zone 3 - Yellow
    if (hr < hrZones[3]) return '#e67e22';      // Zone 4 - Orange
    return '#e74c3c';                            // Zone 5 - Red
  };

  const pointsWithColor = useMemo(() => points.map(p => ({
    ...p,
    color: getPointColor(p.heartRate),
    size: p.heartRate ? 4 : 3,
  })), [points]);

  // Compute optimal cadence region (high power, sustainable HR)
  const optimalRegion = useMemo(() => {
    if (pointsWithColor.length < 10) return null;
    // Find cadence range where power/cadence ratio is favorable
    // Group by cadence bins
    const bins = {};
    pointsWithColor.forEach(p => {
      const bin = Math.round(p.cadence / 5) * 5;
      if (!bins[bin]) bins[bin] = [];
      bins[bin].push(p);
    });

    let bestCadence = null;
    let bestScore = -Infinity;

    Object.entries(bins).forEach(([cadence, pts]) => {
      if (pts.length < 3) return;
      const avgPower = pts.reduce((s, p) => s + p.power, 0) / pts.length;
      const avgHR = pts.reduce((s, p) => s + (p.heartRate || 0), 0) / pts.length;
      const powerPerHR = avgHR > 0 ? avgPower / avgHR : 0;
      const cadenceNum = parseInt(cadence, 10);

      // Score: high power/HR ratio, prefer 80-100 rpm range
      const cadenceBonus = cadenceNum >= 80 && cadenceNum <= 100 ? 1.2 : 1.0;
      const score = powerPerHR * cadenceBonus;

      if (score > bestScore) {
        bestScore = score;
        bestCadence = cadenceNum;
      }
    });

    if (!bestCadence) return null;
    return { center: bestCadence, range: 10 }; // ±10 rpm
  }, [pointsWithColor, hrZones]);

  // Quadrant thresholds
  const medianCadence = useMemo(() => {
    const sorted = [...pointsWithColor].sort((a, b) => a.cadence - b.cadence);
    return sorted[Math.floor(sorted.length / 2)]?.cadence || 90;
  }, [pointsWithColor]);

  const medianPower = useMemo(() => {
    const sorted = [...pointsWithColor].sort((a, b) => a.power - b.power);
    return sorted[Math.floor(sorted.length / 2)]?.power || 200;
  }, [pointsWithColor]);

  const quadrants = useMemo(() => {
    if (!showQuadrants || pointsWithColor.length === 0) return [];
    return [
      { x: [medianCadence, 130], y: [medianPower, 500], label: 'Yüksek Kadans\nYüksek Güç', desc: 'Sprint / Attack', color: 'rgba(231,76,60,0.1)' },
      { x: [30, medianCadence], y: [medianPower, 500], label: 'Düşük Kadans\nYüksek Güç', desc: 'Grinding / Kuvvet', color: 'rgba(230,126,34,0.1)' },
      { x: [30, medianCadence], y: [0, medianPower], label: 'Düşük Kadans\nDüşük Güç', desc: 'Recovery / Spin-up', color: 'rgba(52,152,219,0.1)' },
      { x: [medianCadence, 130], y: [0, medianPower], label: 'Yüksek Kadans\nDüşük Güç', desc: 'Spin / Verimli', color: 'rgba(46,204,113,0.1)' },
    ];
  }, [medianCadence, medianPower, showQuadrants]);

  // Custom tooltip
  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    const p = payload[0].payload;
    return (
      <div className="scatter-tooltip">
        <strong>Kadans: {p.cadence} rpm</strong>
        <div>Güç: {p.power} W</div>
        {p.heartRate && <div>Kalp: {p.heartRate} bpm</div>}
        {p.speed && <div>Hız: {p.speed} km/h</div>}
        {p.grade !== null && p.grade !== undefined && <div>Eğim: {p.grade}%</div>}
        {p.lap && <div>Tur: {p.lap}</div>}
        {p.timestamp && <div style={{fontSize:10, opacity:0.7}}>{new Date(p.timestamp).toLocaleTimeString('tr-TR')}</div>}
      </div>
    );
  };

  // HR Zone legend
  const hrZoneLegend = useMemo(() => [
    { label: `Zone 1 (< ${hrZones[0]} bpm)`, color: '#3498db' },
    { label: `Zone 2 (${hrZones[0]}-${hrZones[1]} bpm)`, color: '#2ecc71' },
    { label: `Zone 3 (${hrZones[1]}-${hrZones[2]} bpm)`, color: '#f1c40f' },
    { label: `Zone 4 (${hrZones[2]}-${hrZones[3]} bpm)`, color: '#e67e22' },
    { label: `Zone 5 (> ${hrZones[3]} bpm)`, color: '#e74c3c' },
  ], [hrZones]);

  return (
    <div className={`cadence-power-scatter ${className}`} style={{ width, height }}>
      <style jsx>{`
        .cadence-power-scatter {
          display: flex;
          flex-direction: column;
          font-family: inherit;
        }
        .scatter-title {
          text-align: center;
          font-size: 14px;
          font-weight: 600;
          margin-bottom: 8px;
          color: var(--color-text, #333);
        }
        .scatter-chart-wrapper {
          flex: 1;
          position: relative;
        }
        .scatter-tooltip {
          background: var(--color-surface, #fff);
          border: 1px solid var(--color-border, #ddd);
          border-radius: 6px;
          padding: 10px 12px;
          font-size: 12px;
          box-shadow: 0 4px 12px rgba(0,0,0,0.15);
          line-height: 1.6;
        }
        .scatter-legend {
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
          justify-content: center;
          margin-top: 8px;
          font-size: 11px;
        }
        .scatter-legend-item {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .scatter-legend-dot {
          width: 10px;
          height: 10px;
          border-radius: 50%;
        }
        .scatter-optimal-badge {
          position: absolute;
          top: 8px;
          right: 8px;
          background: rgba(46,204,113,0.9);
          color: white;
          padding: 4px 8px;
          border-radius: 4px;
          font-size: 11px;
          font-weight: 600;
          pointer-events: none;
        }
        .quadrant-label {
          font-size: 10px;
          fill: var(--color-text-muted, #999);
          text-anchor: middle;
          dominant-baseline: middle;
          pointer-events: none;
        }
      `}</style>

      {title && <div className="scatter-title">{title}</div>}

      <div className="scatter-chart-wrapper">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart
            margin={{ top: 10, right: 10, bottom: 40, left: 50 }}
          >
            <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
            
            {/* Quadrant backgrounds */}
            {quadrants.map((q, i) => (
              <ReferenceLine
                key={i}
                x1={q.x[0]} x2={q.x[1]}
                y1={q.y[0]} y2={q.y[1]}
                stroke={q.color}
                strokeWidth={0}
                fill={q.color}
              />
            ))}

            {/* Optimal cadence region */}
            {showOptimalRegion && optimalRegion && (
              <ReferenceLine
                x1={optimalRegion.center - optimalRegion.range}
                x2={optimalRegion.center + optimalRegion.range}
                y1={0} y2={500}
                stroke="#27ae60"
                strokeWidth={1}
                strokeDasharray="5 5"
                fill="rgba(39,174,96,0.05)"
              />
            )}

            <XAxis
              type="number"
              domain={[30, 130]}
              tickCount={10}
              label={{ value: xLabel, position: 'bottom', offset: 20, fontSize: 12 }}
              tick={{ fontSize: 10 }}
              axisLine={{ stroke: 'var(--color-border, #ddd)' }}
              tickLine={{ stroke: 'var(--color-border, #ddd)' }}
            />
            <YAxis
              type="number"
              domain={[0, 'dataMax + 50']}
              tickCount={8}
              label={{ value: yLabel, position: 'left', offset: -30, fontSize: 12, angle: -90 }}
              tick={{ fontSize: 10 }}
              axisLine={{ stroke: 'var(--color-border, #ddd)' }}
              tickLine={{ stroke: 'var(--color-border, #ddd)' }}
            />

            {/* Quadrant labels */}
            {showQuadrants && quadrants.map((q, i) => (
              <text
                key={i}
                x={(q.x[0] + q.x[1]) / 2}
                y={(q.y[0] + q.y[1]) / 2}
                className="quadrant-label"
              >
                {q.label}
                <tspan x={(q.x[0] + q.x[1]) / 2} dy="14" fontSize={9} fill="var(--color-text-muted, #bbb)">
                  {q.desc}
                </tspan>
              </text>
            ))}

            <Tooltip content={<CustomTooltip />} />

            <Legend
              payload={hrZoneLegend.map(l => ({ value: l.label, color: l.color, id: l.label }))}
              layout="vertical"
              align="right"
              verticalAlign="top"
              iconType="circle"
              iconSize={8}
              wrapperStyle={{ paddingTop: 20 }}
              formatter={(value) => value}
            />

            <Scatter
              name="Veri Noktaları"
              data={pointsWithColor}
              fill="#8884d8"
              stroke="none"
              shape="circle"
              size={pointsWithColor.map(p => p.size * 8)}
            >
              {pointsWithColor.map((p, i) => (
                <Scatter.Point
                  key={i}
                  cx={p.x}
                  cy={p.y}
                  r={p.size}
                  fill={p.color}
                  stroke="rgba(255,255,255,0.6)"
                  strokeWidth={0.5}
                />
              ))}
            </Scatter>

            {showTrendLine && pointsWithColor.length > 5 && (
              <TrendLine
                data={pointsWithColor}
                xKey="x"
                yKey="y"
                type="polynomial"
                degree={2}
                stroke="#e74c3c"
                strokeDasharray="5 5"
                strokeWidth={2}
                dot={false}
                label={{ value: 'Trend (2.derece)', position: 'end', fill: '#e74c3c', fontSize: 10 }}
              />
            )}
          </ScatterChart>
        </ResponsiveContainer>

        {optimalRegion && (
          <div className="scatter-optimal-badge">
            Optimal: {optimalRegion.center - optimalRegion.range}–{optimalRegion.center + optimalRegion.range} rpm
          </div>
        )}
      </div>

      <div className="scatter-legend" role="img" aria-label="Kalp atışı zonları">
        {hrZoneLegend.map(l => (
          <div key={l.label} className="scatter-legend-item">
            <span className="scatter-legend-dot" style={{ background: l.color }} />
            <span>{l.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

CadencePowerScatter.propTypes = {
  data: PropTypes.arrayOf(PropTypes.shape({
    cadence: PropTypes.number.isRequired,
    power: PropTypes.number.isRequired,
    heartRate: PropTypes.number,
    speed: PropTypes.number,
    grade: PropTypes.number,
    timestamp: PropTypes.oneOfType([PropTypes.string, PropTypes.instanceOf(Date)]),
    lap: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    sport: PropTypes.string,
  })),
  width: PropTypes.number,
  height: PropTypes.number,
  hrZones: PropTypes.arrayOf(PropTypes.number),
  powerZones: PropTypes.arrayOf(PropTypes.number),
  showTrendLine: PropTypes.bool,
  showQuadrants: PropTypes.bool,
  showOptimalRegion: PropTypes.bool,
  className: PropTypes.string,
  title: PropTypes.string,
  xLabel: PropTypes.string,
  yLabel: PropTypes.string,
  colorBy: PropTypes.oneOf(['hr', 'power', 'grade', 'speed', 'lap']),
  filter: PropTypes.shape({
    minCadence: PropTypes.number,
    maxCadence: PropTypes.number,
    minPower: PropTypes.number,
    maxPower: PropTypes.number,
    sport: PropTypes.string,
  }),
};