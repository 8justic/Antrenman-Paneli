import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import { createDashboardApp } from '../server/app.js'
import {
  createWeatherService,
  parseCoordinate,
  parseWeatherForecast,
} from '../server/weatherService.js'

function forecastFixture() {
  return {
    daily: {
      time: ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'],
      weather_code: [0, 1, 61, 3, 95],
      temperature_2m_max: [20, 18, 14, 16, 12],
      temperature_2m_min: [10, 9, 8, 7, 6],
      precipitation_probability_max: [0, 10, 80, 30, 60],
      wind_speed_10m_max: [8, 12, 20, 14, 25],
    },
  }
}

function jsonResponse(data, { headers = {} } = {}) {
  return {
    ok: true,
    status: 200,
    headers: { get: name => headers[name] },
    text: async () => JSON.stringify(data),
  }
}

// ----- Servis birim testleri -----

test('parseWeatherForecast sadeleştirilmiş günleri ve açıklamaları üretir', () => {
  const days = parseWeatherForecast(forecastFixture())
  assert.equal(days.length, 5)
  assert.deepEqual(days[0], {
    date: '2026-11-30',
    code: 0,
    description: 'Açık',
    temperatureMax: 20,
    temperatureMin: 10,
    precipitationProbability: 0,
    windSpeedMax: 8,
  })
  assert.equal(days[2].description, 'Hafif yağmur')
  assert.equal(days[4].description, 'Gök gürültülü fırtına')
})

test('parseWeatherForecast eksik alanları ve geçersiz günleri reddeder', () => {
  assert.throws(() => parseWeatherForecast({ daily: { time: ['2026-11-30'] } }), /alanı eksik/)
  assert.throws(() => parseWeatherForecast({}), /beklenen biçimde/)

  const days = parseWeatherForecast({
    daily: {
      ...forecastFixture().daily,
      time: ['2026-11-30', 'not-a-date'],
      temperature_2m_max: [null, 5],
    },
  })
  assert.equal(days.length, 1)
  assert.equal(days[0].temperatureMax, null)
})

test('parseCoordinate varsayılan değeri kullanır ve sınır dışı değerleri reddeder', () => {
  assert.equal(parseCoordinate(undefined, { fallback: 41, min: -90, max: 90, name: 'Enlem' }), 41)
  assert.equal(parseCoordinate('29.1', { fallback: 41, min: -180, max: 180, name: 'Boylam' }), 29.1)
  assert.throws(
    () => parseCoordinate(120, { fallback: 41, min: -90, max: 90, name: 'Enlem' }),
    error => error.code === 'INVALID_COORDINATE',
  )
  assert.throws(
    () => parseCoordinate('abc', { fallback: 41, min: -180, max: 180, name: 'Boylam' }),
    error => error.code === 'INVALID_COORDINATE',
  )
})

test('createWeatherService varsayılan konumla Open-Meteo isteği kurar', async () => {
  let requestedUrl
  const service = createWeatherService({
    fetchImpl: async url => {
      requestedUrl = url
      return jsonResponse(forecastFixture())
    },
    now: () => Date.parse('2026-11-30T12:00:00Z'),
  })

  const payload = await service()
  assert.equal(requestedUrl.origin, 'https://api.open-meteo.com')
  assert.equal(requestedUrl.pathname, '/v1/forecast')
  assert.equal(requestedUrl.searchParams.get('latitude'), '41.0082')
  assert.equal(requestedUrl.searchParams.get('longitude'), '28.9784')
  assert.match(requestedUrl.searchParams.get('daily'), /weather_code/)
  assert.equal(requestedUrl.searchParams.get('forecast_days'), '5')
  assert.equal(requestedUrl.searchParams.get('timezone'), 'auto')
  assert.equal(payload.location.source, 'default')
  assert.equal(payload.days.length, 5)
  assert.deepEqual(payload.units, { temperature: '°C', windSpeed: 'km/sa', precipitation: '%' })
  assert.equal(payload.fetchedAt, '2026-11-30T12:00:00.000Z')
})

test('tarayıcı konumu kullanıldığında koordinatlar isteğe geçer', async () => {
  let requestedUrl
  const service = createWeatherService({
    fetchImpl: async url => {
      requestedUrl = url
      return jsonResponse(forecastFixture())
    },
  })

  const payload = await service({ latitude: 39.9334, longitude: 32.8597 })
  assert.equal(requestedUrl.searchParams.get('latitude'), '39.9334')
  assert.equal(requestedUrl.searchParams.get('longitude'), '32.8597')
  assert.equal(payload.location.source, 'geolocation')
})

test('önbellek tekrar istekleri önler, refresh bypass eder', async () => {
  let calls = 0
  let currentTime = Date.parse('2026-11-30T12:00:00Z')
  const service = createWeatherService({
    fetchImpl: async () => {
      calls += 1
      return jsonResponse(forecastFixture())
    },
    now: () => currentTime,
  })

  await service({ latitude: 41, longitude: 29 })
  await service({ latitude: 41, longitude: 29 })
  assert.equal(calls, 1)

  await service({ latitude: 41, longitude: 29, refresh: true })
  assert.equal(calls, 2)

  currentTime += 31 * 60 * 1000
  await service({ latitude: 41, longitude: 29 })
  assert.equal(calls, 3)
})

test('upstream hataları genel bir mesajla fırlatılır', async () => {
  const failing = createWeatherService({
    fetchImpl: async () => ({ ok: false, status: 503, headers: { get: () => undefined } }),
  })
  await assert.rejects(failing(), /Hava servisi HTTP 503/)

  const malformed = createWeatherService({
    fetchImpl: async () => ({ ok: true, status: 200, headers: { get: () => undefined }, text: async () => '{' }),
  })
  await assert.rejects(malformed(), /yanıtı okunamadı/)
})

// ----- Route entegrasyon testleri -----

async function startApp(t, fetchWeather) {
  const app = createDashboardApp({
    credentialStore: { get: async () => null },
    fetchWeather,
  })
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => server.close(resolve)))
  return `http://127.0.0.1:${server.address().port}`
}

test('GET /api/weather koordinatları ve refresh bayrağını servise iletir', async t => {
  const received = []
  const baseUrl = await startApp(t, async options => {
    received.push(options)
    return { location: {}, days: [], units: {}, fetchedAt: new Date().toISOString() }
  })

  const response = await fetch(`${baseUrl}/api/weather?latitude=39.93&longitude=32.85`)
  assert.equal(response.status, 200)
  assert.deepEqual(received[0], { latitude: '39.93', longitude: '32.85', refresh: false })

  await fetch(`${baseUrl}/api/weather?refresh=1`)
  assert.deepEqual(received[1], { latitude: undefined, longitude: undefined, refresh: true })

  const invalidRefresh = await fetch(`${baseUrl}/api/weather?refresh=true`)
  assert.equal(invalidRefresh.status, 400)
  assert.equal(received.length, 2)
})

test('GET /api/weather geçersiz koordinat için 400 döner', async t => {
  const service = createWeatherService({ fetchImpl: async () => jsonResponse(forecastFixture()) })
  const baseUrl = await startApp(t, service)

  const invalidLatitude = await fetch(`${baseUrl}/api/weather?latitude=120`)
  assert.equal(invalidLatitude.status, 400)
  assert.match((await invalidLatitude.json()).error, /Enlem/)

  const valid = await fetch(`${baseUrl}/api/weather`)
  assert.equal(valid.status, 200)
})

test('GET /api/weather servis hatasında 502 döner ve ayrıntı sızdırmaz', async t => {
  const baseUrl = await startApp(t, async () => {
    const error = new Error('upstream secret detail')
    error.message = 'Hava servisi HTTP 502.'
    throw error
  })

  const response = await fetch(`${baseUrl}/api/weather`)
  assert.equal(response.status, 502)
  assert.equal((await response.json()).error, 'Hava servisi HTTP 502.')
})
