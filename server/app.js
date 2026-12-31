import express from 'express'
import cors from 'cors'
import axios from 'axios'
import path from 'node:path'
import jwt from 'jwt-simple'
import helmet from 'helmet'
import { isAllowedHost, isLocalOrigin, createRateLimiter, requireCsrfHeader, isValidApiKey } from './apiSecurity.js'
import { buildActivityAnalysis } from '../src/utils/activityAnalysis.js'
import { generateShareToken, verifyShareToken, checkRouteAllowed, MAX_EXPIRY_DAYS } from '../src/utils/shareLinks.js'
import { getRunningNews } from './newsFeed.js'
import { getWeatherForecast } from './weatherService.js'
import { getRunRepeatShoeInfo } from './runRepeat.js'
import { createCoachLlmService, normalizeChatEndpoint } from './coachLlm.js'
import { buildChatMessages } from './coachChatContext.js'

const DEFAULT_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:3001',
  'http://127.0.0.1:3001',
  'http://localhost:3002',
  'http://127.0.0.1:3002',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
]

const ATHLETE_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/

// Audit logging for security events
const AUDIT_EVENTS = {
  AUTH_FAILURE: 'auth_failure',
  RATE_LIMIT_EXCEEDED: 'rate_limit_exceeded',
  HOST_REJECTED: 'host_rejected',
  CSRF_FAILURE: 'csrf_failure',
  SETTINGS_LOCKOUT: 'settings_lockout',
  SETTINGS_FAILURE: 'settings_failure',
  TAMPER_DETECTED: 'tamper_detected',
  INVALID_ACTIVITY_ID: 'invalid_activity_id',
  MALFORMED_JSON: 'malformed_json',
  OVERSIZED_REQUEST: 'oversized_request',
}

function createAuditLogger(logger = console) {
  return {
    log(event, details = {}) {
      const entry = {
        timestamp: new Date().toISOString(),
        event,
        ...details,
      }
      logger.warn?.(`[AUDIT] ${JSON.stringify(entry)}`)
    },
    authFailure(ip, reason, endpoint) {
      this.log(AUDIT_EVENTS.AUTH_FAILURE, { ip, reason, endpoint })
    },
    rateLimitExceeded(ip, endpoint, retryAfter) {
      this.log(AUDIT_EVENTS.RATE_LIMIT_EXCEEDED, { ip, endpoint, retryAfter })
    },
    hostRejected(ip, host, endpoint) {
      this.log(AUDIT_EVENTS.HOST_REJECTED, { ip, host, endpoint })
    },
    csrfFailure(ip, method, endpoint) {
      this.log(AUDIT_EVENTS.CSRF_FAILURE, { ip, method, endpoint })
    },
    settingsLockout(ip, attempts) {
      this.log(AUDIT_EVENTS.SETTINGS_LOCKOUT, { ip, attempts })
    },
    settingsFailure(ip, reason) {
      this.log(AUDIT_EVENTS.SETTINGS_FAILURE, { ip, reason })
    },
    tamperDetected(ip, endpoint) {
      this.log(AUDIT_EVENTS.TAMPER_DETECTED, { ip, endpoint })
    },
    invalidActivityId(ip, activityId, endpoint) {
      this.log(AUDIT_EVENTS.INVALID_ACTIVITY_ID, { ip, activityId, endpoint })
    },
    malformedJson(ip, endpoint) {
      this.log(AUDIT_EVENTS.MALFORMED_JSON, { ip, endpoint })
    },
    oversizedRequest(ip, endpoint, size) {
      this.log(AUDIT_EVENTS.OVERSIZED_REQUEST, { ip, endpoint, size })
    },
  }
}

// Account lockout / progressive delay for /api/settings
const SETTINGS_ATTEMPTS = new Map()
// Config: max 5 failed attempts before lockout, 15 min lockout, progressive delay
const SETTINGS_MAX_ATTEMPTS = 5
const SETTINGS_LOCKOUT_MS = 15 * 60 * 1000 // 15 minutes
const SETTINGS_BASE_DELAY_MS = 1000 // 1 second base delay

function getClientIp(request) {
  return request.ip || request.socket?.remoteAddress || 'unknown'
}

function checkSettingsLockout(ip) {
  const now = Date.now()
  const record = SETTINGS_ATTEMPTS.get(ip)
  if (!record) return { allowed: true, delay: 0 }

  // Clean up expired lockout
  if (record.lockedUntil && record.lockedUntil > now) {
    const retryAfter = Math.ceil((record.lockedUntil - now) / 1000)
    return { allowed: false, delay: 0, retryAfter, locked: true }
  }

  // Progressive delay based on failed attempts
  if (record.count > 0) {
    const delay = SETTINGS_BASE_DELAY_MS * Math.pow(2, record.count - 1) // 1s, 2s, 4s, 8s, 16s
    return { allowed: true, delay }
  }

  return { allowed: true, delay: 0 }
}

function recordSettingsFailure(ip, audit) {
  const now = Date.now()
  const record = SETTINGS_ATTEMPTS.get(ip) || { count: 0, lockedUntil: 0 }
  record.count += 1
  if (record.count >= SETTINGS_MAX_ATTEMPTS) {
    record.lockedUntil = now + SETTINGS_LOCKOUT_MS
    audit?.settingsLockout(ip, record.count)
  } else {
    audit?.settingsFailure(ip, `failed_attempt_${record.count}`)
  }
  SETTINGS_ATTEMPTS.set(ip, record)
}

function recordSettingsSuccess(ip) {
  SETTINGS_ATTEMPTS.delete(ip)
}

// Periodic cleanup of expired entries
setInterval(() => {
  const now = Date.now()
  for (const [ip, record] of SETTINGS_ATTEMPTS.entries()) {
    if (record.lockedUntil && record.lockedUntil < now && record.count === 0) {
      SETTINGS_ATTEMPTS.delete(ip)
    }
  }
}, 5 * 60 * 1000).unref() // Run every 5 minutes

export function createIntervalsClient(apiKey, intervalsApiBaseUrl) {
  return axios.create({
    baseURL: intervalsApiBaseUrl,
    timeout: 20000,
    headers: apiKey
      ? { Authorization: `Basic ${Buffer.from(`API_KEY:${apiKey}`).toString('base64')}` }
      : {},
  })
}

export async function verifyIntervalsCredentials({ apiKey, athleteId, intervalsApiBaseUrl }) {
  const api = createIntervalsClient(apiKey, intervalsApiBaseUrl)
  const athlete = await api.get(`/athlete/${encodeURIComponent(athleteId)}`)
  return { athleteName: athlete.data?.name || '' }
}

function logUpstreamFailure(label, error) {
  const status = Number(error?.response?.status || error?.status)
  const message = error?.response?.data?.message || error?.message || 'bilinmeyen hata'
  console.error(`${label}:`, status || 'ağ hatası', typeof message === 'string' ? message.slice(0, 300) : 'bilinmeyen hata')
}

function sendUpstreamFailure(response, { status, error, label, message }) {
  logUpstreamFailure(label, error)
  return response.status(status >= 400 && status < 500 ? status : 502).json({ error: message })
}

const COACH_ENDPOINT_MAX_LENGTH = 500
const COACH_MODEL_MAX_LENGTH = 200
const COACH_API_KEY_MAX_LENGTH = 500
const COACH_CHAT_CONTENT_MAX_LENGTH = 4000
const COACH_CHAT_CONTEXT_MAX_LENGTH = 6000

function readCoachText(value, { label, maxLength }) {
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'string') throw new TypeError(`${label} metin olmalı.`)
  const text = value.trim()
  if (text.length > maxLength) throw new TypeError(`${label} çok uzun.`)
  return text
}

function buildCoachConfigPatch(body) {
  const patch = {}
  if (Object.prototype.hasOwnProperty.call(body, 'endpoint')) {
    const endpoint = readCoachText(body.endpoint, {
      label: 'Endpoint',
      maxLength: COACH_ENDPOINT_MAX_LENGTH,
    }) || ''
    patch.endpoint = endpoint ? normalizeChatEndpoint(endpoint) : ''
  }
  if (Object.prototype.hasOwnProperty.call(body, 'model')) {
    patch.model = readCoachText(body.model, {
      label: 'Model',
      maxLength: COACH_MODEL_MAX_LENGTH,
    }) || ''
  }
  if (Object.prototype.hasOwnProperty.call(body, 'apiKey')) {
    patch.apiKey = readCoachText(body.apiKey, {
      label: 'API anahtarı',
      maxLength: COACH_API_KEY_MAX_LENGTH,
    }) || ''
  }
  return patch
}

function resolveCoachRequestConfig(body, stored) {
  const requestBody = body && typeof body === 'object' ? body : {}
  const endpointOverride = readCoachText(requestBody.endpoint, {
    label: 'Endpoint',
    maxLength: COACH_ENDPOINT_MAX_LENGTH,
  })
  const endpoint = normalizeChatEndpoint(endpointOverride || stored?.endpoint || '')

  const apiKeyOverride = readCoachText(requestBody.apiKey, {
    label: 'API anahtarı',
    maxLength: COACH_API_KEY_MAX_LENGTH,
  })
  // Farklı endpoint'e geçildiğinde kayıtlı anahtarı yeni sağlayıcıya gönderme.
  const apiKey = apiKeyOverride || (endpoint === (stored?.endpoint || '') ? stored?.apiKey || '' : '')

  const modelOverride = readCoachText(requestBody.model, {
    label: 'Model',
    maxLength: COACH_MODEL_MAX_LENGTH,
  })
  const model = modelOverride !== undefined ? modelOverride : (stored?.model || '')

  return { endpoint, apiKey, model }
}

function parseCoachMessages(value) {
  if (!Array.isArray(value) || value.length === 0) {
    throw new TypeError('Mesaj listesi gerekli.')
  }
  if (value.length > 12) {
    throw new TypeError('Çok fazla mesaj gönderildi.')
  }
  return value.map(message => {
    const role = String(message?.role || '').trim()
    const content = typeof message?.content === 'string' ? message.content : ''
    if (!['system', 'user', 'assistant'].includes(role)) {
      throw new TypeError('Mesaj rolü geçersiz.')
    }
    if (!content.trim()) {
      throw new TypeError('Mesaj içeriği boş olamaz.')
    }
    if (content.length > 20000) {
      throw new TypeError('Mesaj içeriği çok uzun.')
    }
    return { role, content }
  })
}

function readCoachChatContent(value) {
  if (typeof value !== 'string') throw new TypeError('Mesaj içeriği gerekli.')
  const text = value.trim()
  if (!text) throw new TypeError('Mesaj içeriği boş olamaz.')
  if (text.length > COACH_CHAT_CONTENT_MAX_LENGTH) {
    throw new TypeError('Mesaj içeriği çok uzun.')
  }
  return text
}

function readCoachChatContext(value) {
  if (value === undefined || value === null) return ''
  if (typeof value !== 'string') throw new TypeError('Bağlam metin olmalı.')
  const text = value.trim()
  if (text.length > COACH_CHAT_CONTEXT_MAX_LENGTH) {
    throw new TypeError('Bağlam çok uzun.')
  }
  return text
}

function sendCoachFailure(response, error, logger) {
  if (error instanceof TypeError) {
    return response.status(400).json({ error: error.message })
  }
  logger.error?.('AI koç isteği başarısız:', error?.message || 'bilinmeyen hata')
  const status = Number(error?.status)
  return response.status(status === 429 ? 429 : 502).json({
    error: error?.message || 'AI koç isteği tamamlanamadı. Yeniden deneyin.',
  })
}

export function createDashboardApp({
  credentialStore,
  authToken = '',
  staticDir = '',
  allowedOrigins = [],
  allowedHostPort = null,
  intervalsApiBaseUrl = 'https://intervals.icu/api/v1',
  rateLimitWindowMs = 60000,
  rateLimitMax = 240,
  verifyCredentials = verifyIntervalsCredentials,
  onStravaCallback,
  fetchNews = getRunningNews,
  fetchWeather = getWeatherForecast,
  fetchRunRepeat = getRunRepeatShoeInfo,
  coachConfigStore = null,
  coachChatStore = null,
  coachLlm = createCoachLlmService(),
  logger = console,
} = {}) {
  if (!credentialStore || typeof credentialStore.get !== 'function') {
    throw new TypeError('Kimlik deposu gerekir.')
  }

  const audit = createAuditLogger(logger)

  const app = express()
  app.disable('x-powered-by')

  // Security headers via Helmet
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"], // Vite HMR requires unsafe-inline in dev
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'https:'],
        fontSrc: ["'self'", 'data:'],
        connectSrc: ["'self'", 'https://intervals.icu', 'https://api.open-meteo.com', 'https://news.google.com', 'https://www.strava.com'],
        frameAncestors: ["'none'"],
        formAction: ["'self'"],
        baseUri: ["'self'"],
        objectSrc: ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false, // Required for some APIs
    crossOriginOpenerPolicy: { policy: 'same-origin' },
    crossOriginResourcePolicy: { policy: 'same-origin' },
    dnsPrefetchControl: { allow: false },
    frameguard: { action: 'deny' },
    hidePoweredBy: true,
    hsts: { maxAge: 31536000, includeSubDomains: true, preload: true }, // 1 year
    ieNoOpen: true,
    noSniff: true,
    originAgentCluster: true,
    permittedCrossDomainPolicies: { permittedPolicies: 'none' },
    referrerPolicy: { policy: 'no-referrer' },
    xssFilter: true,
  }))

  // Cache-Control: no-store for API responses (helmet doesn't set this by default)
  app.use('/api', (request, response, next) => {
    response.set('Cache-Control', 'no-store')
    next()
  })

  // Serve static files FIRST (before any API middleware)
  // This ensures CSS, JS, images load without auth/CORS checks
  if (staticDir) {
    app.use(express.static(staticDir, { index: false }))
  }

  // Host header validation with audit logging
  app.use((request, response, next) => {
    if (!isAllowedHost(request.get('Host'), allowedHostPort)) {
      audit.hostRejected(getClientIp(request), request.get('Host'), request.path)
      return response.status(403).json({ error: 'Bu Host başlığına izin verilmiyor.' })
    }
    next()
  })

  // CORS origin validation with audit logging
  app.use((request, response, next) => {
    const origin = request.get('Origin')
    const effectiveOrigins = allowedOrigins.length > 0 ? allowedOrigins : DEFAULT_ORIGINS
    const desktopLocalOrigin = Boolean(authToken) && isLocalOrigin(origin)
    if (origin && !effectiveOrigins.includes(origin) && !desktopLocalOrigin) {
      audit.authFailure(getClientIp(request), 'origin_rejected', request.path)
      return response.status(403).json({ error: 'Bu kaynaktan API erişimine izin verilmiyor.' })
    }
    next()
  })

  app.use(cors({ origin: allowedOrigins.length > 0 ? allowedOrigins : DEFAULT_ORIGINS }))
  app.use(express.json({ limit: '32kb' }))

  // Auth token validation with audit logging
  if (authToken) {
    app.use('/api', (request, response, next) => {
      const isStravaCallback = request.method === 'GET'
        && request.originalUrl.split('?')[0] === '/api/auth/strava/callback'
      const headerToken = String(request.get('x-app-token') || '')
      const bearerToken = String(request.get('authorization') || '').replace(/^Bearer\s+/i, '')
      if (isStravaCallback || headerToken === authToken || bearerToken === authToken) return next()
      audit.authFailure(getClientIp(request), 'invalid_token', request.path)
      response.status(401).json({ error: 'Bu istek için uygulama oturumu doğrulanamadı.' })
    })
  }

  // CSRF protection with audit logging
  app.use((request, response, next) => {
    const result = requireCsrfHeader(request, response, () => {})
    if (result === undefined) return next() // Success - no error returned
    // If we reach here, requireCsrfHeader sent a response
    audit.csrfFailure(getClientIp(request), request.method, request.path)
  })

  // Rate limiting with audit logging
  const rateLimiter = createRateLimiter({ windowMs: rateLimitWindowMs, max: rateLimitMax })
  app.use((request, response, next) => {
    const originalJson = response.json.bind(response)
    response.json = (data) => {
      if (response.statusCode === 429) {
        audit.rateLimitExceeded(getClientIp(request), request.path, response.get('Retry-After'))
      }
      return originalJson(data)
    }
    rateLimiter(request, response, next)
  })

  app.get('/api/health', async (_request, response) => {
    const info = await credentialStore.info()
    response.json({
      ok: true,
      configured: info.configured,
      athleteId: info.athleteId || null,
      desktop: Boolean(authToken),
    })
  })

  app.get('/api/news', async (request, response) => {
    const refresh = request.query.refresh
    if (refresh !== undefined && refresh !== '1') {
      return response.status(400).json({ error: 'Haber yenileme parametresi geçersiz.' })
    }

    try {
      response.json(await fetchNews({ refresh: refresh === '1' }))
    } catch (error) {
      logger.error?.('Koşu haberleri alınamadı:', error.message)
      response.status(502).json({
        error: error.message || 'Haber kaynaklarına ulaşılamadı. Yeniden deneyin.',
      })
    }
  })

  app.get('/api/weather', async (request, response) => {
    const { latitude, longitude, refresh } = request.query
    if (refresh !== undefined && refresh !== '1') {
      return response.status(400).json({ error: 'Hava tahmini yenileme parametresi geçersiz.' })
    }

    try {
      response.json(await fetchWeather({ latitude, longitude, refresh: refresh === '1' }))
    } catch (error) {
      if (error.code === 'INVALID_COORDINATE') {
        return response.status(400).json({ error: error.message })
      }
      logger.error?.('Hava tahmini alınamadı:', error.message)
      response.status(502).json({
        error: error.message || 'Hava tahmini alınamadı. Yeniden deneyin.',
      })
    }
  })

  app.get('/api/shoes/runrepeat', async (request, response) => {
    const name = String(request.query.name || '').trim()
    if (!name || name.length > 120) {
      return response.status(400).json({ error: 'Ayakkabı adı gerekli.' })
    }

    try {
      const info = await fetchRunRepeat(name)
      response.json(info ? { found: true, ...info } : { found: false })
    } catch (error) {
      logger.error?.('RunRepeat incelemesi alınamadı:', error.message)
      response.status(502).json({
        error: 'RunRepeat incelemesi alınamadı. Yeniden deneyin.',
      })
    }
  })

  const coachUnavailable = response => response.status(503).json({
    error: 'AI koç yapılandırması bu sunucuda kullanılamıyor.',
  })

  app.get('/api/coach/config', async (_request, response) => {
    if (!coachConfigStore) return coachUnavailable(response)
    response.json(await coachConfigStore.info())
  })

  app.put('/api/coach/config', async (request, response) => {
    if (!coachConfigStore) return coachUnavailable(response)

    try {
      const body = request.body && typeof request.body === 'object' ? request.body : {}
      const patch = buildCoachConfigPatch(body)
      if (patch.endpoint !== undefined && patch.apiKey === undefined) {
        const stored = await coachConfigStore.get()
        // Endpoint değiştiyse eski sağlayıcı anahtarını yeni adrese taşıma.
        if (patch.endpoint !== (stored?.endpoint || '')) patch.apiKey = ''
      }
      response.json(await coachConfigStore.save(patch))
    } catch (error) {
      if (error instanceof TypeError) {
        return response.status(400).json({ error: error.message })
      }
      logger.error?.('AI koç yapılandırması kaydedilemedi:', error.message)
      response.status(500).json({ error: 'AI koç yapılandırması kaydedilemedi.' })
    }
  })

  app.post('/api/coach/models', async (request, response) => {
    if (!coachConfigStore) return coachUnavailable(response)

    try {
      const stored = await coachConfigStore.get()
      const config = resolveCoachRequestConfig(request.body, stored)
      const models = await coachLlm.listModels(config)
      response.json({ models })
    } catch (error) {
      sendCoachFailure(response, error, logger)
    }
  })

  app.post('/api/coach/test', async (request, response) => {
    if (!coachConfigStore) return coachUnavailable(response)

    try {
      const stored = await coachConfigStore.get()
      const config = resolveCoachRequestConfig(request.body, stored)
      response.json(await coachLlm.testConnection(config))
    } catch (error) {
      sendCoachFailure(response, error, logger)
    }
  })

  app.post('/api/coach/complete', async (request, response) => {
    if (!coachConfigStore) return coachUnavailable(response)

    try {
      const body = request.body && typeof request.body === 'object' ? request.body : {}
      const stored = await coachConfigStore.get()
      const config = resolveCoachRequestConfig(body, stored)
      if (!config.model) throw new TypeError('Model adı gerekli.')
      const messages = parseCoachMessages(body.messages)

      const result = await coachLlm.complete(config, {
        model: config.model,
        messages,
        temperature: body.temperature,
        maxTokens: body.maxTokens,
      })
      response.json(result)
    } catch (error) {
      sendCoachFailure(response, error, logger)
    }
  })

  const coachChatUnavailable = response => response.status(503).json({
    error: 'AI koç sohbeti bu sunucuda kullanılamıyor.',
  })

  app.get('/api/coach/chat', async (_request, response) => {
    if (!coachChatStore) return coachChatUnavailable(response)
    response.json(await coachChatStore.load())
  })

  app.post('/api/coach/chat', async (request, response) => {
    if (!coachChatStore || !coachConfigStore) return coachChatUnavailable(response)

    try {
      const body = request.body && typeof request.body === 'object' ? request.body : {}
      const content = readCoachChatContent(body.content)
      const context = readCoachChatContext(body.context)
      const stored = await coachConfigStore.get()
      if (!stored?.endpoint || !stored?.model) {
        throw new TypeError('Önce sağlayıcı ayarlarını kaydedin.')
      }

      const chat = await coachChatStore.load()
      const messages = buildChatMessages({
        storedMessages: chat.messages,
        content,
        context,
      })

      // maxTokens 4000: akıl yürüten modeller küçük bütçede iç düşüncede
      // kalıp boş content döndürüyor (bkz. coachLlm REASONING_EXHAUSTED).
      const result = await coachLlm.complete(
        { endpoint: stored.endpoint, apiKey: stored.apiKey || '', model: stored.model },
        { model: stored.model, messages, temperature: 0.4, maxTokens: 4000 },
      )

      response.json(await coachChatStore.appendExchange(content, result.content))
    } catch (error) {
      sendCoachFailure(response, error, logger)
    }
  })

  app.delete('/api/coach/chat', async (_request, response) => {
    if (!coachChatStore) return coachChatUnavailable(response)

    try {
      response.json(await coachChatStore.clear())
    } catch (error) {
      logger.error?.('AI koç sohbeti temizlenemedi:', error?.message || 'bilinmeyen hata')
      response.status(500).json({ error: 'Sohbet temizlenemedi. Yeniden deneyin.' })
    }
  })

  app.get('/api/settings', async (_request, response) => {
    response.json(await credentialStore.info())
  })

  app.post('/api/settings', async (request, response) => {
    // Account lockout / progressive delay for credential submission
    const clientIp = getClientIp(request)
    const lockout = checkSettingsLockout(clientIp)
    if (!lockout.allowed) {
      audit.settingsLockout(clientIp, SETTINGS_MAX_ATTEMPTS)
      response.set('Retry-After', String(lockout.retryAfter))
      return response.status(429).json({
        error: 'Çok fazla başarısız deneme. Lütfen 15 dakika sonra tekrar deneyin.',
      })
    }
    if (lockout.delay > 0) {
      await new Promise(resolve => setTimeout(resolve, lockout.delay))
    }

    const body = request.body && typeof request.body === 'object' ? request.body : {}
    const existing = await credentialStore.get()
    const apiKey = String(body.apiKey || '').trim() || existing?.apiKey || ''
    const athleteId = String(body.athleteId || '').trim() || existing?.athleteId || ''

    if (!isValidApiKey(apiKey)) {
      recordSettingsFailure(clientIp, audit)
      return response.status(400).json({
        error: 'Intervals.icu API anahtarı geçersiz. 8-256 karakterlik boşluksuz bir anahtar girin.',
      })
    }
    if (!ATHLETE_ID_PATTERN.test(athleteId)) {
      recordSettingsFailure(clientIp, audit)
      return response.status(400).json({ error: 'Sporcu ID geçersiz. Örnek biçim: i123456.' })
    }

    try {
      const verification = await verifyCredentials({ apiKey, athleteId, intervalsApiBaseUrl })
      const saved = await credentialStore.save({ apiKey, athleteId })
      recordSettingsSuccess(clientIp)
      response.json({
        ...saved,
        athleteName: verification?.athleteName || '',
      })
    } catch (error) {
      const upstreamStatus = Number(error.response?.status || error.status)
      if (upstreamStatus === 401 || upstreamStatus === 403) {
        recordSettingsFailure(clientIp, audit)
        return response.status(400).json({
          error: 'API anahtarı geçersiz veya bu sporcuya erişim izni yok.',
        })
      }
      if (upstreamStatus === 404) {
        return response.status(400).json({
          error: 'Bu sporcu ID bulunamadı. Intervals.icu profil adresinizdeki ID bilgisini kontrol edin.',
        })
      }
      logger.error?.('Intervals.icu bağlantı doğrulaması başarısız:', upstreamStatus || error.message)
      response.status(502).json({
        error: 'Intervals.icu bağlantısı doğrulanamadı. İnternet bağlantınızı ve bilgileri kontrol edin.',
      })
    }
  })

  app.delete('/api/settings', async (_request, response) => {
    await credentialStore.clear()
    response.json(await credentialStore.info())
  })

  // Key rotation endpoint - requires auth token (desktop only)
  app.post('/api/settings/rotate-key', async (request, response) => {
    if (!authToken) {
      return response.status(403).json({ error: 'Bu işlem sadece masaüstü uygulamasında kullanılabilir.' })
    }
    const headerToken = String(request.get('x-app-token') || '')
    const bearerToken = String(request.get('authorization') || '').replace(/^Bearer\s+/i, '')
    if (headerToken !== authToken && bearerToken !== authToken) {
      audit.authFailure(getClientIp(request), 'invalid_token', request.path)
      return response.status(401).json({ error: 'Bu istek için uygulama oturumu doğrulanamadı.' })
    }

    try {
      // Rotate the encryption key
      const encryption = credentialStore._encryption // Access the encryption instance
      if (!encryption || typeof encryption.rotateKey !== 'function') {
        return response.status(500).json({ error: 'Anahtar rotasyonu desteklenmiyor.' })
      }
      await encryption.rotateKey()

      // Re-encrypt stored credentials with the new key
      const result = await credentialStore.reEncrypt()

      audit.log(AUDIT_EVENTS.AUTH_FAILURE, { ip: getClientIp(request), reason: 'key_rotated', endpoint: request.path })
      response.json({
        success: true,
        reencrypted: result.reencrypted,
        athleteId: result.athleteId,
        message: 'Şifreleme anahtarı başarıyla değiştirildi ve kimlik bilgileri yeniden şifrelendi.',
      })
    } catch (error) {
      logger.error?.('Anahtar rotasyonu başarısız:', error.message)
      response.status(500).json({ error: 'Anahtar rotasyonu sırasında hata oluştu.' })
    }
  })

  app.get('/api/dashboard', async (_request, response) => {
    const credentials = await credentialStore.get()
    if (!credentials) {
      return response.status(503).json({
        error: 'Intervals.icu bağlantısı yapılandırılmamış. API bilgilerinizi girin.',
        code: 'NOT_CONFIGURED',
      })
    }

    const params = getHistoryParams()
    const api = createIntervalsClient(credentials.apiKey, intervalsApiBaseUrl)

    try {
      const [athlete, activities, wellness] = await Promise.all([
        api.get(`/athlete/${encodeURIComponent(credentials.athleteId)}`),
        api.get(`/athlete/${encodeURIComponent(credentials.athleteId)}/activities`, { params }),
        api.get(`/athlete/${encodeURIComponent(credentials.athleteId)}/wellness`, { params }),
      ])
      response.json(createDashboardPayload({
        athlete: athlete.data,
        activities: activities.data,
        wellness: wellness.data,
        fetchedAt: new Date().toISOString(),
      }))
    } catch (error) {
      const status = Number(error.response?.status || 502)
      return sendUpstreamFailure(response, {
        status,
        error,
        label: 'Intervals.icu dashboard isteği başarısız',
        message: status === 401 || status === 403
          ? 'Intervals.icu API anahtarı geçersiz veya bu verilere erişim izni yok.'
          : 'Intervals.icu verileri alınamadı. Biraz sonra tekrar deneyin.',
      })
    }
  })

  // Generate share token for coach/team read-only dashboard access
  app.post('/api/share', async (request, response) => {
    const credentials = await credentialStore.get()
    if (!credentials) {
      return response.status(503).json({
        error: 'Intervals.icu bağlantısı yapılandırılmamış.',
        code: 'NOT_CONFIGURED',
      })
    }

    const { expiresInDays = 30, label: rawLabel = 'Paylaşım Linki', routes } = request.body || {}
    const label = String(rawLabel).slice(0, 80)

    // Girdi doğrulama (Y4): linkin ömrü ve kapsamı istemci keyfine bırakılmaz.
    if (!Number.isInteger(expiresInDays) || expiresInDays < 1 || expiresInDays > MAX_EXPIRY_DAYS) {
      return response.status(400).json({
        error: `Paylaşım süresi 1-${MAX_EXPIRY_DAYS} gün arasında olmalıdır.`,
        code: 'INVALID_EXPIRY',
      })
    }
    if (routes !== undefined && routes !== null
      && (!Array.isArray(routes) || routes.some(route => typeof route !== 'string'))) {
      return response.status(400).json({ error: 'routes bir dizi olmalıdır.', code: 'INVALID_ROUTES' })
    }

    const allowedRoutes = routes || [
      '/api/dashboard',
      '/api/activities',
      '/api/wellness',
      '/api/fitness',
      '/api/races',
      '/api/shared/*',
      '/api/activities/*/analysis',
    ]

    try {
      const { token, url, expiresAt } = generateShareToken({
        athleteId: credentials.athleteId,
        allowedRoutes,
        expiresInDays,
        label,
      })
      response.json({
        token,
        url,
        expiresAt,
        expiresInDays,
        label,
        athleteId: credentials.athleteId,
      })
    } catch (error) {
      response.status(500).json({ error: 'Paylaşım linki oluşturulamadı.' })
    }
  })

  // Read-only shared dashboard access via signed token
  app.get('/api/shared/:token', async (request, response) => {
    const { token } = request.params
    const requestedPath = request.originalUrl

    const verification = verifyShareToken(token)
    if (!verification.valid) {
      // Ayrıntı yalnız denetim kaydına yazılır; istemciye "imza yanlış / süre doldu"
      // gibi ayrımlar dönmek, imzayı doğrulayan bir oracle'a dönüşüyordu (K1).
      audit.authFailure(getClientIp(request), `share_token_${verification.error || 'invalid'}`, request.path)
      return response.status(401).json({ error: 'Geçersiz veya süresi dolmuş paylaşım bağlantısı.' })
    }

    const { payload } = verification

    if (!checkRouteAllowed(payload, requestedPath)) {
      audit.authFailure(getClientIp(request), 'share_token_route_denied', request.path)
      return response.status(403).json({ error: 'Bu bağlantıyla bu kaynağa erişim izniniz yok.' })
    }

    // Share token grants access to dashboard data using the token owner's credentials
    const credentials = await credentialStore.get()
    if (!credentials || credentials.athleteId !== payload.athleteId) {
      return response.status(403).json({ error: 'Paylaşım bağlantısı için geçerli kimlik bulunamadı.' })
    }

    // Serve dashboard data without requiring API key from client
    const params = getHistoryParams()
    const api = createIntervalsClient(credentials.apiKey, intervalsApiBaseUrl)

    try {
      const [athlete, activities, wellness] = await Promise.all([
        api.get(`/athlete/${encodeURIComponent(credentials.athleteId)}`),
        api.get(`/athlete/${encodeURIComponent(credentials.athleteId)}/activities`, { params }),
        api.get(`/athlete/${encodeURIComponent(credentials.athleteId)}/wellness`, { params }),
      ])
      response.json({
        ...createDashboardPayload({
          athlete: athlete.data,
          activities: activities.data,
          wellness: wellness.data,
          fetchedAt: new Date().toISOString(),
        }),
        shared: true,
        sharedBy: payload.athleteId,
      })
    } catch (error) {
      const status = Number(error.response?.status || 502)
      return sendUpstreamFailure(response, {
        status,
        error,
        label: 'Paylaşılan dashboard isteği başarısız',
        message: status === 401 || status === 403
          ? 'Intervals.icu API anahtarı geçersiz veya bu verilere erişim izni yok.'
          : 'Veriler alınamadı. Biraz sonra tekrar deneyin.',
      })
    }
  })

  // Strava redirects here from the system browser; state validation happens in the OAuth provider.
  app.get('/api/auth/strava/callback', async (request, response) => {
    const { code, state, error } = request.query

    if (error) {
      return response.status(400).type('text').send('Strava authorization was not approved. Return to the app and try again.')
    }

    if (!code || !state) {
      return response.status(400).type('text').send('Strava authorization response is incomplete. Return to the app and try again.')
    }

    if (typeof onStravaCallback !== 'function') {
      return response.status(503).type('text').send('Strava OAuth is unavailable in this app instance.')
    }

    try {
      await onStravaCallback({
        code: String(code),
        state: String(state),
      })
      return response.status(200).type('text').send('Strava connected. Return to Antrenman Paneli and refresh Ayakkabılar.')
    } catch (error) {
      logger.error?.('Strava OAuth callback failed:', error.message)
      return response.status(400).type('text').send('Strava connection could not be completed. Return to the app and restart the connection.')
    }
  })

  app.get('/api/activities/:activityId/intervals', async (request, response) => {
    const credentials = await credentialStore.get()
    if (!credentials) {
      return response.status(503).json({
        error: 'Intervals.icu bağlantısı yapılandırılmamış. API bilgilerinizi girin.',
        code: 'NOT_CONFIGURED',
      })
    }

    const { activityId } = request.params
    if (!/^i\d+$/.test(activityId)) {
      audit.invalidActivityId(getClientIp(request), activityId, request.path)
      return response.status(400).json({ error: 'Etkinlik kimliği geçersiz.' })
    }

    const api = createIntervalsClient(credentials.apiKey, intervalsApiBaseUrl)

    try {
      const activity = await api.get(`/activity/${activityId}`)
      if (String(activity.data?.icu_athlete_id) !== String(credentials.athleteId)) {
        return response.status(404).json({ error: 'Etkinlik bulunamadı.' })
      }

      const intervals = await api.get(`/activity/${activityId}/intervals`)
      const recordedWorkCount = Array.isArray(intervals.data?.icu_intervals)
        ? intervals.data.icu_intervals.filter(interval => String(interval?.type || '').toUpperCase() === 'WORK').length
        : 0
      const streams = recordedWorkCount >= 2
        ? []
        : (await api.get(`/activity/${activityId}/streams`, {
          params: { types: 'time,velocity_smooth,distance,heartrate' },
        })).data
      response.json(createActivityIntervalsPayload({
        activityId,
        intervalData: intervals.data,
        streams,
      }))
    } catch (error) {
      const status = Number(error.response?.status || 502)
      return sendUpstreamFailure(response, {
        status,
        error,
        label: 'Intervals.icu etkinlik tur isteği başarısız',
        message: status === 401 || status === 403
          ? 'Intervals.icu API anahtarı geçersiz veya bu verilere erişim izni yok.'
          : 'Etkinliğin tur verileri alınamadı. Biraz sonra tekrar deneyin.',
      })
    }
  })

  app.get('/api/activities/:activityId/analysis', async (request, response) => {
    const credentials = await credentialStore.get()
    if (!credentials) {
      return response.status(503).json({
        error: 'Intervals.icu bağlantısı yapılandırılmamış. API bilgilerinizi girin.',
        code: 'NOT_CONFIGURED',
      })
    }

    const { activityId } = request.params
    if (!/^i\d+$/.test(activityId)) {
      audit.invalidActivityId(getClientIp(request), activityId, request.path)
      return response.status(400).json({ error: 'Etkinlik kimliği geçersiz.' })
    }

    const api = createIntervalsClient(credentials.apiKey, intervalsApiBaseUrl)

    try {
      const activity = await api.get(`/activity/${activityId}`)
      if (String(activity.data?.icu_athlete_id) !== String(credentials.athleteId)) {
        return response.status(404).json({ error: 'Etkinlik bulunamadı.' })
      }

      const streams = await api.get(`/activity/${activityId}/streams`, {
        params: { types: 'time,distance,heartrate,velocity_smooth,altitude' },
      })

      response.json(createActivityAnalysisPayload({
        activityId,
        activity: activity.data,
        streams: streams.data,
      }))
    } catch (error) {
      const status = Number(error.response?.status || 502)
      return sendUpstreamFailure(response, {
        status,
        error,
        label: 'Intervals.icu etkinlik analizi isteği başarısız',
        message: status === 401 || status === 403
          ? 'Intervals.icu API anahtarı geçersiz veya bu verilere erişim izni yok.'
          : 'Etkinliğin analiz verileri alınamadı. Biraz sonra tekrar deneyin.',
      })
    }
  })

  app.use('/api', (_request, response) => {
    response.status(404).json({ error: 'API uç noktası bulunamadı.' })
  })

  app.get(['/yonetim.html', '/yonetim'], (_request, response) => {
    response.status(404).json({ error: 'Yönetim paneli ayrı bir dosyadır; dashboard içinde bulunmaz.' })
  })

  // SPA fallback: serve index.html for non-API routes (after static files, before error handler)
  if (staticDir) {
    app.use((request, response, next) => {
      if (request.method !== 'GET' || !request.accepts('html')) return next()
      response.sendFile(path.join(staticDir, 'index.html'))
    })
  }

  app.use((error, _request, response, _next) => {
    if (error?.type === 'entity.parse.failed') {
      return response.status(400).json({ error: 'Geçersiz JSON gövdesi.' })
    }
    if (error?.type === 'entity.too.large') {
      return response.status(413).json({ error: 'İstek gövdesi çok büyük.' })
    }
    logger.error?.('Dashboard API error:', error)
    response.status(500).json({ error: 'Sunucuda beklenmeyen bir hata oluştu.' })
  })

  return app
}

function getHistoryParams(today = new Date()) {
  return {
    oldest: '2000-01-01',
    newest: today.toISOString().slice(0, 10),
  }
}

export function createDashboardPayload({ athlete, activities, wellness, fetchedAt }) {
  if (!athlete || typeof athlete !== 'object' || Array.isArray(athlete)) {
    throw new TypeError('Intervals.icu athlete response must be an object.')
  }
  if (!Array.isArray(activities)) {
    throw new TypeError('Intervals.icu activities response must be an array.')
  }
  if (!Array.isArray(wellness)) {
    throw new TypeError('Intervals.icu wellness response must be an array.')
  }

  const activityRows = activities
  const wellnessRows = wellness
  const hasFitnessValue = row => [
    row?.ctl,
    row?.CTL,
    row?.atl,
    row?.ATL,
    row?.tsb,
    row?.TSB,
    row?.vo2max,
    row?.vo2_max,
    row?.vo2max_estimate,
  ].some(value => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value)))

  return {
    athlete: { name: athlete.name || '' },
    activities: activityRows,
    wellness: wellnessRows,
    fitness: wellnessRows.filter(hasFitnessValue),
    fetchedAt,
  }
}

function toFiniteNumber(value) {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export function createActivityIntervalsPayload({ activityId, intervalData, streams = [] }) {
  if (!intervalData || typeof intervalData !== 'object' || Array.isArray(intervalData)) {
    throw new TypeError('Intervals.icu interval response must be an object.')
  }
  if (!Array.isArray(intervalData.icu_intervals)) {
    throw new TypeError('Intervals.icu interval response must include an interval array.')
  }

  const recordedIntervals = intervalData.icu_intervals.map(interval => ({
    type: typeof interval?.type === 'string' ? interval.type : 'UNKNOWN',
    distance: toFiniteNumber(interval?.distance),
    movingTime: toFiniteNumber(interval?.moving_time),
    elapsedTime: toFiniteNumber(interval?.elapsed_time),
    averageHeartRate: toFiniteNumber(interval?.average_heartrate),
  }))
  const recordedWorkCount = recordedIntervals.filter(interval => interval.type.toUpperCase() === 'WORK').length
  const paceIntervals = recordedWorkCount >= 2 ? [] : derivePaceWorkSplits(streams)
  const useRecordedIntervals = recordedWorkCount >= 2

  return {
    activityId,
    source: useRecordedIntervals ? 'recorded' : paceIntervals.length ? 'pace-estimate' : 'none',
    intervals: useRecordedIntervals ? recordedIntervals : paceIntervals,
  }
}

function derivePaceWorkSplits(streams) {
  if (!Array.isArray(streams)) return []
  const velocityStream = streams.find(s => s.type === 'velocity_smooth')
  const timeStream = streams.find(s => s.type === 'time')
  const distanceStream = streams.find(s => s.type === 'distance')
  if (!velocityStream || !timeStream || !distanceStream) return []

  const velocity = velocityStream.data
  const time = timeStream.data
  const distance = distanceStream.data
  if (!velocity.length || !time.length || !distance.length) return []

  const splits = []
  let lastChange = 0
  let currentPace = velocity[0]
  const threshold = 0.3

  for (let i = 1; i < velocity.length; i++) {
    if (Math.abs(velocity[i] - currentPace) > threshold * currentPace) {
      const duration = time[i] - time[lastChange]
      const dist = distance[i] - distance[lastChange]
      if (duration > 5 && dist > 50) {
        splits.push({
          type: velocity[i] > currentPace ? 'fast' : 'slow',
          distance: Math.round(dist),
          duration: Math.round(duration),
          pace: dist > 0 ? Math.round(duration / (dist / 1000)) : null,
        })
      }
      lastChange = i
      currentPace = velocity[i]
    }
  }

  const finalDuration = time[time.length - 1] - time[lastChange]
  const finalDist = distance[distance.length - 1] - distance[lastChange]
  if (finalDuration > 5 && finalDist > 50) {
    splits.push({
      type: velocity[velocity.length - 1] > currentPace ? 'fast' : 'slow',
      distance: Math.round(finalDist),
      duration: Math.round(finalDuration),
      pace: finalDist > 0 ? Math.round(finalDuration / (finalDist / 1000)) : null,
    })
  }

  return splits
}

export function createActivityAnalysisPayload({ activityId, activity, streams } = {}) {
  if (!/^i\d+$/.test(String(activityId || ''))) {
    throw new TypeError('Etkinlik kimliği geçersiz.')
  }
  if (!activity || typeof activity !== 'object' || Array.isArray(activity)) {
    throw new TypeError('Intervals.icu activity response must be an object.')
  }
  if (!Array.isArray(streams)) {
    throw new TypeError('Intervals.icu streams response must be an array.')
  }

  return {
    ...buildActivityAnalysis({ activityId, activity, streams }),
    activity: {
      id: sanitizeText(activity.id || activityId, 64),
      name: sanitizeText(activity.name, 200),
      type: sanitizeText(activity.type, 80),
      startDate: sanitizeText(activity.start_date_local || activity.start_date || activity.date, 80),
      distance: toFiniteNumber(activity.distance),
      movingTime: toFiniteNumber(activity.moving_time ?? activity.elapsed_time),
    },
  }
}

function sanitizeText(value, maxLength) {
  if (value === null || value === undefined) return ''
  return String(value)
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .trim()
    .slice(0, maxLength)
}