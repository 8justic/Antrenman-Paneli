import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  filterWeekActivities,
  filterWeekWellness,
  buildWeeklySummaryHTML,
  openWeeklySummaryPrint,
  getDefaultSummaryRange,
  resolveSummaryRange,
  filterActivitiesInRange,
  filterWellnessInRange,
} from '../src/utils/weeklySummary.js'

const mockActivities = [
  { id: '1', start_date_local: '2026-11-10T08:00:00', distance: 5000, moving_time: 1800, average_heartrate: 145, type: 'Run', name: 'Morning Run' },
  { id: '2', start_date_local: '2026-11-12T07:30:00', distance: 10000, moving_time: 3600, average_heartrate: 155, type: 'Run', name: 'Long Run' },
  { id: '3', start_date_local: '2026-11-14T08:00:00', distance: 8000, moving_time: 2700, average_heartrate: 150, type: 'Run', name: 'Tempo Run' },
  { id: '4', start_date_local: '2026-11-01T08:00:00', distance: 5000, moving_time: 1800, average_heartrate: 140, type: 'Run', name: 'Old Run' }, // Outside week
]

const mockWellness = [
  { date: '2026-11-10', resting_hr: 52, hrv: 45, sleep_score: 85, steps: 8000 },
  { date: '2026-11-11', resting_hr: 50, hrv: 48, sleep_score: 90, steps: 10000 },
  { date: '2026-11-12', resting_hr: 53, hrv: 42, sleep_score: 80, steps: 7000 },
  { date: '2026-11-13', resting_hr: 51, hrv: 46, sleep_score: 88, steps: 9000 },
  { date: '2026-11-14', resting_hr: 54, hrv: 40, sleep_score: 75, steps: 6000 },
  { date: '2026-10-05', resting_hr: 55, hrv: 38, sleep_score: 70, steps: 5000 }, // Outside week
]

// Use a fixed date for testing: 2026-11-15 (Sunday)
const testNow = new Date('2026-11-15T12:00:00')

describe('weeklySummary utilities', () => {
  it('filters activities to the last 7 days', () => {
    const weekActivities = filterWeekActivities(mockActivities, testNow)
    assert.strictEqual(weekActivities.length, 3)
    assert.strictEqual(weekActivities[0].id, '1')
    assert.strictEqual(weekActivities[1].id, '2')
    assert.strictEqual(weekActivities[2].id, '3')
  })

  it('filters wellness to the last 7 days', () => {
    const weekWellness = filterWeekWellness(mockWellness, testNow)
    assert.strictEqual(weekWellness.length, 5)
    assert.strictEqual(weekWellness[0].date, '2026-11-10')
    assert.strictEqual(weekWellness[4].date, '2026-11-14')
  })

  it('builds weekly summary HTML with correct totals', () => {
    const html = buildWeeklySummaryHTML({ activities: mockActivities, wellness: mockWellness, now: testNow })
    
    // Check basic structure
    assert.ok(html.includes('Haftalık Antrenman Özeti'))
    assert.ok(html.includes('Toplam Etkinlik:</span><span class="value">3'))
    assert.ok(html.includes('Toplam Mesafe:</span><span class="value">23.00 km')) // 5 + 10 + 8 = 23 km
    assert.ok(html.includes('Toplam Süre:</span><span class="value">2:15')) // 30 + 60 + 45 = 135 min = 2:15
    assert.ok(html.includes('Ortalama Nabız:'))
    assert.ok(html.includes('Wellness Kayıt:</span><span class="value">5 gün'))
    assert.ok(html.includes('Ort. Dinlenik Nabız:'))
    assert.ok(html.includes('Ort. HRV:'))
    assert.ok(html.includes('Ort. Uyku Skoru:'))
    assert.ok(html.includes('Toplam Adım:'))
    
    // Check activity table
    assert.ok(html.includes('Morning Run'))
    assert.ok(html.includes('Long Run'))
    assert.ok(html.includes('Tempo Run'))
    assert.ok(!html.includes('Old Run')) // Should not include old activity
    
    // Check wellness table (uses Turkish locale date format)
    assert.ok(html.includes('10 Kas 2026'))
    assert.ok(html.includes('14 Kas 2026'))
    assert.ok(!html.includes('5 Eki 2026')) // Should not include old wellness
  })

  it('includes athlete note when provided', () => {
    const html = buildWeeklySummaryHTML({ 
      activities: mockActivities, 
      wellness: mockWellness, 
      athleteNote: 'Harika bir hafta! Uzun koşuyu iyi tamamladın.',
      now: testNow 
    })
    assert.ok(html.includes('Sporcu Notu:'))
    assert.ok(html.includes('Harika bir hafta'))
  })

  it('handles empty data gracefully', () => {
    const html = buildWeeklySummaryHTML({ activities: [], wellness: [], now: testNow })
    assert.ok(html.includes('Bu dönemde etkinlik kaydı bulunamadı.'))
    assert.ok(html.includes('Bu dönemde wellness kaydı bulunamadı.'))
  })

  it('handles activities with missing fields', () => {
    const incompleteActivities = [
      { id: '1', start_date_local: '2026-11-10T08:00:00' }, // Missing distance, time, HR
    ]
    const html = buildWeeklySummaryHTML({ activities: incompleteActivities, wellness: [], now: testNow })
    assert.ok(html.includes('Toplam Etkinlik:</span><span class="value">1'))
    assert.ok(html.includes('Toplam Mesafe:</span><span class="value">0.00 km'))
    assert.ok(html.includes('Toplam Süre:</span><span class="value">0:00'))
  })

  it('uses the calendar week (Monday start) instead of a rolling 7-day window', () => {
    const activities = [
      { id: 'monday', start_date_local: '2026-11-09T00:00:00', distance: 5000, moving_time: 1800 },
      { id: 'previous-sunday', start_date_local: '2026-11-08T23:59:00', distance: 7000, moving_time: 2400 },
    ]
    const week = filterWeekActivities(activities, testNow)
    assert.deepEqual(week.map(item => item.id), ['monday'])

    const html = buildWeeklySummaryHTML({ activities, wellness: [], now: testNow })
    assert.ok(html.includes('Bu Hafta'))
    assert.ok(!html.includes('Son 7 Gün'))
  })

  it('resolves the default range as Monday through today', () => {
    assert.deepEqual(getDefaultSummaryRange(testNow), {
      startKey: '2026-11-09',
      endKey: '2026-11-15',
    })

    const range = resolveSummaryRange({ now: testNow })
    assert.equal(range.days, 7)
    assert.equal(range.isDefault, true)
    assert.equal(range.error, '')
  })

  it('applies a custom date range to activities, wellness and the report header', () => {
    const range = resolveSummaryRange({
      now: testNow,
      rangeStart: '2026-10-01',
      rangeEnd: '2026-11-09',
    })
    assert.equal(range.days, 40)
    assert.equal(range.isDefault, false)

    assert.deepEqual(
      filterActivitiesInRange(mockActivities, range).map(item => item.id),
      ['4'],
    )
    assert.deepEqual(
      filterWellnessInRange(mockWellness, range).map(item => item.date),
      ['2026-10-05'],
    )

    const html = buildWeeklySummaryHTML({
      activities: mockActivities,
      wellness: mockWellness,
      now: testNow,
      rangeStart: '2026-10-01',
      rangeEnd: '2026-11-09',
    })
    assert.ok(html.includes('Dönem: 1 Eki 2026 – 9 Kas 2026 (40 gün)'))
    assert.ok(!html.includes('(Bu Hafta)'))
    assert.ok(html.includes('Old Run'))
    assert.ok(!html.includes('Morning Run'))
    assert.ok(html.includes('Antrenman Özeti'))
  })

  it('includes activities through the end of the selected day', () => {
    const activities = [
      { id: 'start', start_date_local: '2026-11-01T00:00:00' },
      { id: 'end', start_date_local: '2026-11-11T23:59:59' },
      { id: 'after', start_date_local: '2026-11-12T00:00:00' },
    ]
    const filtered = filterActivitiesInRange(activities, resolveSummaryRange({
      now: testNow,
      rangeStart: '2026-11-01',
      rangeEnd: '2026-11-11',
    }))
    assert.deepEqual(filtered.map(item => item.id), ['start', 'end'])
  })

  it('supports a single-day range', () => {
    const range = resolveSummaryRange({
      now: testNow,
      rangeStart: '2026-11-10',
      rangeEnd: '2026-11-10',
    })
    assert.equal(range.days, 1)
    assert.deepEqual(filterActivitiesInRange(mockActivities, range).map(item => item.id), ['1'])
    assert.deepEqual(filterWellnessInRange(mockWellness, range).map(item => item.date), ['2026-11-10'])
  })

  it('rejects a range whose end precedes the start', () => {
    const range = resolveSummaryRange({
      now: testNow,
      rangeStart: '2026-11-10',
      rangeEnd: '2026-11-05',
    })
    assert.equal(range.error, 'Bitiş tarihi başlangıç tarihinden önce olamaz.')
    assert.equal(range.days, 0)

    assert.throws(
      () => buildWeeklySummaryHTML({
        activities: mockActivities,
        wellness: mockWellness,
        now: testNow,
        rangeStart: '2026-11-10',
        rangeEnd: '2026-11-05',
      }),
      { name: 'RangeError' },
    )
  })

  it('escapes activity fields and the athlete note in the printable report', () => {
    const maliciousActivities = [{
      id: 'xss',
      start_date_local: '2026-11-10T08:00:00',
      distance: 5000,
      moving_time: 1800,
      type: 'Run',
      name: '<script>alert(1)</script>',
    }]
    const html = buildWeeklySummaryHTML({
      activities: maliciousActivities,
      wellness: [],
      athleteNote: '<b>Not</b>\nİkinci satır',
      now: testNow,
    })
    assert.ok(!html.includes('<script>alert(1)</script>'))
    assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'))
    assert.ok(!html.includes('<b>Not</b>'))
    assert.ok(html.includes('&lt;b&gt;Not&lt;/b&gt;'))
    assert.ok(html.includes('<br>İkinci satır'))
  })

  it('shows pace only for running activities', () => {
    const activities = [
      { id: 'run', start_date_local: '2026-11-10T08:00:00', distance: 10000, moving_time: 3600, type: 'Run', name: 'Run', average_speed: 2.7778 },
      { id: 'ride', start_date_local: '2026-11-11T08:00:00', distance: 30000, moving_time: 3600, type: 'Ride', name: 'Bike', average_speed: 8.3333 },
    ]
    const html = buildWeeklySummaryHTML({ activities, wellness: [], now: testNow })
    assert.ok(html.includes('6:00/km'))
    assert.ok(!html.includes('2:00/km'))
  })

  it('adds total training load and CTL/ATL/TSB when available', () => {
    const activities = mockActivities.map(activity => ({ ...activity, icu_training_load: 50 }))
    const html = buildWeeklySummaryHTML({
      activities,
      wellness: [],
      loadSummary: { ctl: 42.5, atl: 51, tsb: -8.5 },
      now: testNow,
    })
    assert.ok(html.includes('Toplam Antrenman Yükü:</span><span class="value">150'))
    assert.ok(html.includes('Fitness (CTL / ATL / TSB):</span><span class="value">42,5 / 51 / -8,5'))
  })

  it('returns false when the browser blocks the print window', () => {
    const originalWindow = globalThis.window
    try {
      globalThis.window = { open: () => null }
      assert.equal(openWeeklySummaryPrint({ activities: mockActivities, wellness: mockWellness, now: testNow }), false)
    } finally {
      globalThis.window = originalWindow
    }
  })

  it('forwards the selected custom range to the printed report', () => {
    const originalWindow = globalThis.window
    const originalSetTimeout = globalThis.setTimeout
    let printed = ''
    try {
      globalThis.window = {
        open: () => ({
          document: {
            write: html => { printed = html },
            close: () => {},
          },
          focus: () => {},
          print: () => {},
          close: () => {},
        }),
      }
      globalThis.setTimeout = callback => { callback(); return 0 }

      const opened = openWeeklySummaryPrint({
        activities: mockActivities,
        wellness: mockWellness,
        now: testNow,
        rangeStart: '2026-10-01',
        rangeEnd: '2026-11-09',
      })

      assert.equal(opened, true)
      assert.ok(printed.includes('Dönem: 1 Eki 2026 – 9 Kas 2026 (40 gün)'))
      assert.ok(printed.includes('Old Run'))
      assert.ok(!printed.includes('Morning Run'))
      assert.ok(!printed.includes('Long Run'))
      assert.ok(printed.includes('5 Eki 2026'))
      assert.ok(!printed.includes('14 Kas 2026'))
    } finally {
      globalThis.window = originalWindow
      globalThis.setTimeout = originalSetTimeout
    }
  })

  it('falls back to a hidden iframe when the popup is blocked', () => {
    const originalWindow = globalThis.window
    const originalDocument = globalThis.document
    const originalSetTimeout = globalThis.setTimeout
    let written = ''
    let appended = 0
    let removed = 0
    const frame = {
      style: {},
      setAttribute: () => {},
      contentDocument: {
        open: () => {},
        write: html => { written = html },
        close: () => {},
      },
      contentWindow: { focus: () => {}, print: () => {} },
      remove: () => { removed += 1 },
    }

    try {
      globalThis.window = { open: () => null }
      globalThis.document = {
        body: { appendChild: () => { appended += 1 } },
        createElement: () => frame,
      }
      globalThis.setTimeout = callback => { callback(); return 0 }

      const opened = openWeeklySummaryPrint({
        activities: mockActivities,
        wellness: mockWellness,
        now: testNow,
        rangeStart: '2026-10-01',
        rangeEnd: '2026-11-09',
      })

      assert.equal(opened, true)
      assert.equal(appended, 1)
      assert.equal(removed, 1)
      assert.ok(written.includes('Old Run'))
      assert.ok(!written.includes('Morning Run'))
      assert.ok(written.includes('Dönem: 1 Eki 2026 – 9 Kas 2026'))
    } finally {
      globalThis.window = originalWindow
      globalThis.document = originalDocument
      globalThis.setTimeout = originalSetTimeout
    }
  })

  it('prints and closes the report window when it opens', () => {
    const originalWindow = globalThis.window
    const originalSetTimeout = globalThis.setTimeout
    const calls = []
    try {
      globalThis.window = {
        open: () => ({
          document: { write: () => calls.push('write'), close: () => calls.push('document-close') },
          focus: () => calls.push('focus'),
          print: () => calls.push('print'),
          close: () => calls.push('close'),
        }),
      }
      globalThis.setTimeout = callback => { callback(); return 0 }
      assert.equal(openWeeklySummaryPrint({ activities: mockActivities, wellness: mockWellness, now: testNow }), true)
      assert.deepEqual(calls, ['write', 'document-close', 'focus', 'print', 'close'])
    } finally {
      globalThis.window = originalWindow
      globalThis.setTimeout = originalSetTimeout
    }
  })
})