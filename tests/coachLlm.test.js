import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createCoachLlmService,
  normalizeChatEndpoint,
  toModelsEndpoint,
} from '../server/coachLlm.js'

const CHAT_ENDPOINT = 'https://integrate.api.nvidia.com/v1/chat/completions'

function jsonResponse(body, { status = 200 } = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

test('normalizeChatEndpoint accepts base /v1 and full chat completion URLs', () => {
  assert.equal(normalizeChatEndpoint('https://integrate.api.nvidia.com/v1'), CHAT_ENDPOINT)
  assert.equal(normalizeChatEndpoint(' https://integrate.api.nvidia.com/v1/chat/completions/ '), CHAT_ENDPOINT)
  assert.equal(
    normalizeChatEndpoint('http://localhost:11434/v1/'),
    'http://localhost:11434/v1/chat/completions',
  )
  assert.throws(() => normalizeChatEndpoint('ftp://example.com/v1'), /http/)
  assert.throws(() => normalizeChatEndpoint('https://example.com/api'), /chat\/completions/)
  assert.throws(() => normalizeChatEndpoint(''), /gerekli/)
})

test('toModelsEndpoint derives the OpenAI-compatible models URL', () => {
  assert.equal(toModelsEndpoint(CHAT_ENDPOINT), 'https://integrate.api.nvidia.com/v1/models')
  assert.equal(
    toModelsEndpoint('http://localhost:11434/v1/chat/completions'),
    'http://localhost:11434/v1/models',
  )
})

test('listModels sends the bearer token and returns sorted unique model ids', async () => {
  const calls = []
  const fetchImpl = async (url, options) => {
    calls.push({ url: String(url), options })
    return jsonResponse({
      object: 'list',
      data: [
        { id: 'z-model' },
        { id: 'a-model' },
        { id: 'a-model' },
        { id: '' },
        null,
      ],
    })
  }
  const service = createCoachLlmService({ fetchImpl })

  const models = await service.listModels({ endpoint: CHAT_ENDPOINT, apiKey: 'nvapi-test' })

  assert.deepEqual(models, ['a-model', 'z-model'])
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, 'https://integrate.api.nvidia.com/v1/models')
  assert.equal(calls[0].options.method, 'GET')
  assert.equal(calls[0].options.headers.Authorization, 'Bearer nvapi-test')
})

test('listModels works without an API key for local providers', async () => {
  let authorization = 'missing'
  const fetchImpl = async (_url, options) => {
    authorization = options.headers.Authorization
    return jsonResponse({ data: [{ id: 'llama3.1:8b' }] })
  }
  const service = createCoachLlmService({ fetchImpl })

  const models = await service.listModels({ endpoint: CHAT_ENDPOINT, apiKey: '' })

  assert.deepEqual(models, ['llama3.1:8b'])
  assert.equal(authorization, undefined)
})

test('listModels maps a provider 401 to a friendly error without leaking the key', async () => {
  const service = createCoachLlmService({
    fetchImpl: async () => jsonResponse({ error: { message: 'invalid api key' } }, { status: 401 }),
  })

  await assert.rejects(
    () => service.listModels({ endpoint: CHAT_ENDPOINT, apiKey: 'nvapi-super-secret' }),
    error => {
      assert.equal(error.status, 401)
      assert.match(error.message, /anahtar/i)
      assert.ok(!error.message.includes('nvapi-super-secret'))
      return true
    },
  )
})

test('complete posts an OpenAI-compatible request and trims the answer', async () => {
  let requestBody = null
  const fetchImpl = async (_url, options) => {
    requestBody = JSON.parse(options.body)
    return jsonResponse({
      model: 'meta/llama-3.1-70b-instruct',
      choices: [{ message: { content: '  Haftalık plan hazır.  ' } }],
      usage: { total_tokens: 42 },
    })
  }
  const service = createCoachLlmService({ fetchImpl })

  const result = await service.complete(
    { endpoint: CHAT_ENDPOINT, apiKey: 'nvapi-test' },
    {
      model: 'meta/llama-3.1-70b-instruct',
      messages: [{ role: 'user', content: 'Merhaba' }],
      temperature: 0.2,
      maxTokens: 120,
    },
  )

  assert.equal(result.content, 'Haftalık plan hazır.')
  assert.equal(result.model, 'meta/llama-3.1-70b-instruct')
  assert.deepEqual(result.usage, { total_tokens: 42 })
  assert.equal(requestBody.model, 'meta/llama-3.1-70b-instruct')
  assert.equal(requestBody.stream, false)
  assert.equal(requestBody.max_tokens, 120)
  assert.equal(requestBody.temperature, 0.2)
  assert.deepEqual(requestBody.messages, [{ role: 'user', content: 'Merhaba' }])
})

test('complete rejects an empty model answer', async () => {
  const service = createCoachLlmService({
    fetchImpl: async () => jsonResponse({ choices: [{ message: { content: '   ' } }] }),
  })

  await assert.rejects(
    () => service.complete(
      { endpoint: CHAT_ENDPOINT, apiKey: 'k' },
      { model: 'm', messages: [{ role: 'user', content: 'Merhaba' }] },
    ),
    /boş yanıt/i,
  )
})

test('complete explains a reasoning model that used all tokens before answering', async () => {
  const service = createCoachLlmService({
    fetchImpl: async () => jsonResponse({
      choices: [{
        message: { content: '', reasoning_content: 'çok uzun iç düşünce' },
        finish_reason: 'length',
      }],
      usage: {
        completion_tokens: 1200,
        completion_tokens_details: { reasoning_tokens: 1200 },
      },
    }),
  })

  await assert.rejects(
    () => service.complete(
      { endpoint: CHAT_ENDPOINT, apiKey: 'k' },
      { model: 'reasoning-model', messages: [{ role: 'user', content: 'Merhaba' }], maxTokens: 1200 },
    ),
    error => {
      assert.equal(error.status, 502)
      assert.equal(error.code, 'REASONING_EXHAUSTED')
      assert.match(error.message, /token/)
      return true
    },
  )
})

test('complete explains a 404 as an unsupported chat model', async () => {
  const service = createCoachLlmService({
    fetchImpl: async () => jsonResponse({ error: { message: 'not found' } }, { status: 404 }),
  })

  await assert.rejects(
    () => service.complete(
      { endpoint: CHAT_ENDPOINT, apiKey: 'k' },
      { model: 'guard-model', messages: [{ role: 'user', content: 'Merhaba' }] },
    ),
    error => {
      assert.equal(error.status, 404)
      assert.match(error.message, /sohbet/i)
      return true
    },
  )
})

test('complete accepts a 22-message chat request and rejects more than 40', async () => {
  const requests = []
  const service = createCoachLlmService({
    fetchImpl: async (_url, options) => {
      requests.push(JSON.parse(options.body))
      return jsonResponse({ choices: [{ message: { content: 'ok' } }] })
    },
  })
  const messages = [
    { role: 'system', content: 'sistem' },
    ...Array.from({ length: 20 }, (_, index) => ({
      role: index % 2 === 0 ? 'user' : 'assistant',
      content: `m${index}`,
    })),
    { role: 'user', content: 'yeni' },
  ]

  const result = await service.complete(
    { endpoint: CHAT_ENDPOINT, apiKey: 'k' },
    { model: 'model-a', messages },
  )
  assert.equal(result.content, 'ok')
  assert.equal(requests[0].messages.length, 22)

  await assert.rejects(
    () => service.complete(
      { endpoint: CHAT_ENDPOINT, apiKey: 'k' },
      {
        model: 'model-a',
        messages: Array.from({ length: 41 }, () => ({ role: 'user', content: 'x' })),
      },
    ),
    /Çok fazla mesaj/,
  )
})

test('complete turns network failures into a generic connection error', async () => {
  const service = createCoachLlmService({
    fetchImpl: async () => {
      throw new TypeError('fetch failed')
    },
  })

  await assert.rejects(
    () => service.complete(
      { endpoint: CHAT_ENDPOINT, apiKey: 'k' },
      { model: 'm', messages: [{ role: 'user', content: 'Merhaba' }] },
    ),
    /ulaşılamadı/i,
  )
})

test('testConnection reports model listing success', async () => {
  const fetchImpl = async () => jsonResponse({ data: [{ id: 'model-a' }] })
  const service = createCoachLlmService({ fetchImpl })

  const result = await service.testConnection({
    endpoint: CHAT_ENDPOINT,
    apiKey: 'k',
    model: 'model-a',
  })

  assert.equal(result.ok, true)
  assert.equal(result.status, 200)
  assert.equal(typeof result.latencyMs, 'number')
})

test('testConnection falls back to a tiny chat request when /models is unavailable', async () => {
  const urls = []
  const fetchImpl = async (url, options) => {
    urls.push(String(url))
    if (String(url).endsWith('/models')) {
      return jsonResponse({ error: 'not found' }, { status: 404 })
    }
    const body = JSON.parse(options.body)
    assert.equal(body.max_tokens, 1)
    return jsonResponse({ choices: [{ message: { content: 'ok' } }] })
  }
  const service = createCoachLlmService({ fetchImpl })

  const result = await service.testConnection({
    endpoint: CHAT_ENDPOINT,
    apiKey: 'k',
    model: 'model-a',
  })

  assert.equal(result.ok, true)
  assert.equal(urls.length, 2)
  assert.ok(urls[0].endsWith('/models'))
  assert.ok(urls[1].endsWith('/chat/completions'))
})

test('testConnection returns ok:false with the provider message on auth failure', async () => {
  const service = createCoachLlmService({
    fetchImpl: async () => jsonResponse({ error: 'bad key' }, { status: 401 }),
  })

  const result = await service.testConnection({
    endpoint: CHAT_ENDPOINT,
    apiKey: 'wrong',
    model: 'model-a',
  })

  assert.equal(result.ok, false)
  assert.equal(result.status, 401)
  assert.match(result.error, /anahtar/i)
})

test('service rejects a non-http endpoint before calling fetch', async () => {
  let called = false
  const service = createCoachLlmService({
    fetchImpl: async () => {
      called = true
      return jsonResponse({ data: [] })
    },
  })

  await assert.rejects(
    () => service.listModels({ endpoint: 'file:///etc/passwd', apiKey: '' }),
    /http/,
  )
  assert.equal(called, false)
})
