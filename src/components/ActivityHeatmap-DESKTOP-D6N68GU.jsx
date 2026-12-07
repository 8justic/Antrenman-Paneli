import React, { useMemo, useState, useRef, useEffect } from 'react';
import PropTypes from 'prop-types';
import './ActivityHeatmap.css';

const ZONE_LABELS = {
  0: 'Yok',
  1: 'Z1: Aktif Toparlanma / Recovery',
  2: 'Z2: Dayanıklılık / Endurance',
  3: 'Z3: Tempo / Threshold',
  4: 'Z4: Laktat Eşiği / Threshold',
  5: 'Z5: VO2max',
  6: 'Z6: Anaerobik / Anaerobic',
  7: 'Z7: Nöromüsküler / Neuromuscular',
};

const ZONE_COLORS = {
  0: 'var(--heatmap-0)',
  1: 'var(--heatmap-1)',
  2: 'var(--heatmap-2)',
  3: 'var(--heatmap-3)',
  4: 'var(--heatmap-4)',
  5: 'var(--heatmap-5)',
  6: 'var(--heatmap-6)',
  7: 'var(--heatmap-7)',
};

/**
 * Training Heatmap - Built with Design System tokens
 * Features:
 * - Month/Year view modes
 * - TSS/Duration/Count metrics
 * - ACWR indicators
 * - Zone distribution
 * - Keyboard navigation, full accessibility
 */
export default function ActivityHeatmap({
  activities = [],
  metric = 'tss', // 'tss' | 'duration' | 'count'
  year = new Date().getFullYear(),
  onDayClick,
  className = '',
  width,
  height,
  defaultView = 'month', // 'month' | 'year'
  showACWR = true,
  showZones = true,
}) {
  const [viewMode, setViewMode] = useState(defaultView);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [showDetails, setShowDetails] = useState(false);
  const [detailDay, setDetailDay] = useState(null);
  const containerRef = useRef(null);

  // ============ COLOR SYSTEM (Design System Tokens) ============
  // Using CSS variables from design system instead of hardcoded colors
  // Heatmap intensity levels map to CSS variables:
  // --heatmap-0: empty day
  // --heatmap-1 to --heatmap-7: intensity levels
  // These are defined in ActivityHeatmap.css using design system tokens

  // Fixed thresholds (standard training thresholds)
  const TSS_THRESHOLDS = [0, 15, 30, 50, 75, 100, 150, 250];
  const DURATION_THRESHOLDS = [0, 900, 1800, 2700, 3600, 5400, 7200, 10800];
  const COUNT_THRESHOLDS = [0, 1, 2, 3, 4, 5, 7, 10];

  const thresholds = useMemo(() => {
    switch (metric) {
      case 'duration': return DURATION_THRESHOLDS;
      case 'count': return COUNT_THRESHOLDS;
      default: return TSS_THRESHOLDS;
    }
  }, [metric]);

  const getLevel = (value, type) => {
    if (value <= 0) return 0;
    const t = type === 'duration' ? DURATION_THRESHOLDS : type === 'count' ? COUNT_THRESHOLDS : TSS_THRESHOLDS;
    if (value < t[1]) return 1;
    if (value < t[2]) return 2;
    if (value < t[3]) return 3;
    if (value < t[4]) return 4;
    if (value < t[5]) return 5;
    if (value < t[6]) return 6;
    return 7;
  };

  // ============ DATA PROCESSING ============
  const dayMap = useMemo(() => {
    const map = new Map();
    const startOfYear = new Date(year, 0, 1);
    const endOfYear = new Date(year, 11, 31, 23, 59, 59);

    let currentDate = new Date(startOfYear);
    while (currentDate <= endOfYear) {
      const key = currentDate.toISOString().split('T')[0];
      map.set(key, { 
        date: new Date(currentDate), 
        tss: 0, 
        duration: 0, 
        count: 0, 
        activities: [],
        zones: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 },
        types: {},
        dominantZone: 0,
        dominantType: null,
      });
      currentDate = new Date(currentDate);
      currentDate.setDate(currentDate.getDate() + 1);
    }

    activities.forEach(act => {
      const actDate = act.start_date_local ? new Date(act.start_date_local) : act.startDate ? new Date(act.startDate) : null;
      if (!actDate || isNaN(actDate.getTime())) return;
      if (actDate < new Date(year, 0, 1) || actDate > new Date(year, 11, 31, 23, 59, 59)) return;

      const key = actDate.toISOString().split('T')[0];
      const day = map.get(key);
      if (!day) return;

      const tss = act.tss || act.training_stress_score || act.icu_training_stress_score || 0;
      const duration = act.moving_time || act.elapsed_time || act.duration || 0;
      const type = (act.type || act.sport || 'Other').toLowerCase();
      const hr = act.average_heartrate || act.avg_hr || 0;
      const ftp = act.ftp || 250;

      day.tss += tss;
      day.duration += duration;
      day.count += 1;
      day.activities.push(act);
      day.types[type] = (day.types[type] || 0) + 1;

      // Estimate zone from HR if available, otherwise from TSS intensity
      let zone = 0;
      if (hr > 0 && ftp > 0) {
        const pct = hr / (ftp * 1.1);
        if (pct < 0.55) zone = 1;
        else if (pct < 0.75) zone = 2;
        else if (pct < 0.90) zone = 3;
        else if (pct < 1.05) zone = 4;
        else if (pct < 1.20) zone = 5;
        else if (pct < 1.50) zone = 6;
        else zone = 7;
      } else if (tss > 0) {
        const intensity = duration > 0 ? (tss / duration) * 3600 : 0;
        if (intensity < 30) zone = 1;
        else if (intensity < 50) zone = 2;
        else if (intensity < 70) zone = 3;
        else if (intensity < 90) zone = 4;
        else if (intensity < 110) zone = 5;
        else if (intensity < 130) zone = 6;
        else zone = 7;
      }
      if (zone > 0) day.zones[zone] = (day.zones[zone] || 0) + 1;

      // Dominant zone
      const maxZone = Math.max(...Object.values(day.zones));
      day.dominantZone = Object.keys(day.zones).find(k => day.zones[k] === maxZone) || 0;

      // Dominant type
      day.dominantType = Object.keys(day.types).reduce((a, b) => day.types[a] > day.types[b] ? a : b, null);
    });

    return map;
  }, [activities, year]);

  // ============ ACWR CALCULATION ============
  const acwrData = useMemo(() => {
    if (!showACWR) return null;
    const days = Array.from(dayMap.values()).sort((a, b) => a.date - b.date);
    const result = [];
    
    days.forEach((day, i) => {
      const acuteStart = Math.max(0, i - 6);
      const acuteLoad = days.slice(acuteStart, i + 1).reduce((s, d) => s + d.tss, 0) / 7;
      const chronicStart = Math.max(0, i - 27);
      const chronicLoad = days.slice(chronicStart, i + 1).reduce((s, d) => s + d.tss, 0) / 28;
      const acwr = chronicLoad > 0 ? acuteLoad / chronicLoad : 0;
      
      let status = 'optimal';
      if (acwr > 1.5) status = 'high-risk';
      else if (acwr > 1.3) status = 'elevated';
      else if (acwr < 0.8) status = 'detraining';
      
      result.push({ date: day.date, key: day.date.toISOString().split('T')[0], acwr, status, acuteLoad, chronicLoad });
    });
    
    return result;
  }, [dayMap, showACWR]);

  // ============ BUILD MONTH WEEKS ============
  const buildMonthWeeks = (month) => {
    const startOfMonth = new Date(year, month, 1);
    const endOfMonth = new Date(year, month + 1, 0, 23, 59, 59);
    const weeks = [];
    let currentWeek = [];

    let currentDate = new Date(startOfMonth);
    const firstDayOfWeek = (currentDate.getDay() + 6) % 7;
    currentDate.setDate(currentDate.getDate() - firstDayOfWeek);

    while (currentDate <= endOfMonth) {
      const dayOfWeek = (currentDate.getDay() + 6) % 7;
      if (dayOfWeek === 0 && currentWeek.length > 0) {
        weeks.push(currentWeek);
        currentWeek = [];
      }

      const key = currentDate.toISOString().split('T')[0];
      const dayData = dayMap.get(key);
      const isCurrentMonth = currentDate.getMonth() === month;
      const isToday = currentDate.toDateString() === new Date().toDateString();

      const acwrInfo = acwrData?.find(a => a.key === key);

      currentWeek.push({
        date: new Date(currentDate),
        key,
        tss: dayData?.tss || 0,
        duration: dayData?.duration || 0,
        count: dayData?.count || 0,
        activities: dayData?.activities || [],
        zones: dayData?.zones || {},
        dominantZone: dayData?.dominantZone || 0,
        dominantType: dayData?.dominantType || null,
        types: dayData?.types || {},
        isCurrentMonth,
        isToday,
        isWeekend: dayOfWeek >= 5,
        acwr: acwrInfo?.acwr || 0,
        acwrStatus: acwrInfo?.status || 'optimal',
      });

      currentDate = new Date(currentDate);
      currentDate.setDate(currentDate.getDate() + 1);
    }
    if (currentWeek.length > 0) weeks.push(currentWeek);
    return weeks;
  };

  const monthWeeks = useMemo(() => buildMonthWeeks(selectedMonth), [selectedMonth, year, dayMap, acwrData]);

  // Weekly summaries
  const weeklySummaries = useMemo(() => {
    return monthWeeks.map(week => {
      const days = week.filter(d => d.isCurrentMonth);
      if (days.length === 0) return { tss: 0, duration: 0, count: 0, avgACWR: 0, days: 0 };
      return {
        tss: days.reduce((s, d) => s + d.tss, 0),
        duration: days.reduce((s, d) => s + d.duration, 0),
        count: days.reduce((s, d) => s + d.count, 0),
        avgACWR: days.reduce((s, d) => s + d.acwr, 0) / days.length,
        days: days.length,
        peakDay: days.reduce((max, d) => d.tss > max.tss ? d : max, days[0]),
      };
    });
  }, [monthWeeks]);

  // Month total
  const monthTotal = useMemo(() => ({
    tss: monthWeeks.reduce((s, w) => s + w.filter(d => d.isCurrentMonth).reduce((a, d) => a + d.tss, 0), 0),
    duration: monthWeeks.reduce((s, w) => s + w.filter(d => d.isCurrentMonth).reduce((a, d) => a + d.duration, 0), 0),
    count: monthWeeks.reduce((s, w) => s + w.filter(d => d.isCurrentMonth).reduce((a, d) => a + d.count, 0), 0),
    days: monthWeeks.reduce((s, w) => s + w.filter(d => d.isCurrentMonth).length, 0),
  }), [monthWeeks]);

  // ============ CONSTANTS ============
  const CELL_SIZE = 36;
  const CELL_GAP = 3;
  const WEEK_LABEL_WIDTH = 55;
  const WEEKLY_BAR_WIDTH = 120;
  const DAY_LABELS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

  // ============ HELPER FUNCTIONS ============
  const formatDate = (date) => date ? date.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '—';
  const formatShortDate = (date) => date ? date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }) : '—';
  
  const formatDuration = (sec) => {
    if (!sec) return '0dk';
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    return h > 0 ? `${h}s ${m}dk` : `${m}dk`;
  };

  const formatTSS = (tss) => tss ? `${Math.round(tss)} TSS` : '—';
  
  const getACWRColor = (status) => {
    switch (status) {
      case 'high-risk': return 'var(--color-danger)';
      case 'elevated': return 'var(--color-warning)';
      case 'detraining': return 'var(--color-accent)';
      default: return 'var(--color-success)';
    }
  };

  const getACWRLabel = (status) => {
    switch (status) {
      case 'high-risk': return 'Yüksek Risk';
      case 'elevated': return 'Dikkat';
      case 'detraining': return 'Detraining';
      default: return 'Optimal';
    }
  };

  // ============ EVENT HANDLERS ============
  const [hoveredDay, setHoveredDay] = useState(null);
  const [hoverPosition, setHoverPosition] = useState({ x: 0, y: 0 });

  const handleMouseEnter = (day, e) => {
    setHoveredDay(day);
    setHoverPosition({ x: e.clientX, y: e.clientY });
  };

  const handleCellClick = (day) => {
    if (day.tss > 0 || day.duration > 0 || day.count > 0) {
      setDetailDay(day);
      setShowDetails(true);
      onDayClick?.(day);
    }
  };

  const handleKeyDown = (e, day) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleCellClick(day);
    }
  };

  // ============ MONTH VIEW ============
  const MonthView = () => {
    const monthName = new Date(year, selectedMonth, 1).toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' });

    return (
      <div className="heatmap-month-view">
        {/* Header */}
        <div className="heatmap-header-bar">
          <div className="heatmap-title">
            <h2>{monthName}</h2>
            <div className="heatmap-month-stats">
              <span>📊 <strong>{monthTotal.tss}</strong> TSS</span>
              <span>⏱️ <strong>{formatDuration(monthTotal.duration)}</strong></span>
              <span>🏃 <strong>{monthTotal.count}</strong> aktivite</span>
              <span>📅 <strong>{monthTotal.days}</strong> gün</span>
              {showACWR && monthWeeks.length > 0 && (
                <span className="heatmap-acwr-badge" style={{ color: getACWRColor(monthWeeks[monthWeeks.length - 1]?.acwrStatus || 'optimal') }}>
                  ACWR: <strong>{monthWeeks[monthWeeks.length - 1]?.acwr?.toFixed(2) || '—'}</strong>
                </span>
              )}
            </div>
          </div>
          
          <div className="heatmap-controls">
            <select
              value={selectedMonth}
              onChange={e => setSelectedMonth(Number(e.target.value))}
              className="heatmap-select"
              aria-label="Ay seç"
            >
              {Array.from({ length: 12 }).map((_, m) => (
                <option key={m} value={m}>
                  {new Date(year, m, 1).toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' })}
                </option>
              ))}
            </select>
            
            <div className="heatmap-view-toggle">
              <button
                className={`heatmap-view-btn ${viewMode === 'month' ? 'active' : ''}`}
                onClick={() => setViewMode('month')}
                title="Aylık görünüm"
                aria-label="Aylık"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                  <line x1="16" y1="2" x2="16" y2="6"/>
                  <line x1="8" y1="2" x2="8" y2="6"/>
                  <line x1="3" y1="10" x2="21" y2="10"/>
                </svg>
              </button>
              <button
                className={`heatmap-view-btn ${viewMode === 'year' ? 'active' : ''}`}
                onClick={() => setViewMode('year')}
                title="Yıllık görünüm"
                aria-label="Yıllık"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                  <line x1="16" y1="2" x2="16" y2="6"/>
                  <line x1="8" y1="2" x2="8" y2="6"/>
                  <line x1="3" y1="10" x2="21" y2="10"/>
                  <line x1="3" y1="14" x2="21" y2="14"/>
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* Weekday Header */}
        <div className="heatmap-weekday-header">
          <div className="heatmap-week-label" />
          {DAY_LABELS.map((day, i) => (
            <div key={i} className={`heatmap-weekday-label ${i >= 5 ? 'weekend' : ''}`}>
              {day}
            </div>
          ))}
          <div className="heatmap-weekly-header">Hafta Özeti</div>
        </div>

        {/* Weeks Grid */}
        <div className="heatmap-weeks-grid" role="grid" aria-label={`${monthName} antrenman takvimi`}>
          {monthWeeks.map((week, wIdx) => {
            const summary = weeklySummaries[wIdx];
            const acwrStatus = summary.days > 0 ? 
              (summary.avgACWR > 1.5 ? 'high-risk' : summary.avgACWR > 1.3 ? 'elevated' : summary.avgACWR < 0.8 ? 'detraining' : 'optimal') : 'optimal';
            const barColor = getACWRColor(acwrStatus);

            return (
              <div key={wIdx} className="heatmap-week-row">
                {/* Week Label */}
                <div className="heatmap-week-label">
                  <span>Hafta {wIdx + 1}</span>
                  <span className="heatmap-week-date-range">
                    {formatShortDate(week[0]?.date)} - {formatShortDate(week[6]?.date)}
                  </span>
                </div>

                {/* Days */}
                {week.map((day, dIdx) => (
                  <div
                    key={day.key}
                    className={`heatmap-cell ${day.tss > 0 ? 'has-activity' : ''} ${!day.isCurrentMonth ? 'other-month' : ''} ${day.isToday ? 'today' : ''} ${day.isWeekend ? 'weekend' : ''}`}
                    role="gridcell"
                    aria-label={`${day.isCurrentMonth ? formatDate(day.date) : 'Diğer ay'}${day.tss > 0 ? ` | ${formatTSS(day.tss)}` : ''}${day.duration > 0 ? ` | ${formatDuration(day.duration)}` : ''}`}
                    tabIndex={day.tss > 0 || day.duration > 0 || day.count > 0 ? 0 : -1}
                    onMouseEnter={(e) => setHoveredDay(day)}
                    onMouseLeave={() => setHoveredDay(null)}
                    onClick={() => handleCellClick(day)}
                    onKeyDown={(e) => handleKeyDown(e, day)}
                  >
                    <div className="heatmap-cell-inner">
                      <span className={`heatmap-day-number ${day.isToday ? 'today' : ''}`}>{day.date.getDate()}</span>
                      {day.tss > 0 && <span className="heatmap-tss-value">{Math.round(day.tss)}</span>}
                      {day.dominantType && <span className="heatmap-type-indicator" style={{ backgroundColor: `var(--heatmap-${getLevel(day.tss, 'tss') + 1})` }} title={day.dominantType} />}
                      {showZones && Object.keys(day.zones).some(z => day.zones[z] > 0) && (
                        <div className="heatmap-zone-mini">
                          {Object.keys(day.zones).filter(z => day.zones[z] > 0).map(z => (
                            <div key={z} className="heatmap-zone-bar" style={{ flex: day.zones[z], backgroundColor: `var(--heatmap-${z})` }} title={ZONE_LABELS[z] + ': ' + day.zones[z]} />
                          ))}
                        </div>
                      )}
                      {day.isToday && <div className="heatmap-today-ring" />}
                    </div>
                  </div>
                ))}

                {/* Weekly Summary Bar */}
                <div className="heatmap-weekly-summary">
                  {showACWR && summary.days > 0 && (
                    <div className="heatmap-acwr-indicator" style={{ backgroundColor: `${barColor}15`, borderColor: `${barColor}40` }}>
                      <div className="heatmap-acwr-dot" style={{ backgroundColor: barColor }} />
                      <span className="heatmap-acwr-value" style={{ color: barColor }}>ACWR {summary.avgACWR.toFixed(2)}</span>
                      <span className="heatmap-acwr-label" style={{ color: barColor }}>{getACWRLabel(acwrStatus)}</span>
                    </div>
                  )}
                  
                  <div className="heatmap-weekly-totals">
                    <div className="heatmap-weekly-row">
                      <span className="heatmap-weekly-tss">{formatTSS(summary.tss)}</span>
                      <span className="heatmap-weekly-days">{summary.days} gün</span>
                    </div>
                    <div className="heatmap-weekly-meta">
                      <span>{formatDuration(summary.duration)}</span>
                      <span>{summary.count} akt.</span>
                    </div>
                    {summary.peakDay && summary.peakDay.tss > 0 && (
                      <div className="heatmap-peak-day">
                        <span>🏆</span>
                        <span>{formatShortDate(summary.peakDay.date)}: {Math.round(summary.peakDay.tss)} TSS</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Month Total Row */}
        <div className="heatmap-month-total">
          <div className="heatmap-month-total-label">
            <span>AY TOPLAMI</span>
            <span className="heatmap-month-avg">Ortalama {monthTotal.days > 0 ? Math.round(monthTotal.tss / monthTotal.days) : 0} TSS/gün</span>
          </div>
          <div className="heatmap-month-total-cells">
            {monthWeeks[0]?.map((_, i) => <div key={i} style={{ width: CELL_SIZE }} />)}
          </div>
          <div className="heatmap-month-total-summary">
            <div className="heatmap-month-total-tss">{formatTSS(monthTotal.tss)}</div>
            <div className="heatmap-month-total-meta">
              <span>{formatDuration(monthTotal.duration)}</span>
              <span>{monthTotal.count} akt.</span>
            </div>
          </div>
        </div>

        {/* Legend */}
        <div className="heatmap-legend">
          <div className="heatmap-legend-gradient-container">
            <span>Daha az</span>
            <div className="heatmap-legend-gradient">
              {Object.keys(ZONE_COLORS).map(l => (
                <div key={l} className="heatmap-legend-segment" style={{ backgroundColor: `var(--heatmap-${l})` }} title={ZONE_LABELS[l] + ': ' + (l === '0' ? 'Yok' : l === '7' ? TSS_THRESHOLDS[6] + '+ TSS' : TSS_THRESHOLDS[Number(l)-1] + '-' + (TSS_THRESHOLDS[Number(l)]-1) + ' TSS')} />
              ))}
            </div>
            <span>Daha fazla</span>
          </div>
          
          <div className="heatmap-legend-items">
            <div className="heatmap-legend-item">
              <div className="heatmap-legend-swatch empty" />
              <span>Boş gün</span>
            </div>
            <div className="heatmap-legend-item">
              <div className="heatmap-legend-swatch other-month" />
              <span>Diğer ay</span>
            </div>
            <div className="heatmap-legend-item">
              <div className="heatmap-legend-swatch today" />
              <span>Bugün</span>
            </div>
            <div className="heatmap-legend-item">
              <div className="heatmap-legend-swatch zones" />
              <span>Zon dağılımı</span>
            </div>
          </div>
          
          {/* Zone meaning descriptions */}
          <div className="heatmap-legend-desc">
            <span>
              <strong>Z1</strong> {ZONE_LABELS[1]}: <span style={{color: 'var(--color-success)'}}>1-14 TSS</span>
            </span>
            <span>
              <strong>Z2</strong> {ZONE_LABELS[2]}: <span style={{color: 'var(--color-success)'}}>15-29 TSS</span>
            </span>
            <span>
              <strong>Z3</strong> {ZONE_LABELS[3]}: <span style={{color: 'var(--color-primary)'}}>30-49 TSS</span>
            </span>
            <span>
              <strong>Z4</strong> {ZONE_LABELS[4]}: <span style={{color: 'var(--color-warning)'}}>50-74 TSS</span>
            </span>
            <span>
              <strong>Z5</strong> {ZONE_LABELS[5]}: <span style={{color: 'var(--color-warning)'}}>75-99 TSS</span>
            </span>
            <span>
              <strong>Z6</strong> {ZONE_LABELS[6]}: <span style={{color: 'var(--color-danger)'}}>100-149 TSS</span>
            </span>
            <span>
              <strong>Z7</strong> {ZONE_LABELS[7]}: <span style={{color: 'var(--color-danger)'}}>150+ TSS</span>
            </span>
          </div>
          
          <div className="heatmap-legend-thresholds">
            <span>TSS Eşikleri: 0 | 15 | 30 | 50 | 75 | 100 | 150 | 250</span>
          </div>
        </div>
      </div>
    );
  };

  // ============ YEAR VIEW ============
  const YearView = () => {
    const CELL_SIZE = 16;
    const MONTHS_PER_ROW = 4;
    const MONTH_NAMES = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

    const allMonthsData = useMemo(() => {
      return Array.from({ length: 12 }).map((_, m) => {
        const startOfMonth = new Date(year, m, 1);
        const firstDayOfWeek = (startOfMonth.getDay() + 6) % 7;
        const daysInMonth = new Date(year, m + 1, 0).getDate();
        const weeks = buildMonthWeeks(m);
        
        const monthlyTotal = weeks.reduce((s, w) => s + w.filter(d => d.isCurrentMonth).reduce((a, d) => a + d.tss, 0), 0);
        const monthlyAvgACWR = weeks.reduce((s, w) => {
          const days = w.filter(d => d.isCurrentMonth);
          return s + (days.length > 0 ? days.reduce((a, d) => a + d.acwr, 0) / days.length : 0);
        }, 0) / weeks.length;

        return { month: m, weeks, name: MONTH_NAMES[m], firstDayOfWeek, daysInMonth, monthlyTotal, monthlyAvgACWR };
      });
    }, [year, dayMap, acwrData]);

    return (
      <div className="heatmap-year-view">
        <div className="heatmap-header-bar">
          <div className="heatmap-title">
            <h2>{year} Yılı Genel Bakış</h2>
            <div className="heatmap-year-stats">
              Toplam <strong>{allMonthsData.reduce((s, m) => s + m.monthlyTotal, 0)}</strong> TSS • 
              {allMonthsData.reduce((s, m) => s + m.weeks.reduce((a, w) => a + w.filter(d => d.isCurrentMonth).reduce((b, d) => b + d.count, 0), 0), 0)} aktivite
            </div>
          </div>
          <div className="heatmap-controls">
            <button 
              className={`heatmap-view-btn ${viewMode === 'month' ? 'active' : ''}`}
              onClick={() => { setViewMode('month'); setSelectedMonth(new Date().getMonth()); }} 
              title="Aylık görünüm"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            </button>
            <button 
              className={`heatmap-view-btn ${viewMode === 'year' ? 'active' : ''}`}
              onClick={() => setViewMode('year')} 
              title="Yıllık görünüm"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="3" y1="14" x2="21" y2="14"/></svg>
            </button>
          </div>
        </div>

        <div className="heatmap-year-grid">
          {allMonthsData.map(({ month, name, firstDayOfWeek, daysInMonth, monthlyTotal, monthlyAvgACWR }) => {
            const monthLevel = getLevel(monthlyTotal, 'tss');
            const monthColor = `var(--heatmap-${monthLevel})`;
            const acwrStatus = monthlyAvgACWR > 1.5 ? 'high-risk' : monthlyAvgACWR > 1.3 ? 'elevated' : monthlyAvgACWR < 0.8 ? 'detraining' : 'optimal';
            const acwrColor = getACWRColor(acwrStatus);

            return (
              <div key={month} className="heatmap-year-month">
                <div className="heatmap-year-month-header">
                  <h4>{name}</h4>
                  <div className="heatmap-year-month-meta">
                    <div className="heatmap-year-month-indicator" style={{ backgroundColor: monthColor }} title={monthlyTotal + ' TSS'} />
                    <span className="heatmap-year-month-tss" style={{ color: monthColor }}>{monthlyTotal} TSS</span>
                    {showACWR && (
                      <span className="heatmap-year-acwr" style={{ backgroundColor: `${acwrColor}15`, color: acwrColor, borderColor: `${acwrColor}40` }}>
                        ACWR {monthlyAvgACWR.toFixed(2)}
                      </span>
                    )}
                  </div>
                </div>
                <div className="heatmap-year-month-grid">
                  {['P', 'S', 'Ç', 'P', 'C', 'C', 'P'].map((d, i) => (
                    <div key={i} className="heatmap-year-weekday-label">{d}</div>
                  ))}
                  {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                    <div key={'empty-' + i} className="heatmap-year-cell empty" />
                  ))}
                  {Array.from({ length: daysInMonth }).map((_, dayIdx) => {
                    const date = new Date(year, month, dayIdx + 1);
                    const key = date.toISOString().split('T')[0];
                    const dayData = dayMap.get(key);
                    const value = dayData?.tss || 0;
                    const isToday = date.toDateString() === new Date().toDateString();
                    const level = getLevel(value, 'tss');

                    return (
                      <div
                        key={key}
                        className={`heatmap-year-cell ${value > 0 ? 'has-activity' : ''} ${isToday ? 'today' : ''}`}
                        style={{ backgroundColor: value > 0 ? `var(--heatmap-${level})` : 'var(--heatmap-0)', borderColor: isToday ? 'var(--color-primary)' : 'transparent' }}
                        title={date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }) + ': ' + (value > 0 ? value + ' TSS' : 'Aktivite yok') + (isToday ? ' (Bugün)' : '')}
                        onClick={() => { setSelectedMonth(month); setViewMode('month'); }}
                        onMouseEnter={(e) => dayData && setHoveredDay({ ...dayData, date: new Date(date) })}
                        onMouseLeave={() => setHoveredDay(null)}
                      >
                        {isToday && <div className="heatmap-year-today-ring" />}
                      </div>
                    );
                  })}
                </div>
                <div className="heatmap-year-month-footer">
                  <span>{monthlyTotal} TSS toplam</span>
                  {showACWR && (
                    <span className="heatmap-year-acwr" style={{ backgroundColor: `${acwrColor}15`, color: acwrColor, borderColor: `${acwrColor}40` }}>
                      ACWR {monthlyAvgACWR.toFixed(2)}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Year Legend */}
        <div className="heatmap-legend">
          <span>Daha az</span>
          <div className="heatmap-legend-gradient">
            {Object.keys(ZONE_COLORS).map(l => (
              <div key={l} className="heatmap-legend-segment" style={{ backgroundColor: `var(--heatmap-${l})` }} title={ZONE_LABELS[l] + ': ' + (l === '0' ? 'Yok' : l === '7' ? TSS_THRESHOLDS[6] + '+ TSS' : TSS_THRESHOLDS[Number(l)-1] + '-' + (TSS_THRESHOLDS[Number(l)]-1) + ' TSS')} />
            ))}
          </div>
          <span>Daha fazla</span>
        </div>
      </div>
    );
  };

  // ============ RENDER ============
  return (
    <div className={`activity-heatmap ${className}`} style={{ width: width || '100%', fontFamily: 'inherit' }} ref={containerRef}>
      <div className="heatmap-container">
        {viewMode === 'month' ? <MonthView /> : <YearView />}

        {/* Detail Panel */}
        {showDetails && detailDay && (
          <div className="heatmap-detail-overlay" onClick={() => { setShowDetails(false); setDetailDay(null); }}>
            <div className="heatmap-detail-panel" onClick={e => e.stopPropagation()}>
              <div className="heatmap-detail-header">
                <div>
                  <h3>{formatDate(detailDay.date)}</h3>
                  <div className="heatmap-detail-meta">
                    <span>{detailDay.isWeekend ? '🏖️ Hafta sonu' : '📅 Hafta içi'}</span>
                    {detailDay.isToday && <span>📍 Bugün</span>}
                    {detailDay.isToday && <span className="heatmap-live-badge">● CANLI</span>}
                  </div>
                </div>
                <button onClick={() => { setShowDetails(false); setDetailDay(null); }} className="heatmap-detail-close" aria-label="Kapat">×</button>
              </div>

              <div className="heatmap-detail-body">
                {/* Main Metrics */}
                <div className="heatmap-detail-metrics">
                  <div className="heatmap-metric-card" style={{ background: 'linear-gradient(135deg, var(--color-success), var(--color-success-light))' }}>
                    <div className="heatmap-metric-label">TSS</div>
                    <div className="heatmap-metric-value">{Math.round(detailDay.tss)}</div>
                    <div className="heatmap-metric-unit">Antrenman Yükü</div>
                  </div>
                  <div className="heatmap-metric-card" style={{ background: 'linear-gradient(135deg, var(--color-accent), var(--color-accent-light))' }}>
                    <div className="heatmap-metric-label">Süre</div>
                    <div className="heatmap-metric-value">{formatDuration(detailDay.duration)}</div>
                    <div className="heatmap-metric-unit">Hareket Süresi</div>
                  </div>
                  <div className="heatmap-metric-card" style={{ background: 'linear-gradient(135deg, var(--color-accent), var(--color-accent-light))' }}>
                    <div className="heatmap-metric-label">Aktivite</div>
                    <div className="heatmap-metric-value">{detailDay.count}</div>
                    <div className="heatmap-metric-unit">O Gün</div>
                  </div>
                </div>

                {/* ACWR & Recovery */}
                {showACWR && detailDay.acwr > 0 && (
                  <div className="heatmap-acwr-card" style={{ backgroundColor: `${getACWRColor(detailDay.acwrStatus)}15`, borderColor: `${getACWRColor(detailDay.acwrStatus)}30` }}>
                    <div className="heatmap-acwr-info">
                      <div className="heatmap-acwr-header">
                        <div className="heatmap-acwr-dot" style={{ backgroundColor: getACWRColor(detailDay.acwrStatus) }} />
                        <span className="heatmap-acwr-value" style={{ color: getACWRColor(detailDay.acwrStatus) }}>ACWR: {detailDay.acwr.toFixed(2)}</span>
                        <span className="heatmap-acwr-status" style={{ backgroundColor: `${getACWRColor(detailDay.acwrStatus)}20`, color: getACWRColor(detailDay.acwrStatus) }}>{getACWRLabel(detailDay.acwrStatus)}</span>
                      </div>
                      <div className="heatmap-acwr-loads">
                        <span>Akut (7g): <strong>{Math.round(detailDay.acuteLoad)} TSS</strong></span>
                        <span>Kronik (28g): <strong>{Math.round(detailDay.chronicLoad)} TSS</strong></span>
                      </div>
                    </div>
                    <div className="heatmap-acwr-ring" style={{ background: `conic-gradient(${getACWRColor(detailDay.acwrStatus)} ${Math.min(100, detailDay.acwr * 50)}%, transparent 0)` }}>
                      <div className="heatmap-acwr-ring-inner">
                        <span style={{ color: getACWRColor(detailDay.acwrStatus) }}>{detailDay.acwr.toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Zone Distribution */}
                {showZones && Object.keys(detailDay.zones).some(z => detailDay.zones[z] > 0) && (
                  <div className="heatmap-zone-distribution">
                    <h4>Zon Dağılımı</h4>
                    <div className="heatmap-zone-bars">
                      {Object.keys(detailDay.zones).filter(z => detailDay.zones[z] > 0).sort((a, b) => a - b).map(z => {
                        const count = detailDay.zones[z];
                        const totalActivities = Object.values(detailDay.zones).reduce((a, b) => a + b, 0);
                        const pct = (count / totalActivities * 100).toFixed(0);
                        return (
                          <div key={z} className="heatmap-zone-bar-row">
                            <div className="heatmap-zone-color" style={{ backgroundColor: `var(--heatmap-${z})` }} />
                            <span className="heatmap-zone-name">{ZONE_LABELS[z]}</span>
                            <div className="heatmap-zone-bar-track">
                              <div className="heatmap-zone-bar-fill" style={{ width: `${pct}%`, backgroundColor: `var(--heatmap-${z})` }} />
                            </div>
                            <span className="heatmap-zone-count">{count} × ({pct}%)</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Activity List */}
                {detailDay.activities.length > 0 && (
                  <div className="heatmap-activity-list">
                    <h4>O Gün Aktiviteleri</h4>
                    <div className="heatmap-activity-items">
                      {detailDay.activities.map((act, idx) => (
                        <div key={idx} className="heatmap-activity-item">
                          <div className="heatmap-activity-type" style={{ backgroundColor: 
                            act.type?.toLowerCase().includes('run') ? 'var(--color-danger)' : 
                            act.type?.toLowerCase().includes('ride') ? 'var(--color-accent)' : 
                            act.type?.toLowerCase().includes('swim') ? 'var(--color-success)' : 'var(--color-accent)' 
                          }} />
                          <div className="heatmap-activity-info">
                            <div className="heatmap-activity-name">{act.name || act.type || 'Aktivite'}</div>
                            <div className="heatmap-activity-details">
                              {act.distance && <span>{Math.round(act.distance / 1000 * 100) / 100} km</span>}
                              {act.moving_time && <span>{Math.floor(act.moving_time / 60)} dk</span>}
                              {act.icu_training_load && <span>{Math.round(act.icu_training_load)} TSS</span>}
                              {act.average_heartrate && <span>{Math.round(act.average_heartrate)} bpm</span>}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

ActivityHeatmap.propTypes = {
  activities: PropTypes.arrayOf(PropTypes.object),
  metric: PropTypes.oneOf(['tss', 'duration', 'count']),
  year: PropTypes.number,
  onDayClick: PropTypes.func,
  className: PropTypes.string,
  width: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  height: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  defaultView: PropTypes.oneOf(['month', 'year']),
  showACWR: PropTypes.bool,
  showZones: PropTypes.bool,
};

ActivityHeatmap.defaultProps = {
  activities: [],
  metric: 'tss',
  year: new Date().getFullYear(),
  onDayClick: null,
  className: '',
  width: null,
  height: null,
  defaultView: 'month',
  showACWR: true,
  showZones: true,
};