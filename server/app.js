import express from 'express'
import cors from 'cors'
import axios from 'axios'
import path from 'node:path'
import jwt from 'jwt-simple'
import { isAllowedHost, isLocalOrigin, createRateLimiter, requireCsrfHeader, isValidApiKey } from './apiSecurity.js'
import { buildActivityAnalysis } from '../src/utils/activityAnalysis.js'
import { generateShareToken, verifyShareToken, checkRouteAllowed } from '../src/utils/shareLinks.js'
import { getRunningNews } from './newsFeed.js'
import { getWeatherForecast } from './weatherService.js'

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
  fetchNews = getRunningNews,
  fetchWeather = getWeatherForecast,
  logger = console,
} = {}) {
  if (!credentialStore || typeof credentialStore.get !== 'function') {
    throw new TypeError('Kimlik deposu gerekir.')
  }

  const app = express()
  app.disable('x-powered-by')

  // Security headers for all responses
  app.use((request, response, next) => {
    response.set('X-Content-Type-Options', 'nosniff')
    response.set('Referrer-Policy', 'no-referrer')
    response.set('X-Frame-Options', 'DENY')
    response.set('Cache-Control', 'no-store')
    next()
  })

  // Serve static files FIRST (before any API middleware)
  // This ensures CSS, JS, images load without auth/CORS checks
  if (staticDir) {
    app.use(express.static(staticDir, { index: false }))
  }

  app.use((request, response, next) => {
    if (!isAllowedHost(request.get('Host'), allowedHostPort)) {
      return response.status(403).json({ error: 'Bu Host başlığına izin verilmiyor.' })
    }
    next()
  })

  app.use((request, response, next) => {
    const origin = request.get('Origin')
    const effectiveOrigins = allowedOrigins.length > 0 ? allowedOrigins : DEFAULT_ORIGINS
    const desktopLocalOrigin = Boolean(authToken) && isLocalOrigin(origin)
    if (origin && !effectiveOrigins.includes(origin) && !desktopLocalOrigin) {
      return response.status(403).json({ error: 'Bu kaynaktan API erişimine izin verilmiyor.' })
    }
    next()
  })

  app.use(cors({ origin: allowedOrigins.length > 0 ? allowedOrigins : DEFAULT_ORIGINS }))
  app.use(express.json({ limit: '32kb' }))

  if (authToken) {
    app.use('/api', (request, response, next) => {
      const headerToken = String(request.get('x-app-token') || '')
      const bearerToken = String(request.get('authorization') || '').replace(/^Bearer\s+/i, '')
      if (headerToken === authToken || bearerToken === authToken) return next()
      response.status(401).json({ error: 'Bu istek için uygulama oturumu doğrulanamadı.' })
    })
  }

  app.use(requireCsrfHeader)
  app.use(createRateLimiter({ windowMs: rateLimitWindowMs, max: rateLimitMax }))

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

  app.get('/api/settings', async (_request, response) => {
    response.json(await credentialStore.info())
  })

  app.post('/api/settings', async (request, response) => {
    const body = request.body && typeof request.body === 'object' ? request.body : {}
    const existing = await credentialStore.get()
    const apiKey = String(body.apiKey || '').trim() || existing?.apiKey || ''
    const athleteId = String(body.athleteId || '').trim() || existing?.athleteId || ''

    if (!isValidApiKey(apiKey)) {
      return response.status(400).json({
        error: 'Intervals.icu API anahtarı geçersiz. 8-256 karakterlik boşluksuz bir anahtar girin.',
      })
    }
    if (!ATHLETE_ID_PATTERN.test(athleteId)) {
      return response.status(400).json({ error: 'Sporcu ID geçersiz. Örnek biçim: i598900.' })
    }

    try {
      const verification = await verifyCredentials({ apiKey, athleteId, intervalsApiBaseUrl })
      const saved = await credentialStore.save({ apiKey, athleteId })
      response.json({
        ...saved,
        athleteName: verification?.athleteName || '',
      })
    } catch (error) {
      const upstreamStatus = Number(error.response?.status || error.status)
      if (upstreamStatus === 401 || upstreamStatus === 403) {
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

    const { expiresInDays = 30, label = 'Paylaşım Linki', routes } = request.body || {}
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
      return response.status(401).json({ error: verification.error || 'Geçersiz paylaşım bağlantısı.' })
    }

    const { payload } = verification

    if (!checkRouteAllowed(payload, requestedPath)) {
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

  // Strava OAuth callback
  app.get('/api/auth/strava/callback', async (request, response) => {
    const { code, state, error } = request.query

    if (error) {
      return response.redirect(`/shared-auth/error?error=${encodeURIComponent(error)}`)
    }

    if (!code) {
      return response.status(400).json({ error: 'Strava authorization code missing' })
    }

    const clientId = process.env.STRAVA_CLIENT_ID
    const clientSecret = process.env.STRAVA_CLIENT_SECRET
    const redirectUri = process.env.STRAVA_REDIRECT_URI || `${request.protocol}://${request.get('host')}/api/shared/strava/callback`

    if (!clientId || !clientSecret) {
      return response.status(500).json({ error: 'Strava OAuth yapılandırılmamış. STRAVA_CLIENT_ID ve STRAVA_CLIENT_SECRET gerekli.' })
    }

    try {
      const tokenResponse = await fetch('https://www.strava.com/oauth/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: clientId,
          client_secret: clientSecret,
          code,
          grant_type: 'authorization_code',
        }),
      })

      if (!tokenResponse.ok) {
        const errorData = await tokenResponse.json().catch(() => ({}))
        return response.status(400).json({ error: errorData.message || 'Strava token exchange failed' })
      }

      const tokenData = await tokenResponse.json()

      // Store Strava credentials
      await credentialStore.set('strava', {
        provider: 'strava',
        source: 'oauth',
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        expiresAt: Date.now() + (tokenData.expires_in || 21600) * 1000,
        athleteId: String(tokenData.athlete?.id),
        athleteName: tokenData.athlete?.firstname || '',
        connectedAt: new Date().toISOString(),
      })

      // Redirect back to frontend with success
      return response.redirect(`${request.protocol}://${request.get('host')}/shared-auth/success?provider=strava&athleteId=${encodeURIComponent(String(tokenData.athlete?.id))}`)
    } catch (error) {
      console.error('Strava callback error:', error)
      return response.status(500).json({ error: 'Strava authentication failed' })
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