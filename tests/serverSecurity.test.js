import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import http from 'node:http'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const TEST_KEY = 'b'.repeat(64)

async function getAvailablePort() {
  const server = net.createServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address()
  await new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve())
  })
  return port
}

async function waitForApi(child, port) {
  const deadline = Date.now() + 10000
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`API process exited unexpectedly with code ${child.exitCode}.`)
    }
    try {
      await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(500) })
      return
    } catch {
      await new Promise(resolve => setTimeout(resolve, 100))
    }
  }
  throw new Error('API did not start within 10 seconds.')
}

async function startApi(t, env = {}) {
  const port = await getAvailablePort()
  const dataDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'fitness-dashboard-api-'))
  t.after(() => fs.rm(dataDirectory, { recursive: true, force: true }))

  const child = spawn(process.execPath, [path.join(projectRoot, 'server', 'index.js')], {
    cwd: projectRoot,
    env: {
      ...process.env,
      INTERVALS_API_KEY: '',
      INTERVALS_ATHLETE_ID: '',
      PORT: String(port),
      CLIENT_ORIGIN: '',
      FITNESS_DASHBOARD_DATA_DIR: dataDirectory,
      CREDENTIAL_ENCRYPTION_KEY: TEST_KEY,
      NODE_ENV: 'test',
      ...env,
    },
    stdio: 'ignore',
  })
  t.after(async () => {
    if (child.exitCode === null) {
      child.kill()
      await once(child, 'exit')
    }
  })

  await waitForApi(child, port)
  return { port, child, dataDirectory }
}

function request({ port, path: requestPath = '/', method = 'GET', headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1',
      port,
      path: requestPath,
      method,
      headers,
    }, response => {
      let raw = ''
      response.setEncoding('utf8')
      response.on('data', chunk => { raw += chunk })
      response.on('end', () => {
        resolve({
          status: response.statusCode,
          headers: response.headers,
          body: raw,
          json: () => JSON.parse(raw),
        })
      })
    })
    req.on('error', reject)
    if (body !== undefined) req.write(body)
    req.end()
  })
}

async function startFakeUpstream(t) {
  const server = http.createServer((_request, response) => {
    response.writeHead(500, { 'Content-Type': 'application/json' })
    response.end(JSON.stringify({ message: 'gizli-ayrinti' }))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => server.close(resolve)))
  return server.address().port
}

async function startAnalysisUpstream(t) {
  const server = http.createServer((request, response) => {
    const url = new URL(request.url, 'http://127.0.0.1')
    response.setHeader('Content-Type', 'application/json')

    if (url.pathname === '/api/v1/activity/i100') {
      response.end(JSON.stringify({
        id: 'i100',
        icu_athlete_id: 'i123',
        name: 'Test Koşu',
        type: 'Run',
        start_date_local: '2026-10-29T08:00:00',
        distance: 2000,
        moving_time: 480,
        icu_hr_zones: [120, 140, 160, 180, 200],
      }))
      return
    }

    if (url.pathname === '/api/v1/activity/i100/streams') {
      response.end(JSON.stringify([
        { type: 'time', data: [0, 60, 120, 180, 240, 300, 360, 420, 480] },
        { type: 'distance', data: [0, 250, 500, 750, 1000, 1250, 1500, 1750, 2000] },
        { type: 'heartrate', data: [110, 130, 150, 170, 190, 150, 130, 110, 150] },
        { type: 'watts', data: [100, 200, 300, 400, 300, 200, 100, 200, 300] },
        { type: 'velocity_smooth', data: [2, 3, 4, 5, 4, 3, 2, 3, 4] },
      ]))
      return
    }

    response.statusCode = 404
    response.end(JSON.stringify({ message: 'not found' }))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => server.close(resolve)))
  return server.address().port
}

test('API allows configured local origins and rejects other browser origins', async t => {
  const { port } = await startApi(t)
  const url = `http://127.0.0.1:${port}/api/health`

  const allowedResponse = await fetch(url, { headers: { Origin: 'http://localhost:3000' } })
  assert.equal(allowedResponse.status, 200)
  assert.equal(allowedResponse.headers.get('access-control-allow-origin'), 'http://localhost:3000')

  const fallbackOrigin = 'http://127.0.0.1:3002'
  const fallbackResponse = await fetch(url, { headers: { Origin: fallbackOrigin } })
  assert.equal(fallbackResponse.status, 200)
  assert.equal(fallbackResponse.headers.get('access-control-allow-origin'), fallbackOrigin)

  const deleteResponse = await fetch(`http://127.0.0.1:${port}/api/settings`, {
    method: 'DELETE',
    headers: {
      Origin: fallbackOrigin,
      'X-Requested-With': 'XMLHttpRequest',
    },
  })
  assert.equal(deleteResponse.status, 200)
  assert.equal((await deleteResponse.json()).configured, false)

  const deniedResponse = await fetch(url, { headers: { Origin: 'https://attacker.example' } })
  assert.equal(deniedResponse.status, 403)
  assert.equal(deniedResponse.headers.get('access-control-allow-origin'), null)

  const localResponse = await fetch(url)
  assert.equal(localResponse.status, 200)
})

test('API sends defensive headers and hides the framework signature', async t => {
  const { port } = await startApi(t)
  const response = await request({ port, path: '/api/health' })

  assert.equal(response.status, 200)
  assert.equal(response.headers['x-powered-by'], undefined)
  assert.equal(response.headers['x-content-type-options'], 'nosniff')
  assert.equal(response.headers['referrer-policy'], 'no-referrer')
  assert.equal(response.headers['x-frame-options'], 'DENY')
  assert.equal(response.headers['cache-control'], 'no-store')
})

test('API rejects requests with a non-local Host header', async t => {
  const { port } = await startApi(t)
  const response = await request({
    port,
    path: '/api/health',
    headers: { Host: 'attacker.example' },
  })

  assert.equal(response.status, 403)
  assert.match(response.headers['content-type'], /application\/json/)
  assert.match(response.json().error, /Host|kaynak|erişim/i)
})

test('API requires the CSRF header for state-changing requests', async t => {
  const { port } = await startApi(t)
  const response = await request({
    port,
    path: '/api/settings',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ apiKey: 'a-valid-looking-key', athleteId: 'i123' }),
  })

  assert.equal(response.status, 403)
  assert.match(response.headers['content-type'], /application\/json/)
})

test('API rejects malformed JSON and oversized API keys without leaking details', async t => {
  const { port } = await startApi(t)
  const malformed = await request({
    port,
    path: '/api/settings',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: '{',
  })
  assert.equal(malformed.status, 400)
  assert.match(malformed.headers['content-type'], /application\/json/)
  assert.equal('detail' in malformed.json(), false)

  const oversized = await request({
    port,
    path: '/api/settings',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: JSON.stringify({ apiKey: 'x'.repeat(300), athleteId: 'i123' }),
  })
  assert.equal(oversized.status, 400)
  assert.match(oversized.json().error, /anahtar/i)
  assert.equal('detail' in oversized.json(), false)
})

test('API returns JSON for unknown API routes', async t => {
  const { port } = await startApi(t)
  const response = await request({ port, path: '/api/bilinmeyen' })

  assert.equal(response.status, 404)
  assert.match(response.headers['content-type'], /application\/json/)
  assert.match(response.json().error, /bulunamad/i)
})

test('API rate limits repeated requests and returns Retry-After', async t => {
  const { port } = await startApi(t, { RATE_LIMIT_MAX: '1' })
  const response = await request({ port, path: '/api/health' })

  assert.equal(response.status, 429)
  assert.match(response.headers['content-type'], /application\/json/)
  assert.ok(Number(response.headers['retry-after']) > 0)
})

test('API does not leak upstream error details to the browser', async t => {
  const upstreamPort = await startFakeUpstream(t)
  const { port } = await startApi(t, {
    INTERVALS_API_BASE_URL: `http://127.0.0.1:${upstreamPort}/api/v1`,
    INTERVALS_API_KEY: 'test-api-key',
    INTERVALS_ATHLETE_ID: 'i123',
  })
  const response = await request({ port, path: '/api/dashboard' })

  assert.equal(response.status, 502)
  assert.equal(response.body.includes('gizli-ayrinti'), false)
  assert.equal('detail' in response.json(), false)
})

test('API returns a sanitized zones, peaks, and splits analysis for an activity', async t => {
  const upstreamPort = await startAnalysisUpstream(t)
  const { port } = await startApi(t, {
    INTERVALS_API_BASE_URL: `http://127.0.0.1:${upstreamPort}/api/v1`,
    INTERVALS_API_KEY: 'test-api-key',
    INTERVALS_ATHLETE_ID: 'i123',
  })

  const response = await request({ port, path: '/api/activities/i100/analysis' })
  assert.equal(response.status, 200)
  const payload = response.json()

  assert.equal(payload.activityId, 'i100')
  assert.equal(payload.activity.name, 'Test Koşu')
  assert.equal(payload.zones.heartrate.zones.length, 5)
  assert.equal(payload.zones.heartrate.zones[0].seconds, 120)
  assert.equal('power' in payload.zones, false)
  assert.equal(payload.splits.length, 2)
  assert.equal(payload.splits[0].paceSecondsPerKm, 240)
  assert.equal(payload.peaks.heartrate.length, 5)
  assert.equal(payload.peaks.heartrate.find(peak => peak.duration === 5).value, 158)
  assert.equal('watts' in payload.peaks, false)

  const invalid = await request({ port, path: '/api/activities/not-an-id/analysis' })
  assert.equal(invalid.status, 400)
})

test('API rejects oversized request bodies with 413 and no leak', async t => {
  const { port } = await startApi(t)
  const bigBody = 'x'.repeat(40000)
  const response = await request({
    port,
    path: '/api/settings',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: JSON.stringify({ apiKey: bigBody, athleteId: 'i123' }),
  })
  assert.equal(response.status, 413)
  assert.match(response.headers['content-type'], /application\/json/)
  assert.equal('detail' in response.json(), false)
})

test('API requires CSRF header for PUT and DELETE on /api/settings', async t => {
  const { port } = await startApi(t)
  const putResponse = await request({
    port,
    path: '/api/settings',
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ apiKey: 'x'.repeat(20), athleteId: 'i123' }),
  })
  assert.equal(putResponse.status, 403)

  const deleteResponse = await request({ port, path: '/api/settings', method: 'DELETE' })
  assert.equal(deleteResponse.status, 403)
})

test('API health response does not leak the configured apiKey', async t => {
  const { port } = await startApi(t, {
    INTERVALS_API_KEY: 'test-secret-api-key-12345678',
    INTERVALS_ATHLETE_ID: 'i123456',
  })
  const response = await request({ port, path: '/api/health' })
  assert.equal(response.status, 200)
  const body = response.json()
  assert.equal('apiKey' in body, false)
  assert.equal(String(body).includes('test-secret-api-key'), false)
})

test('API Host allowlist is not bypassed by X-Forwarded-Host', async t => {
  const { port } = await startApi(t)
  const response = await request({
    port,
    path: '/api/health',
    headers: {
      Host: `127.0.0.1:${port}`,
      'X-Forwarded-Host': 'attacker.example',
    },
  })
  assert.equal(response.status, 200)
})

test('API rejects malformed activity IDs before reaching upstream', async t => {
  const { port } = await startApi(t, {
    INTERVALS_API_KEY: 'test-api-key',
    INTERVALS_ATHLETE_ID: 'i123',
  })
  const semicolon = await request({ port, path: '/api/activities/i123;drop/analysis' })
  assert.equal(semicolon.status, 400)
  const letters = await request({ port, path: '/api/activities/i123abc/analysis' })
  assert.equal(letters.status, 400)
})

test('API returns a generic message for malformed JSON without leaking details', async t => {
  const { port } = await startApi(t)
  const malformed = await request({
    port,
    path: '/api/settings',
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
    body: 'not json {',
  })
  assert.equal(malformed.status, 400)
  assert.equal('detail' in malformed.json(), false)
  assert.match(malformed.json().error, /JSON|geçersiz/i)
})
