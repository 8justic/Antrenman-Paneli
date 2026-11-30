import assert from 'node:assert/strict'
import test from 'node:test'
import {
  clearSettings,
  getActivityIntervals,
  getDashboardData,
  getSettings,
  saveSettings,
} from '../src/services/intervalsApi.js'

const apiKey = 'recipient-api-key'

function respond(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

test('shareable mode verifies credentials, keeps them in memory, and fetches only the connected user data', async t => {
  const previousWindow = globalThis.window
  globalThis.window = { __SHAREABLE_DASHBOARD__: true }
  t.after(() => {
    if (previousWindow === undefined) delete globalThis.window
    else globalThis.window = previousWindow
  })

  const calls = []
  t.mock.method(globalThis, 'fetch', async (input, options) => {
    const url = new URL(input)
    calls.push({ url, options })
    if (url.pathname === '/api/v1/athlete/i598900') {
      return respond({ name: 'Recipient' })
    }
    if (url.pathname === '/api/v1/athlete/i598900/activities') {
      return respond([{ id: 'i1', name: 'Run' }])
    }
    if (url.pathname === '/api/v1/athlete/i598900/wellness') {
      return respond([{ date: '2026-11-06', ctl: 30, api_key: 'upstream-should-not-be-forwarded' }])
    }
    return respond({}, 404)
  })

  assert.equal((await getSettings()).configured, false)
  const saved = await saveSettings({ apiKey, athleteId: 'i598900' })
  assert.equal(saved.configured, true)
  assert.equal(saved.athleteName, 'Recipient')
  assert.equal('apiKey' in saved, false)
  assert.equal((await getSettings()).configured, true)
  assert.equal((await getSettings()).apiKey, undefined)

  const dashboard = await getDashboardData()
  assert.equal(dashboard.athlete.name, 'Recipient')
  assert.equal(dashboard.activities[0].name, 'Run')
  assert.equal(dashboard.fitness[0].ctl, 30)
  assert.equal(calls.length, 4)
  for (const { url, options } of calls) {
    assert.equal(url.origin, 'https://intervals.icu')
    assert.equal(options.headers.Authorization, `Basic ${btoa(`API_KEY:${apiKey}`)}`)
    if (url.pathname.endsWith('/activities') || url.pathname.endsWith('/wellness')) {
      assert.equal(url.searchParams.get('oldest'), '2000-01-01')
      assert.ok(url.searchParams.get('newest'))
    }
  }

  const result = await clearSettings()
  assert.equal(result.configured, false)
  assert.equal((await getSettings()).configured, false)
  await assert.rejects(getDashboardData(), /bağlantısı kurulmamış/)
})

test('shareable activity interval requests enforce athlete ownership and use the selected user credentials', async t => {
  const previousWindow = globalThis.window
  globalThis.window = { __SHAREABLE_DASHBOARD__: true }
  t.after(() => {
    if (previousWindow === undefined) delete globalThis.window
    else globalThis.window = previousWindow
  })

  const calls = []
  t.mock.method(globalThis, 'fetch', async (input, options) => {
    const url = new URL(input)
    calls.push(url.pathname)
    if (url.pathname === '/api/v1/athlete/i123') return respond({ name: 'Recipient' })
    if (url.pathname === '/api/v1/activity/i321') return respond({ icu_athlete_id: 'i123' })
    if (url.pathname === '/api/v1/activity/i321/intervals') {
      return respond({
        icu_intervals: [
          { type: 'WORK', distance: 400, moving_time: 90 },
          { type: 'WORK', distance: 400, moving_time: 91 },
        ],
      })
    }
    return respond({}, 404)
  })

  await saveSettings({ apiKey, athleteId: 'i123' })
  const result = await getActivityIntervals('i321')
  assert.equal(result.activityId, 'i321')
  assert.equal(result.source, 'recorded')
  assert.equal(result.intervals.length, 2)
  assert.deepEqual(calls, [
    '/api/v1/athlete/i123',
    '/api/v1/activity/i321',
    '/api/v1/activity/i321/intervals',
  ])
})

test('shareable mode never attempts to persist the entered API key', async t => {
  const previousWindow = globalThis.window
  globalThis.window = { __SHAREABLE_DASHBOARD__: true }
  t.after(() => {
    if (previousWindow === undefined) delete globalThis.window
    else globalThis.window = previousWindow
  })

  t.mock.method(globalThis, 'fetch', async () => respond({ name: 'Recipient' }))
  await saveSettings({ apiKey, athleteId: 'i598900' })
  assert.deepEqual(Object.keys(globalThis.window), ['__SHAREABLE_DASHBOARD__'])
  assert.equal(JSON.stringify(globalThis.window).includes(apiKey), false)
})
