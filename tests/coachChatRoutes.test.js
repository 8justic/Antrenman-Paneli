import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createCredentialStore } from '../server/credentialStore.js'
import { createCoachConfigStore } from '../server/coachConfigStore.js'
import { createCoachChatStore } from '../server/coachChatStore.js'
import { startDashboardServer, closeServer } from '../server/start.js'
import { buildChatMessages } from '../server/coachChatContext.js'

const NVIDIA_ENDPOINT = 'https://integrate.api.nvidia.com/v1/chat/completions'

function createFakeLlm() {
  const calls = { complete: [] }
  return {
    calls,
    async listModels() {
      return ['model-a']
    },
    async testConnection() {
      return { ok: true, status: 200, latencyMs: 3 }
    },
    async complete(config, body) {
      calls.complete.push({ config, body })
      return { content: `Yanıt: ${body.messages.at(-1).content}`, model: body.model, usage: null }
    },
  }
}

async function withChatServer(t, {
  withChatStore = true,
  withConfig = true,
  coachLlm = createFakeLlm(),
} = {}) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'coach-chat-routes-'))
  t.after(() => fs.rm(dir, { recursive: true, force: true }))

  const credentialStore = createCredentialStore({
    filePath: path.join(dir, 'credentials.json'),
    logger: { warn() {} },
    env: {},
  })
  const coachConfigStore = createCoachConfigStore({
    filePath: path.join(dir, 'coach-llm.json'),
    logger: { warn() {} },
  })
  const coachChatStore = createCoachChatStore({
    filePath: path.join(dir, 'coach-chat.json'),
    logger: { warn() {} },
  })

  if (withConfig) {
    await coachConfigStore.save({
      endpoint: NVIDIA_ENDPOINT,
      model: 'model-a',
      apiKey: 'secret-key',
    })
  }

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
    coachConfigStore,
    coachLlm,
    ...(withChatStore ? { coachChatStore } : {}),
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

  t.after(() => closeServer(started.server))

  return {
    ...started,
    dir,
    api,
    coachConfigStore,
    coachChatStore,
    coachLlm,
  }
}

test('buildChatMessages keeps persona, new message and the newest history', () => {
  const storedMessages = Array.from({ length: 26 }, (_, index) => ({
    role: index % 2 === 0 ? 'user' : 'assistant',
    content: `gecmis-${index}`,
  }))
  const messages = buildChatMessages({
    storedMessages,
    content: 'yeni soru',
    context: 'CTL 60',
  })

  assert.equal(messages[0].role, 'system')
  assert.match(messages[0].content, /CTL 60/)
  assert.equal(messages.at(-1).role, 'user')
  assert.equal(messages.at(-1).content, 'yeni soru')
  assert.equal(messages.length, 22)
  assert.equal(messages[1].content, 'gecmis-6')
  const total = messages.reduce((sum, message) => sum + message.content.length, 0)
  assert.ok(total <= 16000)
})

test('buildChatMessages clips the context and keeps the request under budget', () => {
  const messages = buildChatMessages({
    storedMessages: [],
    content: 'yeni soru',
    context: 'x'.repeat(8000),
  })
  const system = messages[0].content

  assert.ok(system.includes('x'.repeat(6000)))
  assert.ok(!system.includes('x'.repeat(6001)))
  assert.ok(messages.reduce((sum, message) => sum + message.content.length, 0) <= 16000)
})

test('GET /api/coach/chat starts with an empty history', async t => {
  const server = await withChatServer(t)
  const { response, json } = await server.api('/api/coach/chat')

  assert.equal(response.status, 200)
  assert.deepEqual(json.messages, [])
  assert.equal(json.updatedAt, null)
  assert.equal(json.maxMessages, 200)
})

test('chat routes return 503 without a chat store', async t => {
  const server = await withChatServer(t, { withChatStore: false })

  const get = await server.api('/api/coach/chat')
  const post = await server.api('/api/coach/chat', { method: 'POST', body: { content: 'Merhaba' } })
  const del = await server.api('/api/coach/chat', { method: 'DELETE' })

  assert.equal(get.response.status, 503)
  assert.equal(post.response.status, 503)
  assert.equal(del.response.status, 503)
  assert.match(get.json.error, /sohbeti bu sunucuda kullanılamıyor/i)
})

test('POST /api/coach/chat requires saved provider settings', async t => {
  const server = await withChatServer(t, { withConfig: false })
  const { response, json } = await server.api('/api/coach/chat', {
    method: 'POST',
    body: { content: 'Merhaba' },
  })

  assert.equal(response.status, 400)
  assert.match(json.error, /sağlayıcı ayarlarını kaydedin/i)
  assert.equal(server.coachLlm.calls.complete.length, 0)
})

test('POST /api/coach/chat uses the stored provider and ignores body overrides', async t => {
  const server = await withChatServer(t)
  const { response, json, text } = await server.api('/api/coach/chat', {
    method: 'POST',
    body: {
      content: 'Merhaba koç',
      context: 'CTL 60, TSB -5',
      endpoint: 'https://evil.example/v1/chat/completions',
      model: 'evil-model',
      apiKey: 'evil-key',
    },
  })

  assert.equal(response.status, 200)
  assert.equal(json.messages.length, 2)
  assert.equal(json.messages[0].role, 'user')
  assert.equal(json.messages[0].content, 'Merhaba koç')
  assert.equal(json.messages[1].role, 'assistant')
  assert.equal(json.messages[1].content, 'Yanıt: Merhaba koç')

  const call = server.coachLlm.calls.complete[0]
  assert.equal(call.config.endpoint, NVIDIA_ENDPOINT)
  assert.equal(call.config.model, 'model-a')
  assert.equal(call.config.apiKey, 'secret-key')
  assert.equal(call.body.model, 'model-a')
  // Akıl yürüten modeller (örn. NVIDIA Nemotron) bütçenin tamamını iç düşüncede
  // harcayıp boş yanıt dönebiliyor; sohbet en yüksek token bütçesini istemeli.
  assert.equal(call.body.maxTokens, 4000)
  assert.equal(call.body.messages.at(-1).content, 'Merhaba koç')
  assert.match(call.body.messages[0].content, /CTL 60, TSB -5/)
  assert.ok(!text.includes('secret-key'))
  assert.ok(!text.includes('evil-key'))
})

test('POST /api/coach/chat sends at most the last 20 messages plus the new one', async t => {
  const server = await withChatServer(t)
  for (let index = 0; index < 10; index += 1) {
    await server.coachChatStore.appendExchange(`soru-${index}`, `cevap-${index}`)
  }

  const { response } = await server.api('/api/coach/chat', {
    method: 'POST',
    body: { content: 'yeni soru' },
  })

  assert.equal(response.status, 200)
  const sent = server.coachLlm.calls.complete[0].body.messages
  assert.equal(sent.length, 22)
  assert.equal(sent[0].role, 'system')
  assert.equal(sent[1].content, 'soru-0')
  assert.equal(sent.at(-2).content, 'cevap-9')
  assert.equal(sent.at(-1).content, 'yeni soru')
})

test('a failed LLM call does not persist a half exchange', async t => {
  const coachLlm = createFakeLlm()
  coachLlm.complete = async () => {
    const error = new Error('Seçilen model sohbeti desteklemiyor olabilir (404).')
    error.status = 404
    throw error
  }
  const server = await withChatServer(t, { coachLlm })

  const { response, json } = await server.api('/api/coach/chat', {
    method: 'POST',
    body: { content: 'Merhaba' },
  })

  assert.equal(response.status, 502)
  assert.match(json.error, /sohbeti desteklemiyor/i)
  assert.deepEqual((await server.coachChatStore.load()).messages, [])
})

test('POST /api/coach/chat validates content and context lengths', async t => {
  const server = await withChatServer(t)

  const empty = await server.api('/api/coach/chat', { method: 'POST', body: { content: '   ' } })
  const longContent = await server.api('/api/coach/chat', {
    method: 'POST',
    body: { content: 'a'.repeat(4001) },
  })
  const longContext = await server.api('/api/coach/chat', {
    method: 'POST',
    body: { content: 'Merhaba', context: 'x'.repeat(6001) },
  })

  assert.equal(empty.response.status, 400)
  assert.equal(longContent.response.status, 400)
  assert.equal(longContext.response.status, 400)
  assert.equal(server.coachLlm.calls.complete.length, 0)
})

test('DELETE /api/coach/chat clears the stored history', async t => {
  const server = await withChatServer(t)
  await server.coachChatStore.appendExchange('Merhaba', 'Selam')

  const { response, json } = await server.api('/api/coach/chat', { method: 'DELETE' })

  assert.equal(response.status, 200)
  assert.deepEqual(json.messages, [])
  assert.deepEqual((await server.coachChatStore.load()).messages, [])
})

test('POST /api/coach/chat requires the CSRF header', async t => {
  const server = await withChatServer(t)
  const { response } = await server.api('/api/coach/chat', {
    method: 'POST',
    csrf: false,
    body: { content: 'Merhaba' },
  })

  assert.equal(response.status, 403)
  assert.equal(server.coachLlm.calls.complete.length, 0)
})
