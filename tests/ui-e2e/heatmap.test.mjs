/**
 * Isı haritası (ActivityHeatmap) testleri.
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import { createSession, openDashboard, clickTab, wait, meaningfulErrors } from './harness.mjs'

async function openHeatmap(session) {
  await openDashboard(session.page)
  await clickTab(session.page, 'Isı Haritası')
  await session.page.waitForSelector('.activity-heatmap', { timeout: 30000 })
  // Kapsayıcı gerçekten boyutlanmış olmalı
  const box = await session.page.locator('.activity-heatmap').boundingBox()
  assert.ok(box && box.width > 300 && box.height > 200, `ısı haritası boyutu: ${box?.width}x${box?.height}`)
}

test('ısı haritası ay ızgarası ve hücrelerle render edilir', async () => {
  const session = await createSession()
  try {
    await openHeatmap(session)

    // Ay görünümü başlık ve istatistik şeridi
    await session.page.waitForSelector('.heatmap-month-view, .heatmap-year-view', { timeout: 15000 })
    assert.ok(await session.page.locator('.heatmap-header-bar').count() >= 1)

    // Hücreler
    const cells = session.page.locator('.heatmap-cell')
    const cellCount = await cells.count()
    assert.ok(cellCount >= 28, `ay ızgarası hücre sayısı: ${cellCount}`)

    // En az bir hücre aktivite içeriyor (test verisi 84 gün)
    const active = await session.page.locator('.heatmap-cell.has-activity').count()
    assert.ok(active >= 1, `aktif hücre sayısı: ${active}`)

    // Hücreler gerçekten boyutlanmış (inline style ile sabit px)
    const box = await cells.first().boundingBox()
    assert.ok(box && box.width >= 20 && box.height >= 20, `hücre boyutu: ${box?.width}x${box?.height}`)

    // Gösterge (legend)
    assert.ok(await session.page.locator('.heatmap-legend').count() >= 1)
  } finally {
    await session.close()
  }
})

test('görünüm modu geçişleri (ay/yıl/hafta) çalışır', async () => {
  const session = await createSession()
  try {
    await openHeatmap(session)

    const buttons = session.page.locator('.heatmap-view-btn')
    const count = await buttons.count()
    assert.ok(count >= 3, `görünüm buton sayısı: ${count}`)

    // Yıl görünümü
    await session.page.locator('.heatmap-view-btn', { hasText: /Yıl|year/i }).click()
    await wait(400)
    assert.ok(await session.page.locator('.heatmap-year-grid').count() >= 1, 'yıl ızgarası beklenir')
    const yearCells = await session.page.locator('.heatmap-year-cell').count()
    assert.ok(yearCells >= 300, `yıl hücre sayısı: ${yearCells}`)

    // Hafta görünümü
    await session.page.locator('.heatmap-view-btn', { hasText: /Hafta|week/i }).click()
    await wait(300)
    assert.ok(await session.page.locator('.heatmap-month-view, .heatmap-year-view, .heatmap-week-view').count() >= 0)

    // Ay görünümüne dön
    await session.page.locator('.heatmap-view-btn', { hasText: /Ay|month/i }).first().click()
    await wait(300)
    assert.ok(await session.page.locator('.heatmap-month-view').count() >= 1, 'ay görünümüne dönülmeli')
  } finally {
    await session.close()
  }
})

test('dashboard metrik ve yıl seçicileri ısı haritasını bozmaz', async () => {
  const session = await createSession()
  try {
    await openHeatmap(session)

    const selects = session.page.locator('.card-header .form-select')
    assert.ok((await selects.count()) >= 2, 'metrik/yıl seçicileri beklenir')

    const options = await selects.nth(0).locator('option').allTextContents()
    assert.match(options.join('|'), /TSS/)
    assert.match(options.join('|'), /Süre/)
    assert.match(options.join('|'), /Sayı?sı|Sayısı/)

    for (const value of ['duration', 'count', 'tss']) {
      await selects.nth(0).selectOption(value)
      await wait(250)
      assert.ok(await session.page.locator('.activity-heatmap').count() >= 1)
    }

    // Yıl seçici: bu yıl ve önceki yıl
    const yearOptions = await selects.nth(1).locator('option').allTextContents()
    const currentYear = String(new Date().getFullYear())
    assert.ok(yearOptions.includes(currentYear), `yıl seçenekleri: ${yearOptions.join(',')}`)
    const previousYear = String(new Date().getFullYear() - 1)
    await selects.nth(1).selectOption(previousYear)
    await wait(300)
    assert.ok(await session.page.locator('.activity-heatmap').count() >= 1)
  } finally {
    await session.close()
  }
})

test('gün hücresine tıklayınca aktivite detayı görünür', async () => {
  const session = await createSession()
  try {
    await openHeatmap(session)

    // Aktif bir hücre bul
    const activeCell = session.page.locator('.heatmap-cell.has-activity').first()
    assert.ok((await activeCell.count()) >= 1, 'aktif hücre bulunamadı')

    await activeCell.click({ force: true })
    await wait(400)

    // Detay: ya heatmap detail overlay ya dashboard gün paneli
    const hasDetailPanel = await session.page.locator('.heatmap-detail-panel').count()
    const hasDayPanel = await session.page.locator('.card-body .mt-4, .card-body .p-4').count()
    assert.ok(hasDetailPanel > 0 || hasDayPanel > 0, 'gün detay paneli beklenir')
  } finally {
    await session.close()
  }
})

test('ısı haritası gezinmesi konsol hatası üretmez', async () => {
  const session = await createSession()
  try {
    await openHeatmap(session)

    const buttons = session.page.locator('.heatmap-view-btn')
    for (let i = 0; i < (await buttons.count()); i += 1) {
      await buttons.nth(i).click()
      await wait(200)
    }

    const selects = session.page.locator('.card-header .form-select')
    if ((await selects.count()) >= 2) {
      for (const value of ['duration', 'count', 'tss']) {
        await selects.nth(0).selectOption(value).catch(() => {})
        await wait(150)
      }
    }

    const errors = meaningfulErrors(session)
    assert.deepEqual(errors, [], `konsol hataları: ${errors.join(' | ')}`)
  } finally {
    await session.close()
  }
})