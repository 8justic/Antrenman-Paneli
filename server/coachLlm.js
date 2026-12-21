// Akıl yürüten (reasoning) modeller yanıtı uzun bir iç düşünce turundan sonra
// üretir; 60 saniye bu modeller için yetmiyordu.
const DEFAULT_CHAT_TIMEOUT_MS = 120000
const DEFAULT_MODELS_TIMEOUT_MS = 15000
const MAX_MESSAGES = 40
const MAX_MESSAGE_LENGTH = 20000

function createServiceError(message, { status = 0, code = '' } = {}) {
  const error = new Error(message)
  if (status) error.status = status
  if (code) error.code = code
  return error
}

/**
 * OpenAI uyumlu sohbet endpoint'ini doğrular ve tam biçime getirir.
 * Kullanıcı ".../v1" yazarsa ".../v1/chat/completions" olarak tamamlanır.
 */
export function normalizeChatEndpoint(value) {
  const text = String(value || '').trim()
  if (!text) throw new TypeError('Endpoint adresi gerekli.')

  let url
  try {
    url = new URL(text)
  } catch {
    throw new TypeError('Endpoint adresi geçersiz.')
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new TypeError('Endpoint yalnızca http veya https olabilir.')
  }
  if (url.username || url.password) {
    throw new TypeError('Endpoint adresinde kullanıcı bilgisi bulunamaz.')
  }

  url.hash = ''
  let pathname = url.pathname.replace(/\/+$/, '')
  if (pathname.endsWith('/chat/completions')) {
    // Zaten tam sohbet endpoint'i.
  } else if (pathname === '/v1' || pathname.endsWith('/v1')) {
    pathname = `${pathname}/chat/completions`
  } else {
    throw new TypeError('Endpoint .../chat/completions veya .../v1 biçiminde olmalı.')
  }

  url.pathname = pathname
  return url.toString()
}

/**
 * Sohbet endpoint'inden OpenAI uyumlu model listesi endpoint'ini üretir.
 */
export function toModelsEndpoint(value) {
  const url = new URL(normalizeChatEndpoint(value))
  url.pathname = url.pathname.replace(/\/chat\/completions$/, '/models')
  url.search = ''
  return url.toString()
}

function describeStatus(status) {
  if (status === 401 || status === 403) return `API anahtarı geçersiz veya yetkisiz (${status}).`
  if (status === 402) return 'Sağlayıcı kotası dolmuş görünüyor (402).'
  if (status === 404) return 'Endpoint veya model bulunamadı (404).'
  if (status === 405) return 'Bu sağlayıcı model listesi endpointini desteklemiyor (405).'
  if (status === 410) return 'Seçilen model artık kullanılmıyor (410). Model listesinden güncel bir model seçin.'
  if (status === 429) return 'Sağlayıcı istek sınırı aşıldı (429). Biraz sonra tekrar deneyin.'
  if (status === 400 || status === 422) {
    return `Sağlayıcı isteği reddetti (${status}). Endpoint ve model adını kontrol edin.`
  }
  if (status >= 500) return `Sağlayıcı sunucusu hata verdi (${status}). Biraz sonra tekrar deneyin.`
  return `Sağlayıcı isteği başarısız oldu (${status}).`
}

function normalizeMessages(messages) {
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new TypeError('Mesaj listesi gerekli.')
  }
  if (messages.length > MAX_MESSAGES) {
    throw new TypeError('Çok fazla mesaj gönderildi.')
  }
  return messages.map(message => {
    const role = String(message?.role || '').trim()
    const content = typeof message?.content === 'string' ? message.content : ''
    if (!['system', 'user', 'assistant'].includes(role)) {
      throw new TypeError('Mesaj rolü geçersiz.')
    }
    if (!content.trim()) {
      throw new TypeError('Mesaj içeriği boş olamaz.')
    }
    if (content.length > MAX_MESSAGE_LENGTH) {
      throw new TypeError('Mesaj içeriği çok uzun.')
    }
    return { role, content }
  })
}

function normalizeModel(value) {
  const model = String(value || '').trim()
  if (!model) throw new TypeError('Model adı gerekli.')
  if (model.length > 200) throw new TypeError('Model adı çok uzun.')
  return model
}

export function createCoachLlmService({
  fetchImpl = globalThis.fetch,
  chatTimeoutMs = DEFAULT_CHAT_TIMEOUT_MS,
  modelsTimeoutMs = DEFAULT_MODELS_TIMEOUT_MS,
} = {}) {
  if (typeof fetchImpl !== 'function') {
    throw new TypeError('LLM servisi için fetch desteği gerekli.')
  }

  async function requestJson(url, options, timeoutMs) {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

    try {
      const response = await fetchImpl(url, { ...options, signal: controller.signal })
      if (!response.ok) {
        // Sağlayıcı gövdesini tüket ama istemciye sızdırma; sadece durum kodunu eşle.
        await response.text().catch(() => '')
        throw createServiceError(describeStatus(response.status), {
          status: response.status,
          code: 'UPSTREAM_ERROR',
        })
      }
      try {
        return await response.json()
      } catch {
        throw createServiceError('Sağlayıcı geçersiz JSON yanıtı döndürdü.', {
          status: response.status,
          code: 'INVALID_BODY',
        })
      }
    } catch (error) {
      if (error?.name === 'AbortError' || error?.name === 'TimeoutError' || error?.code === 'ABORT_ERR') {
        throw createServiceError('Sağlayıcı isteği zaman aşımına uğradı.', { code: 'TIMEOUT' })
      }
      if (error?.status) throw error
      throw createServiceError(
        'Sağlayıcıya ulaşılamadı. İnternet bağlantısını ve endpoint adresini kontrol edin.',
        { code: 'NETWORK' },
      )
    } finally {
      clearTimeout(timeoutId)
    }
  }

  async function listModels({ endpoint, apiKey } = {}) {
    const modelsEndpoint = toModelsEndpoint(endpoint)
    const headers = { Accept: 'application/json' }
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`

    const payload = await requestJson(modelsEndpoint, { method: 'GET', headers }, modelsTimeoutMs)
    const entries = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.data)
        ? payload.data
        : []

    const models = entries
      .map(entry => (typeof entry === 'string' ? entry : entry?.id))
      .filter(value => typeof value === 'string')
      .map(value => value.trim())
      .filter(Boolean)

    return [...new Set(models)].sort((a, b) => a.localeCompare(b))
  }

  async function complete({ endpoint, apiKey } = {}, body = {}) {
    const chatEndpoint = normalizeChatEndpoint(endpoint)
    const model = normalizeModel(body?.model)
    const messages = normalizeMessages(body?.messages)

    const temperature = Number.isFinite(Number(body.temperature))
      ? Math.min(Math.max(Number(body.temperature), 0), 2)
      : 0.3
    const maxTokens = Number.isFinite(Number(body.maxTokens))
      ? Math.min(Math.max(Math.trunc(Number(body.maxTokens)), 1), 4000)
      : 800

    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    }
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`

    let data
    try {
      data = await requestJson(chatEndpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model,
          messages,
          temperature,
          max_tokens: maxTokens,
          stream: false,
        }),
      }, chatTimeoutMs)
    } catch (error) {
      if (error?.status === 404) {
        throw createServiceError(
          'Seçilen model sohbeti desteklemiyor olabilir (404). Model listesinden bir sohbet modeli seçin.',
          { status: 404, code: 'MODEL_NOT_FOUND' },
        )
      }
      throw error
    }

    let content = data?.choices?.[0]?.message?.content
    if (Array.isArray(content)) {
      content = content.map(part => (typeof part === 'string' ? part : part?.text || '')).join('')
    }
    content = typeof content === 'string' ? content.trim() : ''
    if (!content) {
      // Akıl yürüten modeller (örn. NVIDIA Nemotron "super" ailesi) yanıt
      // bütçesinin tamamını iç düşüncede tüketebilir ve content boş kalır.
      const finishReason = String(data?.choices?.[0]?.finish_reason || '')
      const reasoningTokens = Number(
        data?.usage?.completion_tokens_details?.reasoning_tokens || 0,
      )
      if (finishReason === 'length' && reasoningTokens >= maxTokens) {
        throw createServiceError(
          'Model yanıta geçemeden token sınırına ulaştı: akıl yürüten bu model için daha geniş bir token bütçesi gerekiyor.',
          { status: 502, code: 'REASONING_EXHAUSTED' },
        )
      }
      throw createServiceError('Model boş yanıt döndürdü.', {
        status: 502,
        code: 'EMPTY_RESPONSE',
      })
    }

    return {
      content,
      model: String(data?.model || model),
      usage: data?.usage && typeof data.usage === 'object' ? data.usage : null,
    }
  }

  async function testConnection({ endpoint, apiKey, model } = {}) {
    const startedAt = Date.now()
    const selectedModel = String(model || '').trim()

    try {
      const models = await listModels({ endpoint, apiKey })
      return {
        ok: true,
        status: 200,
        latencyMs: Date.now() - startedAt,
        modelCount: models.length,
        modelAvailable: selectedModel ? models.includes(selectedModel) : true,
      }
    } catch (error) {
      // Bazı gateway'ler /models sunmaz; küçük bir sohbet isteğiyle doğrula.
      if (error?.status === 404 || error?.status === 405) {
        try {
          await complete({ endpoint, apiKey }, {
            model: selectedModel,
            messages: [{ role: 'user', content: 'ping' }],
            temperature: 0,
            maxTokens: 1,
          })
          return { ok: true, status: 200, latencyMs: Date.now() - startedAt }
        } catch (fallbackError) {
          return {
            ok: false,
            status: fallbackError?.status || 0,
            error: fallbackError?.message || 'Bağlantı kurulamadı.',
            latencyMs: Date.now() - startedAt,
          }
        }
      }
      return {
        ok: false,
        status: error?.status || 0,
        error: error?.message || 'Bağlantı kurulamadı.',
        latencyMs: Date.now() - startedAt,
      }
    }
  }

  return { listModels, complete, testConnection }
}
