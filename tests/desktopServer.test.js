import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createCredentialStore } from '../server/credentialStore.js'
import { createDashboardApp } from '../server/app.js'
import { startDashboardServer, closeServer } from '../server/start.js'

const AUTH_TOKEN = 'test-app-token-123'

async function withTempStore() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'fitness-test-'))
  const filePath = path.join(dir, 'credentials.json')
  const store = createCredentialStore({ filePath, logger: { warn() {} }, env: {} })
  return { dir, filePath, store }
}

test('createDashboardApp requires credentialStore', () => {
  assert.throws(() => createDashboardApp({}), { name: 'TypeError', message: /Kimlik deposu/ })
})

test('embedded server: token required for /api/*', async () => {
  const { store, dir } = await withTempStore()
  const started = await startDashboardServer({
    credentialStore: store,
    authToken: AUTH_TOKEN,
    staticDir: '',
    allowedOrigins: [],
    allowedHostPort: null,
    intervalsApiBaseUrl: 'https://intervals.icu/api/v1',
    logger: { error() {}, warn() {} },
    host: '127.0.0.1',
    port: 0,
  })
  const port = started.port
  const base = `http://127.0.0.1:${port}`

  async function fetchWithTimeout(url, options = {}) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 5000)
    try {
      return await fetch(url, { ...options, signal: controller.signal })
    } finally {
      clearTimeout(timeout)
    }
  }

  try {
    // token olmadan 401
    const noToken = await fetchWithTimeout(`${base}/api/settings`)
    console.log('noToken status:', noToken.status)
    assert.equal(noToken.status, 401)

    // token ile 200 (yapılandırılmamış)
    const withToken = await fetchWithTimeout(`${base}/api/settings`, {
      headers: { 'x-app-token': AUTH_TOKEN }
    })
    console.log('withToken status:', withToken.status)
    assert.equal(withToken.status, 200)
    const json = await withToken.json()
    assert.equal(json.configured, false)

    // /api bilinmeyen 404 JSON
    const unknown = await fetchWithTimeout(`${base}/api/bilinmeyen`, { headers: { 'x-app-token': AUTH_TOKEN } })
    assert.equal(unknown.status, 404)
    assert.ok((await unknown.json()).error)

    // /yonetim.html 404 (SPA fallback'e düşmez)
    const yonetim = await fetchWithTimeout(`${base}/yonetim.html`, { headers: { 'x-app-token': AUTH_TOKEN } })
    console.log('yonetim status:', yonetim.status)
    assert.equal(yonetim.status, 404)
  } finally {
    await closeServer(started.server)
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('embedded server accepts the packaged app local origin but rejects remote origins', async () => {
  const { store, dir } = await withTempStore()
  const started = await startDashboardServer({
    credentialStore: store,
    authToken: AUTH_TOKEN,
    staticDir: '',
    allowedOrigins: [],
    allowedHostPort: null,
    intervalsApiBaseUrl: 'https://intervals.icu/api/v1',
    logger: { error() {}, warn() {} },
    host: '127.0.0.1',
    port: 0,
  })
  const url = `${started.url}/api/settings`

  try {
    const sameOrigin = await fetch(url, {
      headers: { 'x-app-token': AUTH_TOKEN, Origin: started.url },
    })
    assert.equal(sameOrigin.status, 200)

    const otherLocalPort = await fetch(url, {
      headers: { 'x-app-token': AUTH_TOKEN, Origin: 'http://127.0.0.1:59999' },
    })
    assert.equal(otherLocalPort.status, 200)

    const remoteOrigin = await fetch(url, {
      headers: { 'x-app-token': AUTH_TOKEN, Origin: 'https://attacker.example' },
    })
    assert.equal(remoteOrigin.status, 403)
  } finally {
    await closeServer(started.server)
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('non-desktop server still rejects unconfigured local origins', async () => {
  const { store, dir } = await withTempStore()
  const started = await startDashboardServer({
    credentialStore: store,
    authToken: '',
    staticDir: '',
    allowedOrigins: ['http://localhost:3000'],
    allowedHostPort: null,
    intervalsApiBaseUrl: 'https://intervals.icu/api/v1',
    logger: { error() {}, warn() {} },
    host: '127.0.0.1',
    port: 0,
  })

  try {
    const response = await fetch(`${started.url}/api/health`, {
      headers: { Origin: 'http://127.0.0.1:59999' },
    })
    assert.equal(response.status, 403)
  } finally {
    await closeServer(started.server)
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('startDashboardServer returns server, port, url', async () => {
  const { store, dir } = await withTempStore()
  const started = await startDashboardServer({
    credentialStore: store,
    authToken: AUTH_TOKEN,
    staticDir: '',
    allowedOrigins: [],
    allowedHostPort: null,
    host: '127.0.0.1',
    port: 0,
  })
  assert.ok(started.server)
  assert.ok(typeof started.port === 'number' && started.port > 0)
  assert.ok(started.url.startsWith('http://127.0.0.1:'))
  await closeServer(started.server)
  await fs.rm(dir, { recursive: true, force: true })
})

test('Host header validation allows any local port when allowedHostPort=null', async () => {
  const { store, dir } = await withTempStore()
  const started = await startDashboardServer({
    credentialStore: store,
    authToken: AUTH_TOKEN,
    staticDir: '',
    allowedOrigins: [],
    allowedHostPort: null,
    host: '127.0.0.1',
    port: 0,
  })
  const port = started.port
  
  async function fetchWithTimeout(url, options = {}) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 5000)
    try {
      return await fetch(url, { ...options, signal: controller.signal })
    } finally {
      clearTimeout(timeout)
    }
  }
  
  try {
    // farklı port numaralı Host header kabul edilmeli (allowedHostPort=null)
    const res = await fetchWithTimeout(`http://127.0.0.1:${port}/api/health`, {
      headers: { 'x-app-token': AUTH_TOKEN, 'Host': `127.0.0.1:${port}` }
    })
    console.log('Host test status:', res.status)
    assert.equal(res.status, 200)
  } finally {
    await closeServer(started.server)
    await fs.rm(dir, { recursive: true, force: true })
  }
})