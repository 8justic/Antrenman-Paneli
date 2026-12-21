import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { buildDataSummary } from '../src/utils/coachNotes.js'
import { buildCoachChatContext } from '../src/utils/coachChat.js'

test('buildDataSummary is exported from coachNotes', () => {
  assert.equal(typeof buildDataSummary, 'function')
})

test('buildCoachChatContext includes recent activities and drops older ones', () => {
  const now = new Date('2026-12-16T12:00:00.000Z')
  const context = buildCoachChatContext({
    weeklySummary: { activityCount: 3, totalSST: 150 },
    activities: [
      {
        start_date_local: '2026-12-15T07:00:00',
        type: 'Run',
        name: 'Kısa koşu',
        moving_time: 1800,
        distance: 6000,
        icu_training_load: 40,
      },
      {
        start_date_local: '2026-12-01T07:00:00',
        type: 'Ride',
        name: 'Eski sürüş',
        moving_time: 3600,
        distance: 30000,
        icu_training_load: 60,
      },
    ],
  }, { now })

  assert.match(context, /Son 7 Gün Antrenman Özeti/)
  assert.match(context, /Kısa koşu/)
  assert.match(context, /Son 14 Günün Antrenmanları/)
  assert.ok(!context.includes('Eski sürüş'))
})

test('buildCoachChatContext caps the result at 6000 characters', () => {
  const context = buildCoachChatContext({
    weeklySummary: { activityCount: 1, totalTSS: 10 },
    activities: Array.from({ length: 10 }, (_, index) => ({
      start_date_local: `2026-12-${String(10 + index).padStart(2, '0')}T07:00:00`,
      type: 'Run',
      name: 'x'.repeat(300),
      moving_time: 1800,
      distance: 5000,
      icu_training_load: 20,
    })),
  }, { now: new Date('2026-12-16T12:00:00.000Z') })

  assert.ok(context.length <= 6000)
})

test('AI Koç paneli sohbet ve notlar sekmelerini sunar', async () => {
  const notes = await fs.readFile('src/components/CoachNotes.jsx', 'utf8')
  assert.ok(notes.includes('CoachChat'))
  assert.ok(notes.includes('Sohbet'))
  assert.ok(notes.includes('Notlar'))
  assert.ok(notes.includes('role="tablist"'))

  const chat = await fs.readFile('src/components/CoachChat.jsx', 'utf8')
  assert.ok(chat.includes('Sohbeti Temizle'))
  assert.ok(chat.includes('Koç yazıyor'))
  assert.ok(chat.includes('aria-label="Sohbet mesajı"'))
})
