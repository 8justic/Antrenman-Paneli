import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import http from 'node:http'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import jwt from 'jwt-simple'
import {
  generateShareToken,
  verifyShareToken,
  checkRouteAllowed,
  parseShareTokenFromUrl,
  setShareTokenSecret,
} from '../src/utils/shareLinks.js'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const TEST_KEY = 'c'.repeat(64)

// Test sırrı: bilinen/örnek bir değer DEĞİL, koşu başına rastgele. Böylece testler
// "herkesin bildiği bir sırla imzalama" yoluna asla düşmez (K1) ve sahte token
// üretimi yanlış sırla denendiğinde gerçekten reddedilir.
const SHARE_TOKEN_SECRET = process.env.SHARE_TOKEN_SECRET || crypto.randomBytes(32).toString('hex')
// Modül sırrını tembel çözüyor; ilk imzadan önce açıkça bağlayalım.
setShareTokenSecret(SHARE_TOKEN_SECRET)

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

async function startApi(t, env = {}, preCreatedDataDir = null) {
  const port = await getAvailablePort()
  const dataDirectory = preCreatedDataDir || await fs.mkdtemp(path.join(os.tmpdir(), 'fitness-dashboard-api-share-'))
  const shouldCleanup = !preCreatedDataDir
  t.after(() => shouldCleanup && fs.rm(dataDirectory, { recursive: true, force: true }))

  const child = spawn(process.execPath, [path.join(projectRoot, 'server', 'index.js')], {
    cwd: projectRoot,
    env: {
      ...process.env,
      INTERVALS_API_KEY: '',
      INTERVALS_ATHLETE_ID: '',
      PORT: String(port),
      CLIENT_ORIGIN: 'http://localhost:3000',
      FITNESS_DASHBOARD_DATA_DIR: dataDirectory,
      CREDENTIAL_ENCRYPTION_KEY: TEST_KEY,
      SHARE_TOKEN_SECRET,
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

// Write credentials directly to the data directory (bypasses API which calls Intervals.icu)
async function writeCredentials(dataDirectory, apiKey = 'test-api-key', athleteId = 'i123456') {
  await fs.writeFile(
    path.join(dataDirectory, 'credentials.json'),
    JSON.stringify({ version: 1, encrypted: false, apiKey, athleteId }, null, 2),
    { encoding: 'utf8', mode: 0o600 }
  )
}

// Paylaşılan dashboard isteğinin gerçek Intervals.icu'ya gitmemesi için yerel taklit sunucu.
async function startFakeIntervalsUpstream(t) {
  const server = http.createServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://127.0.0.1')
    response.setHeader('Content-Type', 'application/json')

    if (pathname === '/api/v1/athlete/i123456') {
      response.end(JSON.stringify({ id: 'i123456', name: 'Test Athlete' }))
    } else if (
      pathname === '/api/v1/athlete/i123456/activities' ||
      pathname === '/api/v1/athlete/i123456/wellness'
    ) {
      response.end('[]')
    } else {
      response.statusCode = 404
      response.end(JSON.stringify({ message: 'not found' }))
    }
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => server.close(resolve)))
  return server.address().port
}

// ----- Unit tests for shareLinks utility functions -----

test('generateShareToken creates a valid token with athleteId and expiry', () => {
  const result = generateShareToken({
    athleteId: 'i123456',
    allowedRoutes: ['/api/dashboard', '/api/activities'],
    expiresInDays: 7,
    label: 'Test Paylaşımı',
  })

  assert.ok(result.token)
  assert.ok(result.url)
  assert.ok(result.expiresAt)
  assert.equal(result.athleteId, 'i123456')
  assert.equal(result.label, 'Test Paylaşımı')
  assert.equal(result.expiresInDays, 7)
  assert.ok(result.url.includes('/shared/'))
})

test('verifyShareToken validates a valid token', () => {
  const { token } = generateShareToken({
    athleteId: 'i123456',
    allowedRoutes: ['/api/dashboard'],
    expiresInDays: 30,
  })

  const result = verifyShareToken(token)
  assert.ok(result.valid)
  assert.ok(result.payload)
  assert.equal(result.payload.athleteId, 'i123456')
  assert.ok(Array.isArray(result.payload.allowedRoutes))
})

test('verifyShareToken rejects expired token', () => {
  const past = Math.floor(Date.now() / 1000) - 86400 // 1 day ago
  const expiredToken = jwt.encode(
    { sub: 'share', athleteId: 'i123456', exp: past, iat: past - 3600, nonce: 'test-expired' },
    SHARE_TOKEN_SECRET,
    'HS256'
  )

  const result = verifyShareToken(expiredToken)
  assert.ok(!result.valid)
  assert.ok(result.error)
  assert.ok(result.error.length > 0)
})

test('verifyShareToken rejects invalid token', () => {
  const result = verifyShareToken('invalid.token.string')
  assert.ok(!result.valid)
  assert.ok(result.error)
})

test('verifyShareToken rejects wrong subject', () => {
  const wrongToken = jwt.encode(
    { sub: 'not-share', athleteId: 'i123456', exp: Math.floor(Date.now() / 1000) + 86400 },
    SHARE_TOKEN_SECRET,
    'HS256'
  )

  const result = verifyShareToken(wrongToken)
  assert.ok(!result.valid)
})

test('setShareTokenSecret changes the secret used for signing', () => {
  const customSecret = 'test-secret-for-setter-1234567890'
  setShareTokenSecret(customSecret)
  try {
    const { token } = generateShareToken({ athleteId: 'i123456', expiresInDays: 1 })
    const payload = jwt.decode(token, customSecret, false, 'HS256')
    assert.equal(payload.athleteId, 'i123456')
    assert.ok(verifyShareToken(token).valid)
    assert.throws(() => jwt.decode(token, SHARE_TOKEN_SECRET, false, 'HS256'))
  } finally {
    setShareTokenSecret(SHARE_TOKEN_SECRET)
  }
})

test('checkRouteAllowed matches exact and prefix routes', () => {
  const payload = { allowedRoutes: ['/api/dashboard', '/api/activities/*'] }

  assert.ok(checkRouteAllowed(payload, '/api/dashboard'))
  assert.ok(checkRouteAllowed(payload, '/api/activities/i100/analysis'))
  assert.ok(!checkRouteAllowed(payload, '/api/settings'))
  assert.ok(!checkRouteAllowed(payload, '/api/wellness'))
})

test('parseShareTokenFromUrl extracts token from share URL', () => {
  const token = 'abc123def456'
  const url = `http://localhost:3000/shared/${token}`
  assert.equal(parseShareTokenFromUrl(url), token)

  assert.equal(parseShareTokenFromUrl('http://localhost:3000/dashboard'), null)
  assert.equal(parseShareTokenFromUrl('not-a-url'), null)
})

// ----- Integration tests for share API endpoints -----

test('POST /api/share generates a share token', async t => {
  const dataDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'fitness-dashboard-api-share-'))
  await writeCredentials(dataDirectory)
  const { port } = await startApi(t, {}, dataDirectory)

  const response = await request({
    port,
    path: '/api/share',
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
    body: JSON.stringify({
      athleteId: 'i123456',
      expiresInDays: 7,
      label: 'Test Paylaşımı',
      routes: ['/api/dashboard', '/api/activities'],
    }),
  })

  assert.equal(response.status, 200)
  const body = response.json()
  assert.ok(body.token)
  assert.ok(body.url)
  assert.ok(body.expiresAt)
  assert.equal(body.athleteId, 'i123456')
  assert.equal(body.label, 'Test Paylaşımı')
})

test('POST /api/share returns 503 when no credentials configured', async t => {
  const { port } = await startApi(t, { INTERVALS_API_KEY: '', INTERVALS_ATHLETE_ID: '' })

  const response = await request({
    port,
    path: '/api/share',
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
    body: JSON.stringify({
      athleteId: 'i123456',
      expiresInDays: 7,
    }),
  })

  assert.equal(response.status, 503)
})

test('GET /api/shared/:token returns dashboard data with default routes', async t => {
  const dataDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'fitness-dashboard-api-share-'))
  await writeCredentials(dataDirectory)
  const upstreamPort = await startFakeIntervalsUpstream(t)
  const { port } = await startApi(t, {
    INTERVALS_API_BASE_URL: `http://127.0.0.1:${upstreamPort}/api/v1`,
  }, dataDirectory)

  // Özel routes geçilmez; varsayılan listede /api/shared/* bulunmalı.
  const createResponse = await request({
    port,
    path: '/api/share',
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
    body: JSON.stringify({ athleteId: 'i123456', expiresInDays: 30, label: 'Test Paylaşımı' }),
  })
  assert.equal(createResponse.status, 200)
  const token = createResponse.json().token

  const localVerify = verifyShareToken(token)
  assert.equal(localVerify.valid, true, localVerify.error)

  const response = await request({ port, path: `/api/shared/${token}`, method: 'GET' })
  assert.equal(response.status, 200, `Beklenmeyen durum: ${response.status}. Body: ${response.body}`)
  const body = response.json()
  assert.equal(body.shared, true)
  assert.equal(body.sharedBy, 'i123456')
  assert.equal(body.athlete.name, 'Test Athlete')
})

test('GET /api/shared/:token rejects tokens without shared route permission', async t => {
  const dataDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'fitness-dashboard-api-share-'))
  await writeCredentials(dataDirectory)
  const { port } = await startApi(t, {}, dataDirectory)

  const createResponse = await request({
    port,
    path: '/api/share',
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
    body: JSON.stringify({ athleteId: 'i123456', routes: ['/api/dashboard'] }),
  })
  assert.equal(createResponse.status, 200)
  const token = createResponse.json().token

  const response = await request({ port, path: `/api/shared/${token}`, method: 'GET' })
  assert.equal(response.status, 403, `Body: ${response.body}`)
})

test('GET /api/shared/:token returns 401 for invalid token', async t => {
  const { port } = await startApi(t)

  const response = await request({
    port,
    path: '/api/shared/invalid.token.string',
    method: 'GET',
  })

  assert.equal(response.status, 401)
  assert.ok(response.json().error)
})

test('GET /api/shared/:token returns 401 for expired token', async t => {
  const { port } = await startApi(t)

  const expiredToken = jwt.encode(
    { sub: 'share', athleteId: 'i123456', exp: Math.floor(Date.now() / 1000) - 3600, iat: Math.floor(Date.now() / 1000) - 7200, nonce: 'expired' },
    SHARE_TOKEN_SECRET,
    'HS256'
  )

  const response = await request({
    port,
    path: `/api/shared/${expiredToken}`,
    method: 'GET',
  })

  assert.equal(response.status, 401)
})
