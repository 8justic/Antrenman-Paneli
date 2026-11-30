import React, { useMemo, useRef, useEffect } from 'react';
import PropTypes from 'prop-types';
import { Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

/**
 * Violin Plot - shows distribution density using Kernel Density Estimation (KDE)
 * Can display multiple violins side by side for comparison
 */
export default function ViolinPlot({
  data = [],           // Array of { label, values: number[], color?, zones? }
  width = 600,
  height = 300,
  bandwidth = 'auto',  // KDE bandwidth: 'auto' (Silverman) or number
  showQuartiles = true,
  showMedian = true,
  showMean = false,
  orientation = 'vertical', // 'vertical' | 'horizontal'
  className = '',
  title,
  xLabel,
  yLabel,
}) {
  const svgRef = useRef(null);

  // Silverman's rule of thumb for bandwidth
  const getBandwidth = (values) => {
    if (bandwidth !== 'auto') return bandwidth;
    const n = values.length;
    if (n < 2) return 1;
    const std = Math.sqrt(values.reduce((s, v) => s + (v - values.reduce((a,b)=>a+b,0)/n)**2, 0) / (n-1));
    const iqr = percentile(values, 0.75) - percentile(values, 0.25);
    const sigma = Math.min(std, iqr / 1.34);
    return 1.06 * sigma * Math.pow(n, -0.2);
  };

  const percentile = (arr, p) => {
    if (!arr.length) return 0;
    const sorted = [...arr].sort((a, b) => a - b);
    const idx = (sorted.length - 1) * p;
    const lower = Math.floor(idx);
    const upper = Math.ceil(idx);
    return sorted[lower] + (sorted[upper] - sorted[lower]) * (idx - lower);
  };

  // Gaussian kernel
  const gaussianKernel = (x) => Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);

  // KDE computation
  const computeKDE = useMemo(() => {
    return data.map(series => {
      const values = series.values.filter(v => v != null && isFinite(v));
      if (values.length < 2) return { ...series, kde: [], stats: null };

      const bw = getBandwidth(values);
      const min = Math.min(...values);
      const max = Math.max(...values);
      const range = max - min;
      const padding = range * 0.1;
      const xMin = min - padding;
      const xMax = max + padding;
      const numPoints = 100;
      const step = (xMax - xMin) / (numPoints - 1);

      const kde = [];
      for (let i = 0; i < numPoints; i++) {
        const x = xMin + i * step;
        let density = 0;
        for (const v of values) {
          density += gaussianKernel((x - v) / bw);
        }
        density /= (values.length * bw);
        kde.push({ x, y: density });
      }

      const maxDensity = Math.max(...kde.map(k => k.y));
      const normalizedKDE = kde.map(k => ({ ...k, y: k.y / maxDensity }));

      const sorted = [...values].sort((a, b) => a - b);
      const stats = {
        min: sorted[0],
        max: sorted[sorted.length - 1],
        q1: percentile(values, 0.25),
        median: percentile(values, 0.5),
        q3: percentile(values, 0.75),
        mean: values.reduce((a, b) => a + b, 0) / values.length,
        count: values.length,
      };

      return { ...series, kde: normalizedKDE, stats, xMin, xMax, maxDensity };
    });
  }, [data, bandwidth]);

  // Find global min/max for axis
  const globalMin = useMemo(() => Math.min(...computeKDE.map(s => s.xMin)), [computeKDE]);
  const globalMax = useMemo(() => Math.max(...computeKDE.map(s => s.xMax)), [computeKDE]);

  // For vertical violins, we need to render as area charts mirrored
  const violinPaths = useMemo(() => {
    return computeKDE.map((series, idx) => {
      const { kde, stats, color = `hsl(${idx * 60}, 70%, 50%)` } = series;
      if (!kde.length) return null;

      const centerX = (idx + 0.5) * (width / computeKDE.length);
      const maxWidth = (width / computeKDE.length) * 0.4;

      // Create mirrored path: left side (negative density) + right side (positive density)
      const leftPath = kde.map((k, i) => ({
        x: centerX - k.y * maxWidth,
        y: orientation === 'vertical' ? k.x : centerX - k.y * maxWidth,
        // For vertical: x is horizontal offset, y is data value
        // We'll transform in rendering
      }));

      return { ...series, centerX, maxWidth, leftPath, kde };
    }).filter(Boolean);
  }, [computeKDE, width, orientation]);

  return (
    <div className={`violin-plot ${className}`} style={{ width, height }} ref={svgRef}>
      <style jsx>{`
        .violin-plot {
          display: flex;
          flex-direction: column;
          font-family: inherit;
        }
        .violin-title {
          text-align: center;
          font-size: 14px;
          font-weight: 600;
          margin-bottom: 8px;
          color: var(--color-text, #333);
        }
        .violin-svg {
          flex: 1;
          overflow: visible;
        }
        .violin-body {
          fill-opacity: 0.6;
          stroke-width: 1;
          stroke-opacity: 0.8;
        }
        .violin-quartile {
          stroke: var(--color-text, #333);
          stroke-width: 1.5;
          stroke-dasharray: 4 2;
        }
        .violin-median {
          stroke: var(--color-text, #333);
          stroke-width: 2;
        }
        .violin-mean {
          stroke: var(--color-accent, #e67e22);
          stroke-width: 1.5;
          stroke-dasharray: 3 3;
        }
        .violin-label {
          font-size: 11px;
          text-anchor: middle;
          dominant-baseline: hanging;
          fill: var(--color-text-muted, #666);
        }
        .violin-axis-label {
          font-size: 12px;
          fill: var(--color-text-muted, #666);
        }
        .violin-tooltip {
          background: var(--color-surface, #fff);
          border: 1px solid var(--color-border, #ddd);
          border-radius: 4px;
          padding: 8px;
          font-size: 12px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        }
      `}</style>

      {title && <div className="violin-title">{title}</div>}

      <svg className="violin-svg" width={width} height={height - (title ? 28 : 0)} viewBox={`0 0 ${width} ${height - (title ? 28 : 0)}`}>
        {/* Y Axis (value axis for vertical) */}
        {orientation === 'vertical' && (
          <g className="violin-axis">
            <line
              x1={40} y1={20}
              x2={40} y2={height - 40}
              stroke="var(--color-border, #ddd)"
              strokeWidth={1}
            />
            {/* Y ticks */}
            {(() => {
              const ticks = 5;
              return Array.from({ length: ticks + 1 }).map((_, i) => {
                const val = globalMin + (globalMax - globalMin) * (i / ticks);
                const y = height - 40 - (i / ticks) * (height - 60);
                return (
                  <g key={i}>
                    <line x1={36} y1={y} x2={40} y2={y} stroke="var(--color-border, #ddd)" strokeWidth={1} />
                    <text x={34} y={y + 4} className="violin-axis-label" textAnchor="end" fontSize={10}>
                      {Math.round(val)}
                    </text>
                  </g>
                );
              });
            })()}
            {yLabel && (
              <text
                x={10}
                y={(height - 20) / 2}
                className="violin-axis-label"
                textAnchor="middle"
                transform={`rotate(-90, 10, ${(height - 20) / 2})`}
              >
                {yLabel}
              </text>
            )}
          </g>
        )}

        {/* Violins */}
        <g className="violins-group">
          {violinPaths.map((vp, idx) => {
            const { kde, stats, centerX, maxWidth, color = `hsl(${idx * 60}, 70%, 50%)` } = vp;
            if (!kde || !kde.length) return null;

            // Map data values to SVG coordinates (vertical orientation)
            // y = height - 40 - ((value - globalMin) / (globalMax - globalMin)) * (height - 60)
            const valueToY = (val) => height - 40 - ((val - globalMin) / (globalMax - globalMin)) * (height - 60);

            // Build violin path: right side (top to bottom) + left side (bottom to top)
            const rightPoints = kde.map(k => ({
              x: centerX + k.y * maxWidth,
              y: valueToY(k.x),
            }));
            const leftPoints = [...kde].reverse().map(k => ({
              x: centerX - k.y * maxWidth,
              y: valueToY(k.x),
            }));

            const allPoints = [...rightPoints, ...leftPoints];
            const pathD = allPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z';

            return (
              <g key={idx}>
                {/* Violin body */}
                <path
                  d={pathD}
                  className="violin-body"
                  fill={color}
                  stroke={color}
                  strokeOpacity={0.8}
                />

                {/* Quartile lines (box plot style) */}
                {showQuartiles && stats && (
                  <>
                    <line
                      className="violin-quartile"
                      x1={centerX - maxWidth * 0.5}
                      x2={centerX + maxWidth * 0.5}
                      y1={valueToY(stats.q1)}
                      y2={valueToY(stats.q1)}
                    />
                    <line
                      className="violin-quartile"
                      x1={centerX - maxWidth * 0.5}
                      x2={centerX + maxWidth * 0.5}
                      y1={valueToY(stats.q3)}
                      y2={valueToY(stats.q3)}
                    />
                  </>
                )}

                {/* Median line */}
                {showMedian && stats && (
                  <line
                    className="violin-median"
                    x1={centerX - maxWidth * 0.7}
                    x2={centerX + maxWidth * 0.7}
                    y1={valueToY(stats.median)}
                    y2={valueToY(stats.median)}
                  />
                )}

                {/* Mean line */}
                {showMean && stats && (
                  <line
                    className="violin-mean"
                    x1={centerX - maxWidth * 0.7}
                    x2={centerX + maxWidth * 0.7}
                    y1={valueToY(stats.mean)}
                    y2={valueToY(stats.mean)}
                  />
                )}

                {/* Label */}
                <text
                  x={centerX}
                  y={height - 25}
                  className="violin-label"
                >
                  {vp.label}
                </text>

                {/* Count label */}
                {stats && (
                  <text
                    x={centerX}
                    y={height - 12}
                    className="violin-label"
                    fontSize={9}
                    fill="var(--color-text-muted, #999)"
                  >
                    n={stats.count}
                  </text>
                )}
              </g>
            );
          })}
        </g>

        {/* X Axis label for vertical */}
        {orientation === 'vertical' && xLabel && (
          <text
            x={width / 2}
            y={height - 5}
            className="violin-axis-label"
            textAnchor="middle"
            fontSize={11}
          >
            {xLabel}
          </text>
        )}
      </svg>

      {/* Legend for zones if provided */}
      {data.some(d => d.zones) && (
        <div style={{ display: 'flex', gap: 16, justifyContent: 'center', marginTop: 8, flexWrap: 'wrap' }}>
          {data.flatMap(d => d.zones || []).map((zone, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
              <span style={{ width: 12, height: 12, borderRadius: 2, background: zone.color }} />
              <span>{zone.label}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

ViolinPlot.propTypes = {
  data: PropTypes.arrayOf(PropTypes.shape({
    label: PropTypes.string.isRequired,
    values: PropTypes.arrayOf(PropTypes.number).isRequired,
    color: PropTypes.string,
    zones: PropTypes.arrayOf(PropTypes.shape({
      label: PropTypes.string,
      color: PropTypes.string,
    })),
  })),
  width: PropTypes.number,
  height: PropTypes.number,
  bandwidth: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  showQuartiles: PropTypes.bool,
  showMedian: PropTypes.bool,
  showMean: PropTypes.bool,
  orientation: PropTypes.oneOf(['vertical', 'horizontal']),
  className: PropTypes.string,
  title: PropTypes.string,
  xLabel: PropTypes.string,
  yLabel: PropTypes.string,
};