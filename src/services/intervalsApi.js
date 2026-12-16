import { createActivityAnalysisPayload, createActivityIntervalsPayload } from '../../server/dashboardData.js'
import { mergeActivities } from '../activities/merge.js'
import { normalizeActivity } from '../activities/normalize.js'

const dashboardUrl = import.meta.env?.VITE_DASHBOARD_API_URL || ''
const intervalsApiUrl = 'https://intervals.icu/api/v1'
const athleteIdPattern = /^[A-Za-z0-9_-]{1,64}$/
let browserCredentials = null

function isShareableMode() {
  return globalThis.window?.__SHAREABLE_DASHBOARD__ === true
}

function isDesktopMode() {
  return typeof window !== 'undefined' && window.desktopApp?.isDesktop
}

function getDesktopAuth() {
  if (typeof window !== 'undefined' && window.desktopApp?.auth) {
    return window.desktopApp.auth
  }
  return null
}

function createRequestError(message, status) {
  const error = new Error(message)
  error.status = status
  return error
}

const FETCH_TIMEOUT_MS = 30000
const DASHBOARD_REQUEST_TIMEOUT_MS = 60000
let desktopTokenPromise = null

function getDesktopAuthToken() {
  if (!isDesktopMode()) return Promise.resolve('')
  const getToken = window.desktopApp?.getAuthToken
  if (typeof getToken !== 'function') return Promise.resolve('')

  desktopTokenPromise ||= Promise.resolve()
    .then(() => getToken())
    .then(token => String(token || ''))
    .catch(() => '')

  return desktopTokenPromise
}

async function fetchWithTimeout(url, options = {}, timeoutMs = FETCH_TIMEOUT_MS) {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)
  const callerSignal = options.signal

  try {
    return await fetch(url, {
      ...options,
      signal: callerSignal
        ? AbortSignal.any([callerSignal, controller.signal])
        : controller.signal,
    })
  } catch (error) {
    if (error?.name === 'AbortError' && !callerSignal?.aborted) {
      throw new Error(`İstek zaman aşımına uğradı (${Math.round(timeoutMs / 1000)} sn). İnternet bağlantınızı kontrol edin.`)
    }
    throw error
  } finally {
    clearTimeout(timeoutId)
  }
}

async function requestIntervals(path, { apiKey = browserCredentials?.apiKey, params, signal } = {}) {
  if (!apiKey) throw createRequestError('Intervals.icu API anahtarınızı girin.', 401)

  const url = new URL(`${intervalsApiUrl}${path}`)
  for (const [key, value] of Object.entries(params || {})) {
    url.searchParams.set(key, value)
  }

  const authorization = btoa(String.fromCharCode(...new TextEncoder().encode(`API_KEY:${apiKey}`)))
  let response
  try {
    response = await fetchWithTimeout(url, {
      headers: { Authorization: `Basic ${authorization}` },
      signal,
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new Error('Intervals.icu bağlantısı kurulamadı. İnternet bağlantısını ve tarayıcı izinlerini kontrol edin.')
  }

  if (!response.ok) {
    const message = response.status === 401 || response.status === 403
      ? 'API anahtarı geçersiz veya bu sporcuya erişim izni yok.'
      : response.status === 404
        ? 'Sporcu veya etkinlik bulunamadı.'
        : 'Intervals.icu isteği başarısız oldu. Biraz sonra tekrar deneyin.'
    throw createRequestError(message, response.status)
  }

  return response.json()
}

async function requestDashboardData(signal) {
  if (!browserCredentials) throw createRequestError('Intervals.icu bağlantısı kurulmamış.', 401)
  const params = { oldest: '2000-01-01', newest: new Date().toISOString().slice(0, 10) }
  const athleteId = encodeURIComponent(browserCredentials.athleteId)
  const [athlete, activities, wellness] = await Promise.all([
    requestIntervals(`/athlete/${athleteId}`, { signal }),
    requestIntervals(`/athlete/${athleteId}/activities`, { params: { oldest: '2000-01-01', newest: new Date().toISOString().slice(0, 10) }, signal }),
    requestIntervals(`/athlete/${athleteId}/wellness`, { params: { oldest: '2000-01-01', newest: new Date().toISOString().slice(0, 10) }, signal }),
  ])
  if (!Array.isArray(activities) || !Array.isArray(wellness)) {
    throw new Error('Intervals.icu geçersiz bir etkinlik veya wellness yanıtı döndürdü.')
  }

  const hasFitnessValue = row => [
    row?.ctl, row?.CTL, row?.atl, row?.ATL, row?.tsb, row?.TSB,
    row?.vo2max, row?.vo2_max, row?.vo2max_estimate,
  ].some(value => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value)))

  return {
    athlete: { name: athlete?.name || '' },
    activities,
    wellness,
    fitness: wellness.filter(hasFitnessValue),
    fetchedAt: new Date().toISOString(),
  }
}

async function saveBrowserSettings({ apiKey, athleteId } = {}) {
  const key = String(apiKey || '').trim() || browserCredentials?.apiKey || ''
  const athlete = String(athleteId || '').trim() || browserCredentials?.athleteId || ''
  if (!key) throw createRequestError('Intervals.icu API anahtarı gerekli.', 400)
  if (!athleteIdPattern.test(athlete)) {
    throw createRequestError('Sporcu ID geçersiz. Örnek biçim: i123456.', 400)
  }

  const verifiedAthlete = await requestIntervals(`/athlete/${encodeURIComponent(athlete)}`, { apiKey: key })
  browserCredentials = { apiKey: key, athleteId: athlete }
  return {
    configured: true,
    athleteId: athlete,
    source: 'memory',
    encrypted: false,
    athleteName: verifiedAthlete?.name || '',
  }
}

async function requestActivityIntervals(activityId, signal) {
  if (!browserCredentials) throw createRequestError('Intervals.icu bağlantısı kurulmamış.', 401)
  if (!/^i\d+$/.test(activityId)) throw createRequestError('Etkinlik kimliği geçersiz.', 400)

  const activity = await requestIntervals(`/activity/${encodeURIComponent(activityId)}`, { signal })
  if (String(activity?.icu_athlete_id) !== String(browserCredentials.athleteId)) {
    throw createRequestError('Etkinlik bulunamadı.', 404)
  }

  const intervalData = await requestIntervals(`/activity/${encodeURIComponent(activityId)}/intervals`, { signal })
  const hasRecordedWork = Array.isArray(intervalData?.icu_intervals)
    && intervalData.icu_intervals.filter(interval => String(interval?.type || '').toUpperCase() === 'WORK').length >= 2
  const streams = hasRecordedWork
    ? []
    : await requestIntervals(`/activity/${encodeURIComponent(activityId)}/streams`, {
      params: { types: 'time,velocity_smooth,distance,heartrate' },
      signal,
    })
  return createActivityIntervalsPayload({ activityId, intervalData, streams })
}

async function requestActivityAnalysis(activityId, signal) {
  if (!browserCredentials) throw createRequestError('Intervals.icu bağlantısı kurulmamış.', 401)
  if (!/^i\d+$/.test(activityId)) throw createRequestError('Etkinlik kimliği geçersiz.', 400)

  const activity = await requestIntervals(`/activity/${encodeURIComponent(activityId)}`, { signal })
  if (String(activity?.icu_athlete_id) !== String(browserCredentials.athleteId)) {
    throw createRequestError('Etkinlik bulunamadı.', 404)
  }

  const streams = await requestIntervals(`/activity/${encodeURIComponent(activityId)}/streams`, {
    params: { types: 'time,distance,heartrate,velocity_smooth,altitude' },
    signal,
  })
  return createActivityAnalysisPayload({ activityId, activity, streams })
}

async function request(path, options = {}) {
  const token = await getDesktopAuthToken()
  const headers = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    ...options.headers,
  }
  if (token) headers['x-app-token'] = token

  const response = await fetchWithTimeout(
    `${dashboardUrl}${path}`,
    { ...options, headers },
    options.timeoutMs ?? DASHBOARD_REQUEST_TIMEOUT_MS,
  )
  const payload = await response.json().catch(() => ({}))

  if (!response.ok) {
    const error = new Error(payload.error || `API error (${response.status})`)
    error.status = response.status
    error.code = payload.code
    throw error
  }

  return payload
}

export async function requestDashboardApi(path, options = {}) {
  return request(path, options)
}

// New multi-provider API functions
export async function getActivities(signal) {
  if (isShareableMode()) return requestDashboardData(signal)
  if (isDesktopMode()) {
    const auth = getDesktopAuth()
    return auth.getActivities()
  }
  return request('/api/dashboard', { signal })
}

export async function getWellness(signal) {
  if (isShareableMode()) {
    // Shareable mode uses browser credentials directly
    if (!browserCredentials) throw createRequestError('Intervals.icu bağlantısı kurulmamış.', 401)
    const params = { oldest: '2000-01-01', newest: new Date().toISOString().slice(0, 10) }
    const athleteId = encodeURIComponent(browserCredentials.athleteId)
    const response = await fetch(`${intervalsApiUrl}/athlete/${athleteId}/wellness?${new URLSearchParams(params)}`, {
      headers: { Authorization: `Basic ${btoa(`API_KEY:${browserCredentials.apiKey}`)}` },
      signal,
    })
    return response.json()
  }
  if (isDesktopMode()) {
    const auth = getDesktopAuth()
    return auth.getWellness()
  }
  return request('/api/wellness', { signal })
}

export async function getActivityAnalysis(activityId, signal) {
  if (isShareableMode()) return requestActivityAnalysis(activityId, signal)
  return request(`/api/activities/${encodeURIComponent(activityId)}/analysis`, { signal })
}

// Legacy exports for backward compatibility
export async function getDashboardData(signal) {
  if (isShareableMode()) return requestDashboardData(signal)
  return request('/api/dashboard', { signal })
}

export async function getRunningNews({ refresh = false, signal } = {}) {
  if (isShareableMode()) {
    throw new Error('Haber akışı paylaşılabilir çevrimdışı sürümde kullanılamıyor.')
  }
  return request(`/api/news${refresh ? '?refresh=1' : ''}`, { signal })
}

export async function getWeatherForecast({ latitude, longitude, refresh = false, signal } = {}) {
  if (isShareableMode()) {
    throw new Error('Hava tahmini paylaşılabilir çevrimdışı sürümde kullanılamıyor.')
  }
  const params = new URLSearchParams()
  if (latitude !== undefined && latitude !== null) params.set('latitude', String(latitude))
  if (longitude !== undefined && longitude !== null) params.set('longitude', String(longitude))
  if (refresh) params.set('refresh', '1')
  const query = params.toString()
  return request(`/api/weather${query ? `?${query}` : ''}`, { signal })
}

export async function getActivityIntervals(activityId, signal) {
  if (isShareableMode()) return requestActivityIntervals(activityId, signal)
  return request(`/api/activities/${encodeURIComponent(activityId)}/intervals`, { signal })
}

// Legacy getActivityAnalysis for backward compatibility
export async function getActivityAnalysisLegacy(activityId, signal) {
  if (isShareableMode()) return requestActivityAnalysis(activityId, signal)
  return request(`/api/activities/${encodeURIComponent(activityId)}/analysis`, { signal })
}

export async function getSettings(signal) {
  if (isShareableMode()) {
    return {
      configured: Boolean(browserCredentials),
      athleteId: browserCredentials?.athleteId || '',
      source: 'memory',
      encrypted: false,
    }
  }
  return request('/api/settings', { signal })
}

export async function saveSettings({ apiKey, athleteId }) {
  if (isShareableMode()) return saveBrowserSettings({ apiKey, athleteId })
  return request('/api/settings', {
    method: 'POST',
    body: JSON.stringify({ apiKey, athleteId }),
  })
}

export async function clearSettings() {
  if (isShareableMode()) {
    browserCredentials = null
    return { configured: false, athleteId: '', source: '', encrypted: false }
  }
  return request('/api/settings', {
    method: 'DELETE',
  })
}

// Desktop auth functions (for OAuth flow)
export async function desktopLogin(providerName) {
  if (!isDesktopMode()) throw new Error('Not in desktop mode')
  const auth = getDesktopAuth()
  return auth.login(providerName)
}

export async function desktopHandleCallback(providerName, code) {
  if (!isDesktopMode()) throw new Error('Not in desktop mode')
  const auth = getDesktopAuth()
  return auth.handleCallback(providerName, code)
}

export async function desktopLogout(providerName) {
  if (!isDesktopMode()) throw new Error('Not in desktop mode')
  const auth = getDesktopAuth()
  return auth.logout(providerName)
}

export async function isStravaConnected() {
  if (!isDesktopMode()) return false
  const auth = getDesktopAuth()
  if (typeof auth?.isConnected !== 'function') {
    throw new Error('Strava bağlantı durumu bu uygulama sürümünde desteklenmiyor.')
  }
  return auth.isConnected('strava')
}

export async function isStravaConfigured() {
  if (!isDesktopMode()) return false
  const auth = getDesktopAuth()
  if (typeof auth?.isStravaConfigured !== 'function') return true
  return Boolean(await auth.isStravaConfigured())
}

export async function getStravaShoes() {
  if (!isDesktopMode()) {
    throw new Error('Strava ayakkabı verileri masaüstü uygulamasında kullanılabilir.')
  }
  const auth = getDesktopAuth()
  if (typeof auth?.getShoes !== 'function') {
    throw new Error('Strava ayakkabı verisi bu uygulama sürümünde desteklenmiyor.')
  }
  return auth.getShoes()
}

export async function getRunRepeatShoeInfo(name) {
  const query = new URLSearchParams({ name: String(name || '') })
  return request(`/api/shoes/runrepeat?${query.toString()}`)
}

export async function desktopSetActive(providerName) {
  if (!isDesktopMode()) throw new Error('Not in desktop mode')
  const auth = getDesktopAuth()
  return auth.setActive(providerName)
}

export async function desktopSync() {
  if (!isDesktopMode()) throw new Error('Not in desktop mode')
  const auth = getDesktopAuth()
  return auth.sync()
}