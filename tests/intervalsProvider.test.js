import test from 'node:test'
import assert from 'node:assert/strict'
import { createIntervalsProvider } from '../src/auth/providers/intervals.js'

test('validates credentials via intervals.icu API', async () => {
  const provider = createIntervalsProvider({})
  global.fetch = async (url) => {
    if (url.includes('/athlete/i123')) return new Response(JSON.stringify({ name: 'Test Athlete' }), { status: 200 })
    throw new Error('Unexpected')
  }
  const result = await provider.validateCredentials('test_key', 'i123')
  assert.equal(result.athleteName, 'Test Athlete')
})

test('fetches activities and normalizes', async () => {
  const provider = createIntervalsProvider({})
  global.fetch = async (url) => {
    if (url.includes('/activities')) return new Response(JSON.stringify([{ id: 'i1', name: 'Run', type: 'Run', start_date_local: '2026-11-13T07:00:00Z', distance: 5000, moving_time: 1800 }]), { status: 200 })
    throw new Error('Unexpected')
  }
  const activities = await provider.fetchActivities({ apiKey: 'test', athleteId: 'i123' })
  assert.equal(activities.length, 1)
  assert.equal(activities[0].provider, 'intervals')
})

test('fetches wellness data', async () => {
  const provider = createIntervalsProvider({})
  global.fetch = async (url) => {
    if (url.includes('/wellness')) return new Response(JSON.stringify([{ id: 'w1', date: '2026-11-13', ctl: 50, atl: 40, tsb: 10 }]), { status: 200 })
    throw new Error('Unexpected')
  }
  const wellness = await provider.fetchWellness({ apiKey: 'test', athleteId: 'i123' })
  assert.equal(wellness.length, 1)
  assert.equal(wellness[0].ctl, 50)
})