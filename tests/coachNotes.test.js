import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildCoachPrompt,
  buildDataSummary,
  clearCoachNotesCache,
  isLikelyChatModel,
  sortCoachModels,
} from '../src/utils/coachNotes.js'

test('clearCoachNotesCache is callable', () => {
  clearCoachNotesCache()
  assert.ok(true)
})

test('buildCoachPrompt fills the template with training data', () => {
  const futureDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  const prompt = buildCoachPrompt({
    weeklySummary: {
      periodStart: '2026-12-07',
      periodEnd: '2026-12-13',
      activityCount: 5,
      totalDuration: 300,
      totalTSS: 250,
      runCount: 3,
      rideCount: 1,
      swimCount: 1,
      otherCount: 0,
      avgSleep: 7.5,
      avgHRV: 55,
      avgRHR: 48,
    },
    loadModel: {
      latest: { ctl: 60, atl: 70, tsb: -10 },
      rampRate: 3,
      projections: [{ ctl: 62 }],
    },
    wellness: [{ sleep_hours: 7, hrv: 50, rhr: 47, fatigue: 2 }],
    raceCalendar: [{ date: futureDate, name: 'Test Maratonu', distance: '42K', type: 'road' }],
    running: {
      vdot: 52,
      predictions: { '5K': { formatted: '20:00', pacePerKm: '4:00' } },
    },
    trainingDistribution: {
      lowIntensityPct: 70,
      moderateIntensityPct: 20,
      highIntensityPct: 10,
      classification: 'polarize',
    },
  })

  assert.match(prompt, /Haftalık Özet \(2026-12-07 - 2026-12-13\)/)
  assert.match(prompt, /Toplam TSS: 250/)
  assert.match(prompt, /CTL \(Fitness\): 60/)
  assert.match(prompt, /Wellness \(Son 7 Gün\)/)
  assert.match(prompt, /Test Maratonu/)
  assert.match(prompt, /VDOT: 52/)
  assert.match(prompt, /Düşük yoğunluk: %70/)
  assert.ok(!prompt.includes('{{DATA_SUMMARY}}'))
})

test('sortCoachModels puts chat models before embedding and guard models', () => {
  const models = [
    'nvidia/nv-embedqa-e5-v5',
    'nvidia/llama-3.1-nemoguard-8b-topic-control',
    'nvidia/nemotron-3.5-lightning-30b-a3b',
    'qwen/qwen4-35b-a3b',
  ]

  assert.equal(isLikelyChatModel('nvidia/nemotron-3.5-lightning-30b-a3b'), true)
  assert.equal(isLikelyChatModel('nvidia/nv-embedqa-e5-v5'), false)
  assert.equal(isLikelyChatModel('nvidia/llama-3.1-nemoguard-8b-topic-control'), false)
  assert.deepEqual(sortCoachModels(models), [
    'nvidia/nemotron-3.5-lightning-30b-a3b',
    'qwen/qwen4-35b-a3b',
    'nvidia/llama-3.1-nemoguard-8b-topic-control',
    'nvidia/nv-embedqa-e5-v5',
  ])
})

test('buildDataSummary reads the real Intervals wellness fields', () => {
  const today = new Date().toISOString().slice(0, 10)
  const summary = buildDataSummary({
    activities: [
      {
        start_date_local: `${today}T07:00:00`,
        type: 'Run',
        name: 'Kolay koşu',
        moving_time: 3600,
        distance: 10000,
        icu_training_load: 60,
        average_heartrate: 145,
      },
      {
        start_date_local: `${today}T18:00:00`,
        type: 'Ride',
        name: 'Bisiklet',
        moving_time: 5400,
        distance: 40000,
        icu_training_load: 80,
        average_heartrate: 132,
      },
    ],
    wellness: [{ date: today, sleepSecs: 27000, hrvSDNN: 62, restingHR: 51 }],
  })

  assert.match(summary, /Koşu: 1 \/ Bisiklet: 1 \/ Yüzme: 0 \/ Diğer: 0/)
  assert.match(summary, /Ort\. uyku: 7\.5h/)
  assert.match(summary, /Ort\. HRV: 62 ms/)
  assert.match(summary, /Ort\. RHR: 51 bpm/)
})

test('buildDataSummary uses the most recent wellness rows, not the oldest ones', () => {
  // Panel wellness verisini en yeniden eskiye sıralıyor; eski kod slice(-7) ile
  // en eski (alanları boş) kayıtları alıyordu.
  const isoDaysAgo = days => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  const wellness = [
    { date: isoDaysAgo(1), sleepSecs: 28800, hrvSDNN: 70, restingHR: 52 },
    ...Array.from({ length: 9 }, (_, index) => ({ date: isoDaysAgo(400 + index) })),
  ]

  const summary = buildDataSummary({ wellness })

  assert.match(summary, /Ort\. HRV: 70 ms/)
  assert.match(summary, /Ort\. RHR: 52 bpm/)
  assert.match(summary, /Ort\. uyku: 8\.0h/)
})

test('buildDataSummary counts activities in the last seven days', () => {
  const daysAgo = days => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  const summary = buildDataSummary({
    activities: [
      { start_date_local: `${daysAgo(1)}T07:00:00`, type: 'Run', moving_time: 3000, distance: 9000, icu_training_load: 50 },
      { start_date_local: `${daysAgo(3)}T07:00:00`, type: 'Run', moving_time: 4200, distance: 13000, icu_training_load: 70 },
      { start_date_local: `${daysAgo(90)}T07:00:00`, type: 'Run', moving_time: 6000, distance: 21000, icu_training_load: 120 },
    ],
  })

  assert.match(summary, /Son 7 Gün/)
  assert.match(summary, /Toplam aktivite: 2/)
  assert.match(summary, /Koşu: 2 \/ Bisiklet: 0 \/ Yüzme: 0 \/ Diğer: 0/)
  assert.match(summary, /Toplam mesafe: 22\.0 km/)
})

test('buildDataSummary does not report zeroed data when nothing is recorded', () => {
  const summary = buildDataSummary({ activities: [], wellness: [] })

  assert.ok(!summary.includes('Ort. uyku: 0.0h'))
  assert.ok(!summary.includes('Ort. HRV: 0 ms'))
  assert.ok(!summary.includes('Ort. RHR: 0 bpm'))
})

test('buildCoachPrompt tolerates empty data', () => {
  const prompt = buildCoachPrompt({})
  assert.equal(typeof prompt, 'string')
  assert.ok(prompt.length > 100)
  assert.match(prompt, /Veri Kümesi/)
})
