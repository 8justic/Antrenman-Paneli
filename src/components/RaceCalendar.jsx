import React, { useMemo, useState } from 'react'
import { RACE_CALENDAR_CHECKED_AT, turkeyRaces } from '../data/turkeyRaces'
import {
  RACE_FILTERS,
  buildMonthGrid,
  createRaceIcs,
  filterRaces,
  getDaysUntil,
  getRaceMonth,
  getRacesForDate,
  getUpcomingRaces,
  isRaceOngoing,
  isRacePast,
} from '../utils/raceCalendar'
import { toDateKey } from '../utils/trainingAnalysis'

const WEEKDAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']

export default function RaceCalendar() {
  const today = useMemo(() => new Date(), [])
  const todayKey = toDateKey(today)
  const [viewDate, setViewDate] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1))
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [selectedDate, setSelectedDate] = useState(todayKey)

  const viewYear = viewDate.getFullYear()
  const viewMonth = viewDate.getMonth()
  const filteredRaces = useMemo(() => filterRaces(turkeyRaces, { filter, query }), [filter, query])
  const monthRaces = useMemo(() => getRaceMonth(filteredRaces, viewYear, viewMonth), [filteredRaces, viewYear, viewMonth])
  const monthGrid = useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth])
  const upcomingRaces = useMemo(() => getUpcomingRaces(filteredRaces, today, 8), [filteredRaces, today])
  const selectedRaces = useMemo(() => getRacesForDate(filteredRaces, selectedDate), [filteredRaces, selectedDate])

  function moveMonth(offset) {
    setViewDate(new Date(viewYear, viewMonth + offset, 1))
    setSelectedDate('')
  }

  function goToToday() {
    setViewDate(new Date(today.getFullYear(), today.getMonth(), 1))
    setSelectedDate(todayKey)
  }

  function selectRace(race) {
    setSelectedDate(race.date)
    const date = new Date(`${race.date}T00:00:00`)
    setViewDate(new Date(date.getFullYear(), date.getMonth(), 1))
  }

  return (
    <section className="race-calendar" aria-labelledby="race-calendar-title">
      <div className="race-calendar-hero">
        <div>
          <span className="race-calendar-eyebrow">TÜRKİYE KOŞU TAKVİMİ</span>
          <h2 id="race-calendar-title">Yarış takvimi</h2>
          <p>
            Yol, yarı maraton, maraton ve patika yarışlarını aylık takvimde incele.
            Tarihleri resmi etkinlik sayfasından doğrula.
          </p>
        </div>
        <span className="race-calendar-checked">Son kontrol · {formatLongDate(RACE_CALENDAR_CHECKED_AT)}</span>
      </div>

      <div className="race-calendar-toolbar">
        <div className="race-month-nav">
          <button type="button" onClick={() => moveMonth(-1)} aria-label="Önceki ay" className="race-nav-btn">‹</button>
          <strong className="race-month-label">{formatMonthLabel(viewYear, viewMonth)}</strong>
          <button type="button" onClick={() => moveMonth(1)} aria-label="Sonraki ay" className="race-nav-btn">›</button>
          <button type="button" className="race-today-button" onClick={goToToday}>Bu ay</button>
        </div>
        <label className="race-search">
          <span>Yarış ara</span>
          <input
            type="search"
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Yarış, şehir veya mesafe"
            className="race-search-input"
          />
        </label>
        <div className="race-filter-chips" role="group" aria-label="Yarış türü">
          {RACE_FILTERS.map(item => (
            <button
              key={item.id}
              type="button"
              className={`race-filter ${filter === item.id ? 'active' : ''}`}
              aria-pressed={filter === item.id}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="race-calendar-layout">
        <div className="race-month-panel">
          <div className="race-weekdays" aria-hidden="true">
            {WEEKDAYS.map(day => <span key={day}>{day}</span>)}
          </div>
          <div className="race-days">
            {monthGrid.map(day => {
              const dayRaces = getRacesForDate(monthRaces, day.date)
              const classes = [
                'race-day',
                day.inMonth ? '' : 'outside',
                day.date === todayKey ? 'today' : '',
                day.date === selectedDate ? 'selected' : '',
                day.date < todayKey ? 'past' : '',
              ].filter(Boolean).join(' ')
              return (
                <button
                  key={day.date}
                  type="button"
                  className={classes}
                  onClick={() => setSelectedDate(day.date)}
                  aria-label={`${formatLongDate(day.date)}${dayRaces.length ? `, ${dayRaces.length} yarış` : ', yarış yok'}`}
                >
                  <span className="race-day-number">{day.day}</span>
                  <span className="race-day-events">
                    {dayRaces.slice(0, 2).map(race => (
                      <span
                        key={race.id}
                        className={`race-day-event ${race.verified ? '' : 'tentative'}`}
                        title={race.name}
                      >
                        {race.name}
                      </span>
                    ))}
                    {dayRaces.length > 2 && <span className="race-day-more">+{dayRaces.length - 2}</span>}
                  </span>
                </button>
              )
            })}
          </div>
          <div className="race-legend">
            <span><i className="race-dot confirmed" /> Doğrulanmış tarih</span>
            <span><i className="race-dot tentative" /> Tahmini / doğrulanmalı</span>
          </div>
        </div>

        <aside className="race-side-panel">
          <div className="race-side-heading">
            <h3>{selectedDate ? formatLongDate(selectedDate) : 'Gün seç'}</h3>
            <span>{selectedRaces.length} yarış</span>
          </div>
          {selectedRaces.length ? (
            <div className="race-card-list">
              {selectedRaces.map(race => (
                <RaceCard key={race.id} race={race} today={today} />
              ))}
            </div>
          ) : (
            <p className="empty-state">Seçili tarihte bu filtreye uyan yarış yok.</p>
          )}
        </aside>
      </div>

      <section className="race-upcoming-panel">
        <div className="race-side-heading">
          <h3>Yaklaşan yarışlar</h3>
          <span>{upcomingRaces.length} kayıt</span>
        </div>
        {upcomingRaces.length ? (
          <div className="race-upcoming-list">
            {upcomingRaces.map(race => (
              <button key={race.id} type="button" className="race-upcoming-item" onClick={() => selectRace(race)}>
                <span className="race-upcoming-date">
                  <strong>{race.date.slice(8, 10)}</strong>
                  <span>{formatMonthName(race.date)}</span>
                </span>
                <span className="race-upcoming-body">
                  <strong>{race.name}</strong>
                  <span>{race.city} · {race.distances.join(' · ')}</span>
                </span>
                <span className={`race-upcoming-count ${isRaceOngoing(race, today) ? 'ongoing' : ''}`}>
                  {isRaceOngoing(race, today) ? 'Devam ediyor' : countdownLabel(race.date, today)}
                </span>
              </button>
            ))}
          </div>
        ) : <p className="empty-state">Bu filtrede yaklaşan yarış bulunamadı.</p>}
      </section>

      <p className="race-calendar-caveat">
        Takvim, kamuya açık organizatör ve yarış takvimi sayfalarından derlenmiştir; kapsamlı veya resmi bir liste değildir.
        "Tahmini / doğrulanmalı" etiketli tarihler için etkinlik sitesini kontrol edin. Takvimdeki bilgiler tıbbi veya antrenman planı önerisi değildir.
      </p>
    </section>
  )
}

function RaceCard({ race, today }) {
  const past = isRacePast(race, today)
  return (
    <article className={`race-card ${race.verified ? '' : 'tentative'} ${past ? 'past' : ''}`}>
      <div className="race-card-heading">
        <div>
          <h4>{race.name}</h4>
          <p>{race.city} · {formatRaceDateRange(race)}</p>
        </div>
        <span className={`race-verified ${race.verified ? '' : 'tentative'}`}>
          {race.verified ? 'Doğrulandı' : 'Doğrulanmalı'}
        </span>
      </div>
      <div className="race-card-tags">
        <span>{race.surface === 'trail' ? 'Patika / ultra' : 'Yol'}</span>
        {race.distances.map(distance => <span key={distance}>{distance}</span>)}
      </div>
      {race.note && <p className="race-card-note">{race.note}</p>}
      <div className="race-card-actions">
        <button type="button" onClick={() => downloadRaceIcs(race)} className="race-card-btn">Takvime ekle (.ics)</button>
        <a href={race.source} target="_blank" rel="noreferrer" className="race-card-link">Resmi / kaynak sayfa</a>
      </div>
    </article>
  )
}

function downloadRaceIcs(race) {
  const blob = new Blob([createRaceIcs(race)], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${race.id}.ics`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}

function countdownLabel(dateKey, today) {
  const days = getDaysUntil(dateKey, today)
  if (days === null) return ''
  if (days === 0) return 'Bugün'
  if (days === 1) return 'Yarın'
  return `${days} gün kaldı`
}

function formatMonthLabel(year, month) {
  return new Date(year, month, 1).toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' })
}

function formatMonthName(dateKey) {
  if (!dateKey) return ''
  return new Date(`${dateKey}T00:00:00`).toLocaleDateString('tr-TR', { month: 'short' })
}

function formatLongDate(dateKey) {
  if (!dateKey || Number.isNaN(new Date(`${dateKey}T00:00:00`).valueOf())) return '—'
  return new Date(`${dateKey}T00:00:00`).toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function formatRaceDateRange(race) {
  if (!race.endDate || race.endDate === race.date) return formatLongDate(race.date)
  const start = new Date(`${race.date}T00:00:00`)
  const end = new Date(`${race.endDate}T00:00:00`)
  if (start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()) {
    return `${start.getDate()}–${end.getDate()} ${end.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' })}`
  }
  return `${formatLongDate(race.date)} – ${formatLongDate(race.endDate)}`
}