import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { getActivityAnalysis, getDashboardData, getSettings } from '../src/services/intervalsApi.js'

test('LabApp only calls state setters that are declared', async () => {
  const source = await fs.readFile(path.resolve('src/lab/LabApp.jsx'), 'utf8')

  const declaredSetters = new Set(
    [...source.matchAll(/const\s+\[[^\],]+,\s*(set[A-Za-z0-9_]+)\]\s*=\s*useState/g)]
      .map(match => match[1]),
  )
  const calledSetters = new Set(
    [...source.matchAll(/\b(set[A-Z][A-Za-z0-9_]*)\s*\(/g)]
      .map(match => match[1]),
  )
  const globalSetters = new Set(['setTimeout', 'setInterval', 'setImmediate'])
  const undeclared = [...calledSetters].filter(name => !declaredSetters.has(name) && !globalSetters.has(name))

  assert.deepEqual(
    undeclared,
    [],
    `LabApp calls state setters that are never declared: ${undeclared.join(', ')}`,
  )
})

test('desktop mode loads analysis from the embedded server with the app token', async t => {
  const previousWindow = globalThis.window
  globalThis.window = {
    desktopApp: {
      isDesktop: true,
      getAuthToken: async () => 'test-app-token',
    },
  }
  t.after(() => {
    if (previousWindow === undefined) delete globalThis.window
    else globalThis.window = previousWindow
  })

  const calls = []
  t.mock.method(globalThis, 'fetch', async (input, options = {}) => {
    calls.push({ url: String(input), options })
    return new Response(JSON.stringify({
      activityId: 'i123',
      activity: { id: 'i123' },
      available: {},
      zones: {},
      peaks: {},
      splits: [],
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  })

  const payload = await getActivityAnalysis('i123')

  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, '/api/activities/i123/analysis')
  assert.equal(calls[0].options.headers['x-app-token'], 'test-app-token')
  assert.equal(payload.activityId, 'i123')
})

test('desktop mode sends the app token for dashboard data', async t => {
  const previousWindow = globalThis.window
  globalThis.window = {
    desktopApp: {
      isDesktop: true,
      getAuthToken: async () => 'test-app-token',
    },
  }
  t.after(() => {
    if (previousWindow === undefined) delete globalThis.window
    else globalThis.window = previousWindow
  })

  const calls = []
  t.mock.method(globalThis, 'fetch', async (input, options = {}) => {
    calls.push({ url: String(input), options })
    return new Response(JSON.stringify({ activities: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  })

  await getDashboardData()

  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, '/api/dashboard')
  assert.equal(calls[0].options.headers['x-app-token'], 'test-app-token')
})

test('desktop mode reads connection settings from the embedded server', async t => {
  const previousWindow = globalThis.window
  globalThis.window = {
    desktopApp: {
      isDesktop: true,
      getAuthToken: async () => 'test-app-token',
    },
  }
  t.after(() => {
    if (previousWindow === undefined) delete globalThis.window
    else globalThis.window = previousWindow
  })

  const calls = []
  t.mock.method(globalThis, 'fetch', async (input, options = {}) => {
    calls.push({ url: String(input), options })
    return new Response(JSON.stringify({ configured: true, athleteId: 'i123' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  })

  const info = await getSettings()

  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, '/api/settings')
  assert.equal(calls[0].options.headers['x-app-token'], 'test-app-token')
  assert.equal(info.configured, true)
})
