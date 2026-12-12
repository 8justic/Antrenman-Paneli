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

test('görünüm modu geçişleri (takvim/yıl) çalışır', async () => {
  const session = await createSession()
  try {
    await openHeatmap(session)

    const buttons = session.page.locator('.heatmap-view-btn')
    const count = await buttons.count()
    assert.ok(count >= 2, `görünüm buton sayısı: ${count}`)

    // Yıl görünümü
    await session.page.locator('.heatmap-view-btn', { hasText: /Yıl/i }).click()
    await wait(400)
    assert.ok(await session.page.locator('.heatmap-year-grid').count() >= 1, 'yıl ızgarası beklenir')
    const yearCells = await session.page.locator('.heatmap-year-cell').count()
    assert.ok(yearCells >= 300, `yıl hücre sayısı: ${yearCells}`)

    // Takvim görünümüne dön
    await session.page.locator('.heatmap-view-btn', { hasText: /Takvim|Ay/i }).first().click()
    await wait(300)
    assert.ok(await session.page.locator('.heatmap-month-view').count() >= 1, 'takvim görünümüne dönülmeli')
  } finally {
    await session.close()
  }
})

test('ay seçici ısı haritasını bozmaz', async () => {
  const session = await createSession()
  try {
    await openHeatmap(session)

    const monthSelect = session.page.locator('.heatmap-select')
    assert.equal(await monthSelect.count(), 1, 'ay seçici beklenir')
    const options = await monthSelect.locator('option').allTextContents()
    assert.equal(options.length, 12, `ay seçenekleri: ${options.length}`)

    const currentMonth = String(new Date().getMonth())
    const otherMonth = String((new Date().getMonth() + 1) % 12)
    await monthSelect.selectOption(otherMonth)
    await wait(300)
    assert.ok(await session.page.locator('.heatmap-weeks-grid').count() >= 1)

    await monthSelect.selectOption('0')
    await wait(300)
    const cells = await session.page.locator('.heatmap-cell').count()
    assert.ok(cells >= 28, `hücre sayısı: ${cells}`)

    await monthSelect.selectOption(currentMonth)
  } finally {
    await session.close()
  }
})

test('gün hücresine tıklayınca aktivite detayı görünür', async () => {
  const session = await createSession()
  try {
    await openHeatmap(session)

    // Aktif bir hücre bul (komşu ayın soluk hücreleri tıklanamaz)
    const activeCell = session.page.locator('.heatmap-cell.has-activity:not(.other-month)').first()
    assert.ok((await activeCell.count()) >= 1, 'aktif hücre bulunamadı')

    await activeCell.click({ force: true })
    await session.page.waitForSelector('.heatmap-detail-panel', { timeout: 5000 })

    const detailText = await session.page.locator('.heatmap-detail-body').innerText()
    assert.ok(!detailText.includes('NaN'), 'detay panelinde NaN olmamalı')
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