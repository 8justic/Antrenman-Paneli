import React, { useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import html2canvas from 'html2canvas';
import './ActivityHeatmap.css';

const ZONE_LABELS = {
  0: 'Yok',
  1: 'Z1: Aktif Toparlanma',
  2: 'Z2: Dayanıklılık',
  3: 'Z3: Tempo',
  4: 'Z4: Laktat Eşiği',
  5: 'Z5: VO2max',
  6: 'Z6: Anaerobik',
  7: 'Z7: Nöromüsküler',
};

const ZONE_COLORS = {
  0: 'var(--zone-0)',
  1: 'var(--zone-1)',
  2: 'var(--zone-2)',
  3: 'var(--zone-3)',
  4: 'var(--zone-4)',
  5: 'var(--zone-5)',
  6: 'var(--zone-6)',
  7: 'var(--zone-7)',
};

// Sequential load ramp – index 0 = no activity
const HEAT_COLORS = {
  0: 'var(--heatmap-0)',
  1: 'var(--heatmap-1)',
  2: 'var(--heatmap-2)',
  3: 'var(--heatmap-3)',
  4: 'var(--heatmap-4)',
  5: 'var(--heatmap-5)',
  6: 'var(--heatmap-6)',
  7: 'var(--heatmap-7)',
};

const SPORT_COLORS = {
  run: 'var(--color-danger)',
  ride: 'var(--color-accent)',
  swim: 'var(--color-success)',
  walk: 'var(--color-primary)',
  hike: 'var(--color-warning)',
  other: 'var(--text-tertiary)',
};

const sportKey = (type = '') => {
  const value = String(type).toLowerCase();
  if (value.includes('run') || value.includes('koş')) return 'run';
  if (value.includes('ride') || value.includes('bike') || value.includes('bisiklet')) return 'ride';
  if (value.includes('swim') || value.includes('yüz')) return 'swim';
  if (value.includes('walk') || value.includes('yürü')) return 'walk';
  if (value.includes('hike') || value.includes('tırman')) return 'hike';
  return 'other';
};

// Local calendar key – never derive it from toISOString(), otherwise days
// shift by one in UTC+ timezones and activities land on the wrong date.
const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

// Soft background tints for ACWR states (CSS color-mix is not an option here
// because the state colors are CSS variables).
const ACWR_BG = {
  'high-risk': 'rgba(239, 68, 68, 0.10)',
  elevated: 'rgba(245, 158, 11, 0.12)',
  detraining: 'rgba(59, 130, 246, 0.10)',
  optimal: 'rgba(16, 185, 129, 0.10)',
  none: 'var(--bg-tertiary)',
};

const getACWRStatus = (acwr) => {
  if (!acwr || acwr <= 0) return 'none';
  if (acwr > 1.5) return 'high-risk';
  if (acwr > 1.3) return 'elevated';
  if (acwr < 0.8) return 'detraining';
  return 'optimal';
};

const getACWRColor = (status) => {
  switch (status) {
    case 'high-risk': return 'var(--color-danger)';
    case 'elevated': return 'var(--color-warning)';
    case 'detraining': return 'var(--color-primary)';
    case 'optimal': return 'var(--color-success)';
    default: return 'var(--text-muted)';
  }
};

const getACWRLabel = (status) => {
  switch (status) {
    case 'high-risk': return 'Yüksek Risk';
    case 'elevated': return 'Dikkat';
    case 'detraining': return 'Düşük Yük';
    case 'optimal': return 'Optimal';
    default: return 'Veri yok';
  }
};

const MonthIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);

const YearIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
    <line x1="3" y1="14" x2="21" y2="14" />
    <line x1="3" y1="18" x2="21" y2="18" />
  </svg>
);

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
  onDayClick = null,
  className = '',
  width = null,
  height = null,
  defaultView = 'month', // 'month' | 'year'
  showACWR = true,
  showZones = true,
}) {
  const [viewMode, setViewMode] = useState(defaultView);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [showDetails, setShowDetails] = useState(false);
  const [detailDay, setDetailDay] = useState(null);
  const [showWeeklyWrap, setShowWeeklyWrap] = useState(false);
  const [showMonthlyWrap, setShowMonthlyWrap] = useState(false);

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
      const key = dateKey(currentDate);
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

      const key = dateKey(actDate);
      const day = map.get(key);
      if (!day) return;

      const tss = act.tss || act.training_stress_score || act.icu_training_stress_score || act.icu_training_load || 0;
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
    const todayIndex = days.findIndex(d => dateKey(d.date) === dateKey(new Date()));
    const result = [];

    days.forEach((day, i) => {
      // Future days reuse the windows ending today, so the ratio doesn't
      // decay just because the calendar moves forward.
      const refIndex = todayIndex >= 0 ? Math.min(i, todayIndex) : i;
      const acuteWindow = days.slice(Math.max(0, refIndex - 6), refIndex + 1);
      const chronicWindow = days.slice(Math.max(0, refIndex - 27), refIndex + 1);
      const acuteLoad = acuteWindow.reduce((s, d) => s + d.tss, 0) / acuteWindow.length;
      const chronicLoad = chronicWindow.reduce((s, d) => s + d.tss, 0) / chronicWindow.length;
      const acwr = chronicLoad > 0 ? acuteLoad / chronicLoad : 0;
      const status = getACWRStatus(acwr);

      result.push({ date: day.date, key: dateKey(day.date), acwr, status, acuteLoad, chronicLoad });
    });

    return result;
  }, [dayMap, showACWR]);

  // ============ BUILD MONTH WEEKS ============
  const buildMonthWeeks = (month) => {
    const startOfMonth = new Date(year, month, 1);
    const endOfMonth = new Date(year, month + 1, 0, 23, 59, 59);
    const weeks = [];
    let currentWeek = [];

    const pushDay = (date) => {
      const key = dateKey(date);
      const dayData = dayMap.get(key);
      const dayOfWeek = (date.getDay() + 6) % 7;
      const acwrInfo = acwrData?.find(a => a.key === key);

      currentWeek.push({
        date: new Date(date),
        key,
        tss: dayData?.tss || 0,
        duration: dayData?.duration || 0,
        count: dayData?.count || 0,
        activities: dayData?.activities || [],
        zones: dayData?.zones || {},
        dominantZone: dayData?.dominantZone || 0,
        dominantType: dayData?.dominantType || null,
        types: dayData?.types || {},
        isCurrentMonth: date.getMonth() === month,
        isToday: date.toDateString() === new Date().toDateString(),
        isWeekend: dayOfWeek >= 5,
        acwr: acwrInfo?.acwr || 0,
        acwrStatus: acwrInfo?.status || 'none',
        acuteLoad: acwrInfo?.acuteLoad || 0,
        chronicLoad: acwrInfo?.chronicLoad || 0,
      });
    };

    let currentDate = new Date(startOfMonth);
    const firstDayOfWeek = (currentDate.getDay() + 6) % 7;
    currentDate.setDate(currentDate.getDate() - firstDayOfWeek);

    while (currentDate <= endOfMonth) {
      const dayOfWeek = (currentDate.getDay() + 6) % 7;
      if (dayOfWeek === 0 && currentWeek.length > 0) {
        weeks.push(currentWeek);
        currentWeek = [];
      }

      pushDay(currentDate);
      currentDate = new Date(currentDate);
      currentDate.setDate(currentDate.getDate() + 1);
    }

    // Son haftayı her zaman 7 güne tamamla; aksi halde hafta özeti
    // sütunu ızgaranın ortasına kayıyor.
    while (currentWeek.length > 0 && currentWeek.length < 7) {
      pushDay(currentDate);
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
      const activeDays = days.filter(d => d.count > 0);
      // Use the last active day of the week: that is the load ratio the
      // athlete actually carried into the weekend / next week.
      const acwrRef = activeDays.length > 0 ? activeDays[activeDays.length - 1] : null;
      const acwr = acwrRef?.acwr || 0;
      return {
        tss: days.reduce((s, d) => s + d.tss, 0),
        duration: days.reduce((s, d) => s + d.duration, 0),
        count: days.reduce((s, d) => s + d.count, 0),
        activeDays: activeDays.length,
        acwr,
        acwrStatus: getACWRStatus(acwr),
        days: days.length,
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
  const DAY_LABELS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

  // ============ HELPER FUNCTIONS ============
  const formatDate = (date) => date ? date.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '—';
  const formatShortDate = (date) => date ? date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }) : '—';

  const formatDuration = (sec) => {
    if (!sec) return '0dk';
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    return h > 0 ? `${h}sa ${m}dk` : `${m}dk`;
  };

  const formatTSS = (tss) => tss ? `${Math.round(tss)} TSS` : '—';

  const getCellStyle = (tss) => {
    if (!tss) return undefined;
    const level = getLevel(tss, 'tss');
    return {
      '--cell-bg': HEAT_COLORS[level],
      '--cell-ink': level >= 4 ? 'var(--heatmap-ink-strong)' : 'var(--heatmap-ink-soft)',
    };
  };

  const getThresholdLabel = (level) => {
    if (level <= 0) return 'Aktivite yok';
    if (level >= 7) return `${TSS_THRESHOLDS[6]}+ TSS`;
    return `${TSS_THRESHOLDS[level - 1]}–${TSS_THRESHOLDS[level] - 1} TSS`;
  };

  // ============ EVENT HANDLERS ============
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

  // ============ SHARED UI ============
  const renderViewToggle = () => (
    <div className="heatmap-view-toggle" role="group" aria-label="Görünüm seçimi">
      <button
        type="button"
        className={`heatmap-view-btn ${viewMode === 'month' ? 'active' : ''}`}
        onClick={() => setViewMode('month')}
        title="Aylık görünüm"
        aria-label="Aylık görünüm"
        aria-pressed={viewMode === 'month'}
      >
        <MonthIcon />
        Takvim
      </button>
      <button
        type="button"
        className={`heatmap-view-btn ${viewMode === 'year' ? 'active' : ''}`}
        onClick={() => setViewMode('year')}
        title="Yıllık görünüm"
        aria-label="Yıllık görünüm"
        aria-pressed={viewMode === 'year'}
      >
        <YearIcon />
        Yıl
      </button>
    </div>
  );

  const renderLegend = () => (
    <div className="heatmap-legend">
      <div className="heatmap-legend-scale">
        <span className="heatmap-legend-caption">Günlük yük</span>
        <span>Az</span>
        <div className="heatmap-legend-gradient">
          {[1, 2, 3, 4, 5, 6, 7].map(level => (
            <div
              key={level}
              className="heatmap-legend-segment"
              style={{ backgroundColor: HEAT_COLORS[level] }}
              title={getThresholdLabel(level)}
            />
          ))}
        </div>
        <span>Çok</span>
      </div>
      <div className="heatmap-legend-items">
        <span className="heatmap-legend-item">
          <span className="heatmap-legend-swatch empty" />
          Aktivite yok
        </span>
        <span className="heatmap-legend-item">
          <span className="heatmap-legend-swatch type" />
          Spor türü
        </span>
        <span className="heatmap-legend-item">
          <span className="heatmap-legend-swatch today" />
          Bugün
        </span>
      </div>
      <p className="heatmap-legend-note">
        Renk koyulaştıkça günlük antrenman yükü (TSS) artar. Ayrıntı için bir güne tıklayın.
      </p>
    </div>
  );

  // ============ MONTH VIEW ============
  const MonthView = () => {
    const monthName = new Date(year, selectedMonth, 1).toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' });
    // Ayın son boş/gelecek haftası değil, en son antrenman içeren hafta
    const lastActiveSummary = [...weeklySummaries].reverse().find(s => s.acwr > 0);
    const monthACWR = lastActiveSummary?.acwr || 0;
    const monthACWRStatus = lastActiveSummary?.acwrStatus || 'none';
    const monthAvg = monthTotal.days > 0 ? Math.round(monthTotal.tss / monthTotal.days) : 0;

    return (
      <div className="heatmap-month-view">
        {/* Header */}
        <div className="heatmap-header-bar">
          <div className="heatmap-title">
            <h2>{monthName}</h2>
            <div className="heatmap-month-stats">
              <span><strong>{Math.round(monthTotal.tss)}</strong> TSS</span>
              <span><strong>{formatDuration(monthTotal.duration)}</strong></span>
              <span><strong>{monthTotal.count}</strong> aktivite</span>
              <span><strong>{monthTotal.days}</strong> gün</span>
              {showACWR && (
                <span className="heatmap-acwr-badge" style={{ color: getACWRColor(monthACWRStatus) }}>
                  <span className="heatmap-acwr-badge-dot" style={{ backgroundColor: getACWRColor(monthACWRStatus) }} />
                  ACWR <strong>{monthACWR ? monthACWR.toFixed(2) : '—'}</strong>
                  {monthACWR > 0 && <span>· {getACWRLabel(monthACWRStatus)}</span>}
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
            {renderViewToggle()}
            <div className="heatmap-wrap-buttons">
              <button
                type="button"
                className="heatmap-wrap-btn"
                onClick={() => setShowWeeklyWrap(true)}
                title="Haftalık Wrapped raporu"
                aria-label="Haftalık Wrapped raporu"
              >
                📊 Haftalık Wrapped
              </button>
              <button
                type="button"
                className="heatmap-wrap-btn heatmap-wrap-btn-monthly"
                onClick={() => setShowMonthlyWrap(true)}
                title="Aylık Wrapped raporu"
                aria-label="Aylık Wrapped raporu"
              >
                🗓️ Aylık Wrapped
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
          <div className="heatmap-weekly-header">Hafta özeti</div>
        </div>

        {/* Weeks Grid */}
        <div className="heatmap-weeks-grid" role="grid" aria-label={`${monthName} antrenman takvimi`}>
          {monthWeeks.map((week, wIdx) => {
            const summary = weeklySummaries[wIdx];
            const acwrStatus = summary.acwrStatus;
            const barColor = getACWRColor(acwrStatus);

            return (
              <div key={wIdx} className="heatmap-week-row">
                <div className="heatmap-week-label">
                  <span className="heatmap-week-number">H{wIdx + 1}</span>
                  <span className="heatmap-week-date-range">
                    {formatShortDate(week[0]?.date)} – {formatShortDate(week[6]?.date)}
                  </span>
                </div>

                {week.map(day => (
                  <div
                    key={day.key}
                    className={`heatmap-cell ${day.tss > 0 ? 'has-activity' : ''} ${!day.isCurrentMonth ? 'other-month' : ''} ${day.isToday ? 'today' : ''} ${day.isWeekend ? 'weekend' : ''}`}
                    role="gridcell"
                    style={getCellStyle(day.tss)}
                    aria-label={`${day.isCurrentMonth ? formatDate(day.date) : 'Diğer ay'}${day.tss > 0 ? ` | ${formatTSS(day.tss)}` : ''}${day.duration > 0 ? ` | ${formatDuration(day.duration)}` : ''}${day.count > 0 ? ` | ${day.count} aktivite` : ''}`}
                    title={day.isCurrentMonth ? `${formatDate(day.date)}${day.tss > 0 ? ` · ${formatTSS(day.tss)}` : ' · Aktivite yok'}` : ''}
                    tabIndex={day.isCurrentMonth && (day.tss > 0 || day.duration > 0 || day.count > 0) ? 0 : -1}
                    onClick={() => handleCellClick(day)}
                    onKeyDown={(e) => handleKeyDown(e, day)}
                  >
                    <div className="heatmap-cell-inner">
                      <span className="heatmap-day-number">{day.date.getDate()}</span>
                      {day.tss > 0 && <span className="heatmap-tss-value">{Math.round(day.tss)}</span>}
                      {day.dominantType && (
                        <span
                          className="heatmap-type-dot"
                          style={{ backgroundColor: SPORT_COLORS[sportKey(day.dominantType)] }}
                          title={day.dominantType}
                        />
                      )}
                      {showZones && Object.keys(day.zones).some(z => day.zones[z] > 0) && (
                        <div className="heatmap-zone-mini">
                          {Object.keys(day.zones).filter(z => day.zones[z] > 0).map(z => (
                            <div
                              key={z}
                              className="heatmap-zone-bar"
                              style={{ flex: day.zones[z], backgroundColor: ZONE_COLORS[z] }}
                              title={ZONE_LABELS[z] + ': ' + day.zones[z]}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {/* Weekly Summary */}
                <div className="heatmap-weekly-summary">
                  {showACWR && summary.acwr > 0 ? (
                    <div className="heatmap-acwr-indicator" style={{ color: barColor }}>
                      <span className="heatmap-acwr-dot" style={{ backgroundColor: barColor }} />
                      <span className="heatmap-week-acwr-value">ACWR {summary.acwr.toFixed(2)}</span>
                      <span className="heatmap-week-acwr-label">{getACWRLabel(acwrStatus)}</span>
                    </div>
                  ) : (
                    <span className="heatmap-weekly-empty">{summary.count === 0 ? 'Hafta boş' : 'ACWR —'}</span>
                  )}
                  <div className="heatmap-weekly-totals">
                    <strong>{Math.round(summary.tss)} TSS</strong> · {formatDuration(summary.duration)}
                  </div>
                  <div className="heatmap-weekly-meta">
                    {summary.count} aktivite · {summary.activeDays}/{summary.days} gün
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Month Total */}
        <div className="heatmap-month-total">
          <span className="heatmap-month-total-label">Ay toplamı</span>
          <div className="heatmap-month-total-stats">
            <span><strong>{Math.round(monthTotal.tss)}</strong> TSS</span>
            <span><strong>{formatDuration(monthTotal.duration)}</strong></span>
            <span><strong>{monthTotal.count}</strong> aktivite</span>
            <span><strong>{monthTotal.days}</strong> gün</span>
            <span>Ort. <strong>{monthAvg}</strong> TSS/gün</span>
          </div>
        </div>

        {renderLegend()}
      </div>
    );
  };

  // ============ YEAR VIEW ============
  const MONTH_NAMES = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

  const yearMonths = useMemo(() => {
    return Array.from({ length: 12 }).map((_, m) => {
      const startOfMonth = new Date(year, m, 1);
      const firstDayOfWeek = (startOfMonth.getDay() + 6) % 7;
      const daysInMonth = new Date(year, m + 1, 0).getDate();
      const monthDays = Array.from(dayMap.values())
        .filter(d => d.date.getFullYear() === year && d.date.getMonth() === m);
      const activeDays = monthDays.filter(d => d.count > 0);
      const lastActive = activeDays[activeDays.length - 1];
      const lastAcwr = lastActive && acwrData
        ? acwrData.find(a => a.key === dateKey(lastActive.date))
        : null;
      const monthlyACWR = lastAcwr?.acwr || 0;

      return {
        month: m,
        name: MONTH_NAMES[m],
        firstDayOfWeek,
        daysInMonth,
        tss: monthDays.reduce((s, d) => s + d.tss, 0),
        duration: monthDays.reduce((s, d) => s + d.duration, 0),
        count: monthDays.reduce((s, d) => s + d.count, 0),
        acwr: monthlyACWR,
        acwrStatus: getACWRStatus(monthlyACWR),
      };
    });
  }, [year, dayMap, acwrData]);

  const yearTotal = useMemo(() => ({
    tss: yearMonths.reduce((s, m) => s + m.tss, 0),
    duration: yearMonths.reduce((s, m) => s + m.duration, 0),
    count: yearMonths.reduce((s, m) => s + m.count, 0),
  }), [yearMonths]);

  const handleDownloadYearlyPNG = async () => {
    downloadYearlyPNG();
  };

  const YearView = () => (
    <div className="heatmap-year-view" key={selectedMonth}>
      <div className="heatmap-header-bar">
        <div className="heatmap-title">
          <h2>{year} Yılı</h2>
          <div className="heatmap-year-stats">
            Toplam <strong>{Math.round(yearTotal.tss)}</strong> TSS · <strong>{yearTotal.count}</strong> aktivite · <strong>{formatDuration(yearTotal.duration)}</strong>
          </div>
        </div>
        <div className="heatmap-year-actions">
          <button
            type="button"
            className="heatmap-wrap-download"
            onClick={handleDownloadYearlyPNG}
            title="Yıllık Wrapped olarak PNG indir"
            aria-label="Yıllık Wrapped PNG indir"
          >
            📥
          </button>
        </div>

        <div className="heatmap-controls">{renderViewToggle()}</div>
      </div>

      <div className="heatmap-year-grid">
        {yearMonths.map(({ month, name, firstDayOfWeek, daysInMonth, tss, count, acwr, acwrStatus }) => {
          const acwrColor = getACWRColor(acwrStatus);

          return (
            <div key={month} className="heatmap-year-month">
              <div className="heatmap-year-month-header">
                <h4>{name}</h4>
                <span className={`heatmap-year-month-tss ${tss === 0 ? 'empty' : ''}`}>
                  {tss > 0 ? `${Math.round(tss)} TSS` : '—'}
                </span>
              </div>

              <div className="heatmap-year-month-grid">
                {DAY_LABELS.map(d => (
                  <div key={d} className="heatmap-year-weekday-label">{d}</div>
                ))}
                {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                  <div key={`empty-${i}`} className="heatmap-year-cell empty" aria-hidden="true" />
                ))}
                {Array.from({ length: daysInMonth }).map((_, dayIdx) => {
                  const date = new Date(year, month, dayIdx + 1);
                  const key = dateKey(date);
                  const dayData = dayMap.get(key);
                  const value = dayData?.tss || 0;
                  const level = getLevel(value, 'tss');
                  const isToday = date.toDateString() === new Date().toDateString();
                  const tooltip = `${date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })}: ${value > 0 ? `${Math.round(value)} TSS` : 'Aktivite yok'}${isToday ? ' (Bugün)' : ''}`;

                  return (
                    <button
                      key={key}
                      type="button"
                      className={`heatmap-year-cell ${value > 0 ? 'has-activity' : ''} ${isToday ? 'today' : ''}`}
                      style={{
                        backgroundColor: HEAT_COLORS[level],
                        color: level >= 4 ? 'var(--heatmap-ink-strong)' : 'var(--heatmap-ink-soft)',
                      }}
                      title={tooltip}
                      aria-label={tooltip}
                      onClick={() => { setSelectedMonth(month); setViewMode('month'); }}
                    >
                      {isToday && <span className="heatmap-year-today-ring" />}
                    </button>
                  );
                })}
              </div>

              <div className="heatmap-year-month-footer">
                <span>{count > 0 ? `${count} aktivite` : 'Aktivite yok'}</span>
                {showACWR && acwr > 0 && (
                  <span className="heatmap-year-acwr" style={{ backgroundColor: ACWR_BG[acwrStatus], color: acwrColor }}>
                    <span className="heatmap-year-acwr-dot" style={{ backgroundColor: acwrColor }} />
                    ACWR {acwr.toFixed(2)}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {renderLegend()}
    </div>
  );

  // ============ WEEKLY WRAPPED MODAL ============
  const WeeklyWrapModal = () => {
    const lastWeek = [...monthWeeks].reverse().find(w => w.some(d => d.count > 0));
    if (!lastWeek) return null;

    const weekTSS = lastWeek.reduce((s, d) => s + d.tss, 0);

    const handleDownloadWeeklyPNG = async () => {
      downloadWeeklyPNG();
    };
    const weekDuration = lastWeek.reduce((s, d) => s + d.duration, 0);
    const weekCount = lastWeek.reduce((s, d) => s + d.count, 0);
    const activeDays = lastWeek.filter(d => d.count > 0).length;
    const weekDates = lastWeek
      .filter(d => d.isCurrentMonth)
      .map(d => d.date)
      .filter(Boolean);
    const weekStart = weekDates.length > 0 ? weekDates[0] : null;
    const weekEnd = weekDates.length > 0 ? weekDates[weekDates.length - 1] : null;

    return (
      <div className="heatmap-wrap-overlay" data-view="weekly" key={selectedMonth} onClick={() => setShowWeeklyWrap(false)}>
        <div className="heatmap-wrap-panel" onClick={e => e.stopPropagation()}>
          <div className="heatmap-wrap-header">
            <div className="heatmap-wrap-header-actions">
              <button
                type="button"
                className="heatmap-wrap-download"
                onClick={handleDownloadWeeklyPNG}
                title="Haftalık Wrapped olarak PNG indir"
                aria-label="Haftalık Wrapped PNG indir"
              >
                📥
              </button>
              <button
                type="button"
                className="heatmap-wrap-close"
                onClick={() => setShowWeeklyWrap(false)}
                aria-label="Kapat"
              >
                ×
              </button>
            </div>
            <h3 className="heatmap-wrap-title">Haftalık Wrapped</h3>
          </div>
          <div className="heatmap-wrap-body">
            <div className="heatmap-wrap-date">
              {weekStart && weekEnd
                ? `${formatShortDate(weekStart)} – ${formatShortDate(weekEnd)}`
                : 'Bu hafta'}
            </div>
            <div className="heatmap-wrap-stats">
              <div className="heatmap-wrap-stat">
                <span className="heatmap-wrap-value">{Math.round(weekTSS)}</span>
                <span className="heatmap-wrap-label">Toplam TSS</span>
              </div>
              <div className="heatmap-wrap-stat">
                <span className="heatmap-wrap-value">{formatDuration(weekDuration)}</span>
                <span className="heatmap-wrap-label">Toplam Süre</span>
              </div>
              <div className="heatmap-wrap-stat">
                <span className="heatmap-wrap-value">{weekCount}</span>
                <span className="heatmap-wrap-label">Aktivite</span>
              </div>
              <div className="heatmap-wrap-stat">
                <span className="heatmap-wrap-value">{activeDays}</span>
                <span className="heatmap-wrap-label">Etkin Gün</span>
              </div>
            </div>
            <div className="heatmap-wrap-activities">
              {lastWeek
                .filter(d => d.count > 0)
                .flatMap(d => d.activities)
                .slice(0, 6)
                .map((act, idx) => (
                  <div key={idx} className="heatmap-wrap-activity">
                    <div className="heatmap-wrap-activity-dot" style={{ backgroundColor: SPORT_COLORS[sportKey(act.type || act.sport)] }} />
                    <div className="heatmap-wrap-activity-info">
                      <div className="heatmap-wrap-activity-name">{act.name || act.type || 'Aktivite'}</div>
                      <div className="heatmap-wrap-activity-details">
                        {act.distance && <span>{Math.round(act.distance / 1000 * 100) / 100} km</span>}
                        {act.moving_time && <span>{Math.floor(act.moving_time / 60)} dk</span>}
                        {(act.icu_training_load || act.tss) && <span>{Math.round(act.icu_training_load || act.tss)} TSS</span>}
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>
    );
  };

  // ============ MONTHLY WRAPPED MODAL ============
  const MonthlyWrapModal = () => {
    const monthTSS = monthTotal.tss;

    const handleDownloadMonthlyPNG = async () => {
      downloadMonthlyPNG();
    };
    const monthDuration = monthTotal.duration;
    const monthCount = monthTotal.count;
    const monthDays = monthTotal.days;
    const monthAvg = monthDays > 0 ? Math.round(monthTSS / monthDays) : 0;
    const activeDays = monthWeeks.reduce((s, w) => s + w.filter(d => d.count > 0).length, 0);

    const allActivities = monthWeeks.flatMap(w =>
      w.filter(d => d.isCurrentMonth).flatMap(d => d.activities)
    );

    const topActivity = allActivities
      .reduce((acc, act) => {
        const key = act.name || act.type || 'Aktivite';
        acc[key] = (acc[key] || 0) + 1;
        return acc;
      }, {});

    const topName = Object.entries(topActivity).sort((a, b) => b[1] - a[1])[0]?.[0] || '—';

    return (
      <div className="heatmap-wrap-overlay" data-view="monthly" key={selectedMonth} onClick={() => setShowMonthlyWrap(false)}>
        <div className="heatmap-wrap-panel" onClick={e => e.stopPropagation()}>
          <div className="heatmap-wrap-header">
            <div className="heatmap-wrap-header-actions">
              <button
                type="button"
                className="heatmap-wrap-download"
                onClick={handleDownloadMonthlyPNG}
                title="Aylık Wrapped olarak PNG indir"
                aria-label="Aylık Wrapped PNG indir"
              >
                📥
              </button>
              <button
                type="button"
                className="heatmap-wrap-close"
                onClick={() => setShowMonthlyWrap(false)}
                aria-label="Kapat"
              >
                ×
              </button>
            </div>
            <h3 className="heatmap-wrap-title">Aylık Wrapped</h3>
          </div>
          <div className="heatmap-wrap-body">
            <div className="heatmap-wrap-date">
              {new Date(year, selectedMonth, 1).toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' })}
            </div>
            <div className="heatmap-wrap-stats">
              <div className="heatmap-wrap-stat">
                <span className="heatmap-wrap-value">{Math.round(monthTSS)}</span>
                <span className="heatmap-wrap-label">Toplam TSS</span>
              </div>
              <div className="heatmap-wrap-stat">
                <span className="heatmap-wrap-value">{formatDuration(monthDuration)}</span>
                <span className="heatmap-wrap-label">Toplam Süre</span>
              </div>
              <div className="heatmap-wrap-stat">
                <span className="heatmap-wrap-value">{monthCount}</span>
                <span className="heatmap-wrap-label">Aktivite</span>
              </div>
              <div className="heatmap-wrap-stat">
                <span className="heatmap-wrap-value">{activeDays}</span>
                <span className="heatmap-wrap-label">Etkin Gün</span>
              </div>
              <div className="heatmap-wrap-stat">
                <span className="heatmap-wrap-value">{monthAvg}</span>
                <span className="heatmap-wrap-label">Ort. TSS/Gün</span>
              </div>
              <div className="heatmap-wrap-stat">
                <span className="heatmap-wrap-value">{topName}</span>
                <span className="heatmap-wrap-label">En Çok Yapılan</span>
              </div>
            </div>
            <div className="heatmap-wrap-activities">
              {allActivities.slice(0, 8).map((act, idx) => (
                <div key={idx} className="heatmap-wrap-activity">
                  <div className="heatmap-wrap-activity-dot" style={{ backgroundColor: SPORT_COLORS[sportKey(act.type || act.sport)] }} />
                  <div className="heatmap-wrap-activity-info">
                    <div className="heatmap-wrap-activity-name">{act.name || act.type || 'Aktivite'}</div>
                    <div className="heatmap-wrap-activity-details">
                      {act.distance && <span>{Math.round(act.distance / 1000 * 100) / 100} km</span>}
                      {act.moving_time && <span>{Math.floor(act.moving_time / 60)} dk</span>}
                      {(act.icu_training_load || act.tss) && <span>{Math.round(act.icu_training_load || act.tss)} TSS</span>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  };

  // ============ RENDER ============
  return (
    <div className={`activity-heatmap ${className}`} style={{ width: width || '100%', fontFamily: 'inherit' }}>
      <div className="heatmap-container">
        {viewMode === 'month' ? <MonthView /> : <YearView />}

        {showWeeklyWrap && <WeeklyWrapModal />}
        {showMonthlyWrap && <MonthlyWrapModal />}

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
                  <div className="heatmap-metric-card tss">
                    <div className="heatmap-metric-label">TSS</div>
                    <div className="heatmap-metric-value">{Math.round(detailDay.tss)}</div>
                    <div className="heatmap-metric-unit">Antrenman Yükü</div>
                  </div>
                  <div className="heatmap-metric-card duration">
                    <div className="heatmap-metric-label">Süre</div>
                    <div className="heatmap-metric-value">{formatDuration(detailDay.duration)}</div>
                    <div className="heatmap-metric-unit">Hareket Süresi</div>
                  </div>
                  <div className="heatmap-metric-card count">
                    <div className="heatmap-metric-label">Aktivite</div>
                    <div className="heatmap-metric-value">{detailDay.count}</div>
                    <div className="heatmap-metric-unit">O Gün</div>
                  </div>
                </div>

                {/* ACWR & Recovery */}
                {showACWR && detailDay.acwr > 0 && Number.isFinite(detailDay.acuteLoad) && (
                  <div
                    className="heatmap-acwr-card"
                    style={{ backgroundColor: ACWR_BG[detailDay.acwrStatus] || ACWR_BG.none }}
                  >
                    <div className="heatmap-acwr-info">
                      <div className="heatmap-acwr-header">
                        <div className="heatmap-acwr-dot" style={{ backgroundColor: getACWRColor(detailDay.acwrStatus) }} />
                        <span className="heatmap-acwr-value" style={{ color: getACWRColor(detailDay.acwrStatus) }}>ACWR: {detailDay.acwr.toFixed(2)}</span>
                        <span className="heatmap-acwr-status" style={{ backgroundColor: ACWR_BG[detailDay.acwrStatus] || ACWR_BG.none, color: getACWRColor(detailDay.acwrStatus) }}>{getACWRLabel(detailDay.acwrStatus)}</span>
                      </div>
                      <div className="heatmap-acwr-loads">
                        <span>Akut (7g): <strong>{Math.round(detailDay.acuteLoad || 0)} TSS</strong></span>
                        <span>Kronik (28g): <strong>{Math.round(detailDay.chronicLoad || 0)} TSS</strong></span>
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
                            <div className="heatmap-zone-color" style={{ backgroundColor: ZONE_COLORS[z] }} />
                            <span className="heatmap-zone-name">{ZONE_LABELS[z]}</span>
                            <div className="heatmap-zone-bar-track">
                              <div className="heatmap-zone-bar-fill" style={{ width: `${pct}%`, backgroundColor: ZONE_COLORS[z] }} />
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
                          <div className="heatmap-activity-type" style={{ backgroundColor: SPORT_COLORS[sportKey(act.type || act.sport)] }} />
                          <div className="heatmap-activity-info">
                            <div className="heatmap-activity-name">{act.name || act.type || 'Aktivite'}</div>
                            <div className="heatmap-activity-details">
                              {act.distance && <span>{Math.round(act.distance / 1000 * 100) / 100} km</span>}
                              {act.moving_time && <span>{Math.floor(act.moving_time / 60)} dk</span>}
                              {(act.icu_training_load || act.tss) && <span>{Math.round(act.icu_training_load || act.tss)} TSS</span>}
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

// ============ WRAPPED PNG DISA AKTARIM ============
// Modallerde kartın kendisi yakalanır; karartılmış tam ekran arka plan PNG'ye
// girmesin. İndirme/kapat düğmeleri ve görünüm seçici de görsele dahil edilmez.
const IGNORED_EXPORT_CLASSES = ['heatmap-wrap-download', 'heatmap-wrap-close', 'heatmap-controls'];

const today = () => new Date().toISOString().split('T')[0];

const exportPNG = async ({ selector, innerSelector, fileName, solidBackground }) => {
  const root = document.querySelector(selector);
  if (!root) return;
  const target = (innerSelector && root.querySelector(innerSelector)) || root;
  try {
    const canvas = await html2canvas(target, {
      backgroundColor: solidBackground ? getComputedStyle(document.body).backgroundColor : null,
      scale: 2,
      useCORS: true,
      ignoreElements: (el) => IGNORED_EXPORT_CLASSES.some((cls) => el.classList?.contains(cls)),
    });
    const link = document.createElement('a');
    link.download = fileName;
    link.href = canvas.toDataURL('image/png');
    link.click();
  } catch (error) {
    console.error('Wrapped PNG indirilemedi:', error);
  }
};

const downloadWeeklyPNG = () =>
  exportPNG({
    selector: '.heatmap-wrap-overlay[data-view="weekly"]',
    innerSelector: '.heatmap-wrap-panel',
    fileName: `haftalik-wrapped-${today()}.png`,
  });

const downloadMonthlyPNG = () =>
  exportPNG({
    selector: '.heatmap-wrap-overlay[data-view="monthly"]',
    innerSelector: '.heatmap-wrap-panel',
    fileName: `aylik-wrapped-${today()}.png`,
  });

// Yıllık görünüm bir modal değil, ısı haritasının kendisi: sayfanın rengiyle yakalanır.
const downloadYearlyPNG = () =>
  exportPNG({
    selector: '.heatmap-year-view',
    fileName: `yillik-wrapped-${today()}.png`,
    solidBackground: true,
  });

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