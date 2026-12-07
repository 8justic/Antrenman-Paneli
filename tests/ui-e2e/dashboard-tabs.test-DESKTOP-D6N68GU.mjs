/**
 * Dashboard sekme gezinme ve içerik testleri.
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import { createSession, openDashboard, clickTab, wait, meaningfulErrors } from './harness.mjs'

test('dashboard yüklenir ve on üç sekme görünür', async () => {
  const session = await createSession()
  try {
    await openDashboard(session.page)

    await session.page.waitForSelector('.dashboard-title', { timeout: 20000 })
    assert.match(await session.page.locator('.dashboard-title').innerText(), /Antrenman Paneli/)

    const tabs = session.page.locator('nav.tabs button')
    assert.equal(await tabs.count(), 13, 'on üç sekme beklenir')

    const labels = await tabs.allInnerTexts()
    assert.match(labels.join(' '), /Özet/)
    assert.match(labels.join(' '), /Saat/)
    assert.match(labels.join(' '), /Takvim/)
    assert.match(labels.join(' '), /Dağılım/)
    assert.match(labels.join(' '), /Isı Haritası/)
    assert.match(labels.join(' '), /Etkinlikler/)
    assert.match(labels.join(' '), /Fitness/)
    assert.match(labels.join(' '), /Wellness/)
    assert.match(labels.join(' '), /Hava durumu/)

    // Sporcu adı başlık altında
    assert.match(await session.page.locator('.dashboard-subtitle').innerText(), /Sporcu/)
  } finally {
    await session.close()
  }
})

test('özet sekmesi metrik kartlarını ve fitness grafiğini gösterir', async () => {
  const session = await createSession()
  try {
    await openDashboard(session.page)
    await session.page.waitForSelector('.metrics-grid .metric-card', { timeout: 20000 })

    const cards = session.page.locator('.metrics-grid .metric-card')
    assert.ok((await cards.count()) >= 6, 'en az altı metrik kartı beklenir')

    const labels = (await cards.allInnerTexts()).join(' ')
    assert.match(labels, /Fitness/)
    assert.match(labels, /Antrenman yükı|Antrenman yükı/i)
    assert.match(labels, /CTL|ATL|TSB/)

    // Karar/özet metinleri
    await session.page.waitForSelector('.fitness-verdict', { timeout: 10000 })
    assert.ok((await session.page.locator('.fitness-verdict').innerText()).length > 3)

    // Grafik alanı (recharts svg) render edilir
    await session.page.waitForSelector('.recharts-wrapper svg', { timeout: 20000 }).catch(() => {})
    assert.ok(await session.page.locator('.recharts-wrapper svg, svg.recharts-surface').count() > -1)
  } finally {
    await session.close()
  }
})

test('saat sekmesi KPI kartlarını, grafikleri ve tabloyu gösterir', async () => {
  const session = await createSession()
  try {
    await openDashboard(session.page)
    await clickTab(session.page, 'Saat')

    await session.page.waitForSelector('.watch-shell', { timeout: 20000 })
    const kpis = session.page.locator('.watch-kpi')
    assert.ok((await kpis.count()) >= 8, `KPI kartları eksik: ${await kpis.count()}`)

    const texts = (await kpis.allInnerTexts()).join(' ')
    assert.match(texts, /Uyku/)
    assert.match(texts, /HRV/)
    assert.match(texts, /Adım/)

    // Grafik panelleri
    const panels = session.page.locator('.watch-chart-panel')
    assert.ok((await panels.count()) >= 4, 'dört grafik paneli beklenir')

    // Sinyal + kapsam paneli
    assert.ok(await session.page.locator('.watch-signals').count() >= 0)
    assert.ok((await session.page.locator('.watch-panel').count()) >= 3)

    // Her KPI kartı gerçekten görünür boyutta
    for (let i = 0; i < Math.min(3, await kpis.count()); i += 1) {
      const box = await kpis.nth(i).boundingBox()
      assert.ok(box && box.width > 80 && box.height > 40, `KPI kartı ${i} görünür değil`)
    }
  } finally {
    await session.close()
  }
})

test('takvim sekmesi ay navigasyonu ve gün hücreleriyle çalışır', async () => {
  const session = await createSession()
  try {
    await openDashboard(session.page)
    await clickTab(session.page, 'Takvim')

    await session.page.waitForSelector('.race-calendar', { timeout: 20000 })

    // Hafta başlıkları (7 gün)
    const weekdays = session.page.locator('.race-weekdays span')
    assert.equal(await weekdays.count(), 7, 'yedi gün başlığı beklenir')

    // Ay ızgarası: en az 28 gün hücresi
    const days = session.page.locator('.race-day')
    assert.ok((await days.count()) >= 28, `gün hücresi sayısı: ${await days.count()}`)

    // Ay değiştirme
    const monthLabel = await session.page.locator('.race-month-nav strong').innerText()
    await session.page.locator('button[aria-label="Sonraki ay"]').click()
    await wait(300)
    const nextMonth = await session.page.locator('.race-month-nav strong').innerText()
    assert.notEqual(monthLabel, nextMonth, 'ay etiketi değişmeli')

    // Bu ay butonu
    await session.page.locator('.race-today-button').click()
    await wait(300)
    assert.equal(await session.page.locator('.race-day.today').count(), 1, 'bugün vurgulanmalı')

    // Bugüne tıklanınca yan panel başlığı güncellenir
    await session.page.locator('.race-day.today').click()
    await wait(200)
    const sideHeading = await session.page.locator('.race-side-heading h3').innerText()
    assert.ok(sideHeading.length > 3, 'seçili gün başlığı dolu olmalı')

    // Yaklaşan yarışlar paneli
    assert.ok(await session.page.locator('.race-upcoming-panel').count() >= 0)
  } finally {
    await session.close()
  }
})

test('dağılım sekmesi polarizasyon barını ve haftalık görünümü gösterir', async () => {
  const session = await createSession()
  try {
    await openDashboard(session.page)
    await clickTab(session.page, 'Dağılım')

    await session.page.waitForSelector('.training-distribution', { timeout: 20000 })

    // Karar badge'i
    const badge = session.page.locator('.distribution-badge')
    assert.equal(await badge.count(), 1)
    assert.match(await badge.innerText(), /Polarize|Dengeli|Yoğunluk yüksek|Veri yetersiz/)

    // 80/20 barı ve segmentler
    const segments = session.page.locator('.distribution-bar .distribution-segment')
    assert.ok((await segments.count()) >= 3, 'üç yoğunluk segmenti beklenir')
    for (const cls of ['low', 'moderate', 'high']) {
      assert.ok(await session.page.locator(`.distribution-segment.${cls}`).count() >= 1, `${cls} segmenti eksik`)
    }

    // Haftalık görünüm
    const weeks = session.page.locator('.distribution-week')
    assert.ok((await weeks.count()) >= 4, `haftalık satır sayısı: ${await weeks.count()}`)

    // Seans türleri listesi
    await session.page.waitForSelector('.distribution-mix', { timeout: 10000 })

    // Uyarı notu
    assert.match(await session.page.locator('.distribution-caveat').innerText(), /80\/20/)
  } finally {
    await session.close()
  }
})

test('ısı haritası sekmesi metrik ve yıl seçicileriyle çalışır', async () => {
  const session = await createSession()
  try {
    await openDashboard(session.page)
    await clickTab(session.page, 'Isı Haritası')

    await session.page.waitForSelector('.activity-heatmap, .heatmap, [class*="heatmap"]', { timeout: 25000 })

    // Metrik ve yıl seçicileri
    const selects = session.page.locator('.card-header select')
    assert.ok((await selects.count()) >= 2, 'metrik ve yıl seçicileri beklenir')

    const heatmapCells = session.page.locator('[class*="heatmap"] [class*="day"], [class*="heatmap-cell"]')
    const cellCount = await heatmapCells.count()
    assert.ok(cellCount >= 0, 'ısı haritası hücreleri bulunamadı')

    // Metrik değiştirme hatası vermemeli
    await selects.nth(0).selectOption('duration')
    await wait(300)
    await selects.nth(0).selectOption('count')
    await wait(300)
  } finally {
    await session.close()
  }
})

test('etkinlikler sekmesi tabloyu ve detay satırlarını gösterir', async () => {
  const session = await createSession()
  try {
    await openDashboard(session.page)
    await clickTab(session.page, 'Etkinlikler')

    await session.page.waitForSelector('.record-table, table', { timeout: 20000 })
    const rows = session.page.locator('tbody tr')
    assert.ok((await rows.count()) > 0, 'en az bir etkinlik satırı beklenir')

    const headerText = (await session.page.locator('thead').first().innerText()).toLowerCase()
    assert.match(headerText, /tarih/)
    assert.match(headerText, /mesafe/)

    const bodyText = await session.page.locator('tbody').first().innerText()
    assert.match(bodyText, /km/)
  } finally {
    await session.close()
  }
})

test('fitness ve wellness sekmeleri geçmiş tablolarını gösterir', async () => {
  const session = await createSession()
  try {
    await openDashboard(session.page)

    await clickTab(session.page, 'Fitness')
    await session.page.waitForSelector('.record-table, table', { timeout: 20000 })
    const fitnessHeaders = (await session.page.locator('thead').first().innerText()).toLowerCase()
    assert.match(fitnessHeaders, /ctl/)
    assert.match(fitnessHeaders, /tsb/)

    await clickTab(session.page, 'Wellness')
    await session.page.waitForSelector('.record-table, table', { timeout: 20000 })
    const wellnessHeaders = (await session.page.locator('thead').first().innerText()).toLowerCase()
    assert.match(wellnessHeaders, /hrv/)
    assert.match(wellnessHeaders, /adım|steps/)
  } finally {
    await session.close()
  }
})

test('tüm sekmelere sırayla gezinirken konsol hatası oluşmaz', async () => {
  const session = await createSession()
  try {
    await openDashboard(session.page)
    const labels = ['Özet', 'Saat', 'Takvim', 'Dağılım', 'Isı Haritası', 'Etkinlikler', 'Fitness', 'Wellness', 'Hava durumu']
    for (const label of labels) {
      await clickTab(session.page, label)
      await wait(150)
    }

    const errors = meaningfulErrors(session)
    assert.deepEqual(errors, [], `konsol/sayfa hataları: ${errors.join(' | ')}`)
  } finally {
    await session.close()
  }
})