/**
 * Open-Meteo 5 günlük hava tahmini servisi.
 * API anahtarı gerektirmez; tüm istekler sunucudan yapılır ve yanıt sadeleştirilir.
 */

const DEFAULT_BASE_URL = 'https://api.open-meteo.com/v1/forecast'
const DEFAULT_LATITUDE = 41.0082
const DEFAULT_LONGITUDE = 28.9784
const CACHE_TTL_MS = 30 * 60 * 1000
const MAX_RESPONSE_BYTES = 256 * 1024
const FORECAST_DAYS = 5
const DAILY_FIELDS = [
  'weather_code',
  'temperature_2m_max',
  'temperature_2m_min',
  'precipitation_probability_max',
  'wind_speed_10m_max',
]

const WEATHER_DESCRIPTIONS = {
  0: 'Açık',
  1: 'Çoğunlukla açık',
  2: 'Parçalı bulutlu',
  3: 'Bulutlu',
  45: 'Sisli',
  48: 'Donan sisli',
  51: 'Hafif çiseleme',
  53: 'Çiseleme',
  55: 'Yoğun çiseleme',
  56: 'Donan çisenti',
  57: 'Yoğun donan çisenti',
  61: 'Hafif yağmur',
  63: 'Yağmurlu',
  65: 'Yoğun yağmur',
  66: 'Donan yağmur',
  67: 'Yoğun donan yağmur',
  71: 'Hafif kar',
  73: 'Karlı',
  75: 'Yoğun kar',
  77: 'Kar taneleri',
  80: 'Hafif sağanak',
  81: 'Sağanak',
  82: 'Şiddetli sağanak',
  85: 'Kar sağanağı',
  86: 'Yoğun kar sağanağı',
  95: 'Gök gürültülü fırtına',
  96: 'Dolulu fırtına',
  99: 'Şiddetli dolulu fırtına',
}

export function describeWeatherCode(code) {
  return WEATHER_DESCRIPTIONS[code] || 'Hava durumu bilinmiyor'
}

function finiteNumber(value) {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

export function parseCoordinate(value, { fallback, min, max, name }) {
  if (value === undefined || value === null || value === '') return fallback
  const number = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(number) || number < min || number > max) {
    const error = new Error(`${name} değeri geçersiz.`)
    error.code = 'INVALID_COORDINATE'
    throw error
  }
  return number
}

/** Upstream JSON'unu yalnızca panelin göstereceği alanlara indirger. */
export function parseWeatherForecast(payload) {
  const daily = payload?.daily
  if (!daily || !Array.isArray(daily.time)) throw new Error('Hava tahmini verisi beklenen biçimde değil.')

  const values = {
    code: daily.weather_code,
    max: daily.temperature_2m_max,
    min: daily.temperature_2m_min,
    precipitation: daily.precipitation_probability_max,
    wind: daily.wind_speed_10m_max,
  }
  for (const [key, value] of Object.entries(values)) {
    if (!Array.isArray(value)) throw new Error(`Hava tahmini alanı eksik: ${key}.`)
  }

  const days = daily.time.slice(0, FORECAST_DAYS).flatMap((date, index) => {
    const normalizedDate = String(date).slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(normalizedDate)) return []

    const code = finiteNumber(values.code[index])
    return [{
      date: normalizedDate,
      code,
      description: code === null ? 'Hava durumu bilinmiyor' : describeWeatherCode(code),
      temperatureMax: finiteNumber(values.max[index]),
      temperatureMin: finiteNumber(values.min[index]),
      precipitationProbability: finiteNumber(values.precipitation[index]),
      windSpeedMax: finiteNumber(values.wind[index]),
    }]
  })

  if (days.length === 0) throw new Error('Hava tahmini için geçerli gün bulunamadı.')
  return days
}

function copyPayload(payload) {
  return { ...payload, location: { ...payload.location }, days: payload.days.map(day => ({ ...day })) }
}

function buildForecastUrl(baseUrl, latitude, longitude) {
  const url = new URL(baseUrl)
  url.searchParams.set('latitude', String(latitude))
  url.searchParams.set('longitude', String(longitude))
  url.searchParams.set('daily', DAILY_FIELDS.join(','))
  url.searchParams.set('timezone', 'auto')
  url.searchParams.set('forecast_days', String(FORECAST_DAYS))
  url.searchParams.set('temperature_unit', 'celsius')
  url.searchParams.set('wind_speed_unit', 'kmh')
  url.searchParams.set('precipitation_unit', 'mm')
  return url
}

export function createWeatherService({
  baseUrl = DEFAULT_BASE_URL,
  fetchImpl = globalThis.fetch,
  now = Date.now,
  defaultLatitude = DEFAULT_LATITUDE,
  defaultLongitude = DEFAULT_LONGITUDE,
  cacheTtlMs = CACHE_TTL_MS,
} = {}) {
  const cache = new Map()

  return async function getWeatherForecast({ latitude, longitude, refresh = false } = {}) {
    if (typeof fetchImpl !== 'function') throw new Error('Hava tahmini için fetch desteği gerekli.')

    const lat = parseCoordinate(latitude, { fallback: defaultLatitude, min: -90, max: 90, name: 'Enlem' })
    const lon = parseCoordinate(longitude, { fallback: defaultLongitude, min: -180, max: 180, name: 'Boylam' })
    const fromGeolocation = latitude !== undefined && latitude !== null && latitude !== ''
      && longitude !== undefined && longitude !== null && longitude !== ''
    const currentTime = now()
    const key = `${lat.toFixed(2)}:${lon.toFixed(2)}`

    const cached = cache.get(key)
    if (!refresh && cached && currentTime < cached.expiresAt) return copyPayload(cached.payload)

    const response = await fetchImpl(buildForecastUrl(baseUrl, lat, lon), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(10000),
    })
    if (!response.ok) throw new Error(`Hava servisi HTTP ${response.status}.`)

    const contentLength = Number(response.headers?.get?.('content-length') || 0)
    if (contentLength > MAX_RESPONSE_BYTES) throw new Error('Hava servisi yanıtı boyut sınırını aştı.')

    const text = await response.text()
    if (Buffer.byteLength(text, 'utf8') > MAX_RESPONSE_BYTES) {
      throw new Error('Hava servisi yanıtı boyut sınırını aştı.')
    }

    let data
    try {
      data = JSON.parse(text)
    } catch {
      throw new Error('Hava servisi yanıtı okunamadı.')
    }

    const payload = {
      location: {
        latitude: lat,
        longitude: lon,
        source: fromGeolocation ? 'geolocation' : 'default',
      },
      days: parseWeatherForecast(data),
      units: { temperature: '°C', windSpeed: 'km/sa', precipitation: '%' },
      fetchedAt: new Date(currentTime).toISOString(),
    }

    cache.set(key, { payload, expiresAt: currentTime + cacheTtlMs })
    return copyPayload(payload)
  }
}

function envNumber(value, fallback, min, max) {
  try {
    return parseCoordinate(value, { fallback, min, max, name: 'Ortam değişkeni' })
  } catch {
    return fallback
  }
}

export const getWeatherForecast = createWeatherService({
  baseUrl: String(process.env.WEATHER_API_BASE_URL || DEFAULT_BASE_URL),
  defaultLatitude: envNumber(process.env.WEATHER_DEFAULT_LATITUDE, DEFAULT_LATITUDE, -90, 90),
  defaultLongitude: envNumber(process.env.WEATHER_DEFAULT_LONGITUDE, DEFAULT_LONGITUDE, -180, 180),
})
