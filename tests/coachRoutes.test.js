import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createCredentialStore } from '../server/credentialStore.js'
import { createCoachConfigStore } from '../server/coachConfigStore.js'
import { startDashboardServer, closeServer } from '../server/start.js'

const NVIDIA_ENDPOINT = 'https://integrate.api.nvidia.com/v1/chat/completions'
const OPENROUTER_ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions'

function createFakeLlm() {
  const calls = { listModels: [], complete: [], testConnection: [] }
  return {
    calls,
    async listModels(config) {
      calls.listModels.push(config)
      return ['model-a', 'model-b']
    },
    async complete(config, body) {
      calls.complete.push({ config, body })
      return { content: 'Koç notu hazır.', model: body.model, usage: null }
    },
    async testConnection(config) {
      calls.testConnection.push(config)
      return { ok: true, status: 200, latencyMs: 3 }
    },
  }
}

async function withCoachServer({ withCoachStore = true, coachLlm = createFakeLlm() } = {}) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'coach-routes-'))
  const credentialStore = createCredentialStore({
    filePath: path.join(dir, 'credentials.json'),
    logger: { warn() {} },
    env: {},
  })
  const coachConfigStore = createCoachConfigStore({
    filePath: path.join(dir, 'coach-llm.json'),
    logger: { warn() {} },
  })

  const started = await startDashboardServer({
    credentialStore,
    authToken: '',
    staticDir: '',
    allowedOrigins: [],
    allowedHostPort: null,
    intervalsApiBaseUrl: 'https://intervals.icu/api/v1',
    logger: { error() {}, warn() {} },
    host: '127.0.0.1',
    port: 0,
    ...(withCoachStore ? { coachConfigStore } : {}),
    coachLlm,
  })

  async function api(pathname, { method = 'GET', body, csrf = true } = {}) {
    const headers = {}
    if (csrf) headers['X-Requested-With'] = 'XMLHttpRequest'
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    const response = await fetch(`${started.url}${pathname}`, {
      method,
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    })
    const text = await response.text()
    let json = null
    try {
      json = JSON.parse(text)
    } catch {}
    return { response, text, json }
  }

  async function cleanup() {
    await closeServer(started.server)
    await fs.rm(dir, { recursive: true, force: true })
  }

  return { ...started, dir, api, coachConfigStore, coachLlm, cleanup }
}

test('GET /api/coach/config reports an unconfigured coach without exposing a key', async () => {
  const server = await withCoachServer()
  try {
    const { response, text, json } = await server.api('/api/coach/config')
    assert.equal(response.status, 200)
    assert.equal(json.configured, false)
    assert.equal(json.endpoint, '')
    assert.equal(json.model, '')
    assert.equal(json.hasApiKey, false)
    assert.equal(json.apiKey, undefined)
    assert.ok(!text.includes('apiKey'))
  } finally {
    await server.cleanup()
  }
})

test('PUT /api/coach/config persists the provider and never returns the API key', async () => {
  const server = await withCoachServer()
  try {
    const saved = await server.api('/api/coach/config', {
      method: 'PUT',
      body: {
        endpoint: 'https://integrate.api.nvidia.com/v1',
        model: 'meta/llama-3.1-70b-instruct',
        apiKey: 'nvapi-super-secret',
      },
    })

    assert.equal(saved.response.status, 200)
    assert.equal(saved.json.configured, true)
    assert.equal(saved.json.endpoint, NVIDIA_ENDPOINT)
    assert.equal(saved.json.hasApiKey, true)
    assert.equal(saved.json.apiKey, undefined)
    assert.ok(!saved.text.includes('nvapi-super-secret'))

    const fetched = await server.api('/api/coach/config')
    assert.equal(fetched.json.configured, true)
    assert.equal(fetched.json.endpoint, NVIDIA_ENDPOINT)
    assert.equal(fetched.json.model, 'meta/llama-3.1-70b-instruct')
    assert.equal(fetched.json.hasApiKey, true)
    assert.ok(!fetched.text.includes('nvapi-super-secret'))

    const internal = await server.coachConfigStore.get()
    assert.equal(internal.apiKey, 'nvapi-super-secret')
  } finally {
    await server.cleanup()
  }
})

test('PUT /api/coach/config keeps the saved key when apiKey is omitted', async () => {
  const server = await withCoachServer()
  try {
    await server.api('/api/coach/config', {
      method: 'PUT',
      body: { endpoint: NVIDIA_ENDPOINT, model: 'model-a', apiKey: 'secret-a' },
    })
    const saved = await server.api('/api/coach/config', {
      method: 'PUT',
      body: { model: 'model-b' },
    })

    assert.equal(saved.response.status, 200)
    assert.equal(saved.json.model, 'model-b')
    assert.equal(saved.json.hasApiKey, true)
    assert.equal((await server.coachConfigStore.get()).apiKey, 'secret-a')
  } finally {
    await server.cleanup()
  }
})

test('PUT /api/coach/config clears the saved key when the endpoint changes', async () => {
  const server = await withCoachServer()
  try {
    await server.api('/api/coach/config', {
      method: 'PUT',
      body: { endpoint: NVIDIA_ENDPOINT, model: 'model-a', apiKey: 'secret-a' },
    })
    const saved = await server.api('/api/coach/config', {
      method: 'PUT',
      body: { endpoint: OPENROUTER_ENDPOINT, model: 'model-b' },
    })

    assert.equal(saved.response.status, 200)
    assert.equal(saved.json.endpoint, OPENROUTER_ENDPOINT)
    assert.equal(saved.json.hasApiKey, false)
    assert.equal((await server.coachConfigStore.get()).apiKey, '')
  } finally {
    await server.cleanup()
  }
})

test('PUT /api/coach/config rejects an invalid endpoint', async () => {
  const server = await withCoachServer()
  try {
    const { response, json } = await server.api('/api/coach/config', {
      method: 'PUT',
      body: { endpoint: 'file:///etc/passwd', model: 'model-a' },
    })
    assert.equal(response.status, 400)
    assert.match(json.error, /http/i)
  } finally {
    await server.cleanup()
  }
})

test('coach write routes require the CSRF header', async () => {
  const server = await withCoachServer()
  try {
    const { response } = await server.api('/api/coach/config', {
      method: 'PUT',
      body: { endpoint: NVIDIA_ENDPOINT, model: 'model-a' },
      csrf: false,
    })
    assert.equal(response.status, 403)
  } finally {
    await server.cleanup()
  }
})

test('POST /api/coach/models uses the stored endpoint and key', async () => {
  const server = await withCoachServer()
  try {
    await server.api('/api/coach/config', {
      method: 'PUT',
      body: { endpoint: NVIDIA_ENDPOINT, model: 'model-a', apiKey: 'secret-a' },
    })

    const { response, json } = await server.api('/api/coach/models', {
      method: 'POST',
      body: {},
    })

    assert.equal(response.status, 200)
    assert.deepEqual(json.models, ['model-a', 'model-b'])
    assert.equal(server.coachLlm.calls.listModels.length, 1)
    assert.equal(server.coachLlm.calls.listModels[0].endpoint, NVIDIA_ENDPOINT)
    assert.equal(server.coachLlm.calls.listModels[0].apiKey, 'secret-a')
  } finally {
    await server.cleanup()
  }
})

test('POST /api/coach/models never reuses the stored key for a different endpoint', async () => {
  const server = await withCoachServer()
  try {
    await server.api('/api/coach/config', {
      method: 'PUT',
      body: { endpoint: NVIDIA_ENDPOINT, model: 'model-a', apiKey: 'secret-a' },
    })

    const { response } = await server.api('/api/coach/models', {
      method: 'POST',
      body: { endpoint: OPENROUTER_ENDPOINT },
    })

    assert.equal(response.status, 200)
    assert.equal(server.coachLlm.calls.listModels[0].endpoint, OPENROUTER_ENDPOINT)
    assert.equal(server.coachLlm.calls.listModels[0].apiKey, '')
    assert.equal((await server.coachConfigStore.get()).endpoint, NVIDIA_ENDPOINT)
  } finally {
    await server.cleanup()
  }
})

test('POST /api/coach/complete validates messages and forwards the stored config', async () => {
  const server = await withCoachServer()
  try {
    await server.api('/api/coach/config', {
      method: 'PUT',
      body: { endpoint: NVIDIA_ENDPOINT, model: 'model-a', apiKey: 'secret-a' },
    })

    const invalid = await server.api('/api/coach/complete', {
      method: 'POST',
      body: { messages: [] },
    })
    assert.equal(invalid.response.status, 400)

    const { response, json } = await server.api('/api/coach/complete', {
      method: 'POST',
      body: {
        model: 'model-b',
        messages: [{ role: 'user', content: 'Merhaba' }],
        temperature: 0.3,
        maxTokens: 250,
      },
    })

    assert.equal(response.status, 200)
    assert.equal(json.content, 'Koç notu hazır.')
    assert.equal(server.coachLlm.calls.complete.length, 1)
    const call = server.coachLlm.calls.complete[0]
    assert.equal(call.config.endpoint, NVIDIA_ENDPOINT)
    assert.equal(call.config.apiKey, 'secret-a')
    assert.equal(call.body.model, 'model-b')
    assert.equal(call.body.maxTokens, 250)
    assert.deepEqual(call.body.messages, [{ role: 'user', content: 'Merhaba' }])
  } finally {
    await server.cleanup()
  }
})

test('POST /api/coach/test returns the connection result from the service', async () => {
  const server = await withCoachServer()
  try {
    const { response, json } = await server.api('/api/coach/test', {
      method: 'POST',
      body: { endpoint: NVIDIA_ENDPOINT, model: 'model-a', apiKey: 'secret-a' },
    })

    assert.equal(response.status, 200)
    assert.deepEqual(json, { ok: true, status: 200, latencyMs: 3 })
    assert.equal(server.coachLlm.calls.testConnection[0].apiKey, 'secret-a')
  } finally {
    await server.cleanup()
  }
})

test('coach routes return 503 when the server has no coach config store', async () => {
  const server = await withCoachServer({ withCoachStore: false })
  try {
    const { response, json } = await server.api('/api/coach/config')
    assert.equal(response.status, 503)
    assert.match(json.error, /kullanılamıyor/i)
  } finally {
    await server.cleanup()
  }
})

test('coach routes convert upstream failures into a generic 502 response', async () => {
  const coachLlm = createFakeLlm()
  coachLlm.listModels = async () => {
    const error = new Error('Sağlayıcıya ulaşılamadı.')
    error.status = 503
    throw error
  }
  const server = await withCoachServer({ coachLlm })
  try {
    await server.api('/api/coach/config', {
      method: 'PUT',
      body: { endpoint: NVIDIA_ENDPOINT, model: 'model-a', apiKey: 'secret-a' },
    })
    const { response, json, text } = await server.api('/api/coach/models', {
      method: 'POST',
      body: {},
    })

    assert.equal(response.status, 502)
    assert.match(json.error, /ulaşılamadı/i)
    assert.ok(!text.includes('secret-a'))
  } finally {
    await server.cleanup()
  }
})
