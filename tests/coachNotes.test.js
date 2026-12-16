import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildCoachPrompt,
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

test('buildCoachPrompt tolerates empty data', () => {
  const prompt = buildCoachPrompt({})
  assert.equal(typeof prompt, 'string')
  assert.ok(prompt.length > 100)
  assert.match(prompt, /Veri Kümesi/)
})
