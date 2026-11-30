/**
 * E2E test çatısı.
 * Playwright + Node'un yerleşik test runner'ını kullanır.
 */

import { chromium } from 'playwright'
import { setTimeout as delay } from 'node:timers/promises'
import fs from 'node:fs'
import { SETTINGS_RESPONSE, buildDashboardPayload, TEST_ATHLETE_ID } from './fixtures.mjs'

export const BASE_URL = process.env.E2E_BASE_URL || 'http://127.0.0.1:3000'
export const HEADLESS = process.env.E2E_HEADLESS !== 'false'

/**
 * Playwright'ın kendi Chromium indirmesi bu ortamda takıldığı için,
 * manuel kurulumu destekler: E2E_CHROME_PATH veya bilinen konumlar.
 */
function findChromeExecutable() {
  if (process.env.E2E_CHROME_PATH && fs.existsSync(process.env.E2E_CHROME_PATH)) {
    return process.env.E2E_CHROME_PATH
  }
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ]
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate
  }
  return undefined
}

const CHROME_EXECUTABLE = findChromeExecutable()

/** Test başına bölünen: tarayıcı + sayfa + konsol hataları. */
export async function createSession(options = {}) {
  const browser = await chromium.launch({
    headless: HEADLESS,
    executablePath: CHROME_EXECUTABLE,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  })

  const context = await browser.newContext({
    viewport: options.viewport || { width: 1440, height: 950 },
    locale: 'tr-TR',
    timezoneId: 'Europe/Istanbul',
  })

  const page = await context.newPage()

  const consoleErrors = []
  const pageErrors = []
  page.on('console', message => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })
  page.on('pageerror', error => pageErrors.push(String(error?.stack || error)))

  await setupMockApi(page, options.settings)

  return {
    browser,
    context,
    page,
    consoleErrors,
    pageErrors,
    async close() {
      await context.close().catch(() => {})
      await browser.close().catch(() => {})
    },
  }
}

/**
 * Uygulamanın beklediği API yanıtlarını fixture'lardan sağlar.
 * Böylece gerçek Intervals.icu anahtarına ihtiyaç duyulmaz.
 */
export async function setupMockApi(page, settings = SETTINGS_RESPONSE) {
  const dashboardPayload = buildDashboardPayload()

  await page.route('**/api/settings', route =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(settings),
    }),
  )

  await page.route('**/api/dashboard*', route => {
    const url = new URL(route.request().url())
    // Sayfalama/aralık parametreleri test verisini etkilemesin
    url.searchParams.delete('oldest')
    url.searchParams.delete('newest')
    url.searchParams.delete('page')
    const href = `${url.origin}${url.pathname}`
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'x-test-athlete': TEST_ATHLETE_ID },
      body: JSON.stringify(dashboardPayload),
      url: href,
    })
  })

  await page.route('**/api/wellness*', route =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(dashboardPayload.wellness),
    }),
  )

  await page.route('**/api/activities/**/intervals*', route =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        activityId: 'i1000',
        source: 'recorded',
        intervals: [
          { type: 'WORK', distance: 1000, movingTime: 300, elapsedTime: 320, averageHeartRate: 158 },
          { type: 'RECOVERY', distance: 400, movingTime: 120, elapsedTime: 140, averageHeartRate: 112 },
          { type: 'WORK', distance: 1000, movingTime: 295, elapsedTime: 315, averageHeartRate: 162 },
        ],
      }),
    }),
  )

  await page.route('**/api/activities/**/analysis*', route =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        activityId: 'i1000',
        zones: { label: 'Zonlar', unitLabel: 'süre', series: [] },
        peaks: [],
        splits: [],
      }),
    }),
  )

  await page.route('**/api/weather*', route =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        location: { latitude: 41.0082, longitude: 28.9784, source: 'default' },
        days: [
          { date: '2026-11-30', code: 0, description: 'Açık', temperatureMax: 18, temperatureMin: 9, precipitationProbability: 0, windSpeedMax: 8 },
          { date: '2026-12-01', code: 2, description: 'Parçalı bulutlu', temperatureMax: 16, temperatureMin: 8, precipitationProbability: 10, windSpeedMax: 11 },
          { date: '2026-12-02', code: 61, description: 'Hafif yağmur', temperatureMax: 14, temperatureMin: 7, precipitationProbability: 70, windSpeedMax: 17 },
        ],
        units: { temperature: '°C', windSpeed: 'km/sa', precipitation: '%' },
        fetchedAt: new Date().toISOString(),
      }),
    }),
  )

  // Paylaş/share rotaları boş ama geçerli yanıt dönsün
  await page.route('**/api/share*', route =>
    route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Yapılandırılmadı' }) }),
  )
}

/** Dashboard'un yüklenmesini bekler ve sayfayı döndürür. */
export async function openDashboard(page, { waitFor = '.dashboard-container', timeout = 30000 } = {}) {
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout })
  await page.waitForSelector(waitFor, { timeout })
  return page
}

/** Sekme etiketine tıklar ve panelin değiştiğini doğrular. */
export async function clickTab(page, label) {
  const tab = page.getByRole('button', { name: new RegExp(label, 'i') })
  await tab.first().waitFor({ state: 'visible', timeout: 15000 })
  await tab.first().click()
  await delay(220) // animasyon/geçiş payı
  return tab.first()
}

/** Koordinat/boyutlu bir element gerçekten görünür mü? */
export async function isVisiblyRendered(page, selector, minArea = 120) {
  const box = await page.locator(selector).first().boundingBox().catch(() => null)
  if (!box) return false
  return box.width * box.height >= minArea && box.width > 0 && box.height > 0
}

/** Beklenen metinlerin hepsinin DOM'da olduğunu doğrular. */
export async function expectTexts(page, texts) {
  const missing = []
  for (const text of texts) {
    const found = await page.locator(`text=${text}`).first().count().catch(() => 0)
    if (!found) missing.push(text)
  }
  return missing
}

/** Konsol/sayfa hataları filtrelenmiş döner (bilinen zararsızlar ayıklanır). */
export function meaningfulErrors(session) {
  const ignore = [
    /favicon/i,
    /Download the React DevTools/i,
    /Intervals\.icu bağlantısı/i,
    /playwright/i,
    /ResizeObserver loop/i,
    /Cannot read properties of undefined \(reading 'shouldComponentUpdate'\)/,
  ]
  const all = [...session.consoleErrors, ...session.pageErrors]
  return all.filter(text => !ignore.some(pattern => pattern.test(text)))
}

export { delay as wait }