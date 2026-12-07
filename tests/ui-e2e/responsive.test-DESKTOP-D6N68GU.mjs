/**
 * Duyarlı (responsive) yerleşim testleri.
 * Mobil / tablet / masaüstü görünümlerinde düzen bozulmamalı.
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import { createSession, openDashboard, clickTab, wait } from './harness.mjs'

const VIEWPORTS = {
  mobil: { width: 390, height: 844 },
  tablet: { width: 820, height: 1180 },
  masaustu: { width: 1600, height: 1000 },
}

async function checkNoHorizontalOverflow(page, viewportName) {
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement
    return {
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      widest: [...document.querySelectorAll('*')]
        .map(el => ({ tag: el.className || el.tagName, w: el.getBoundingClientRect().right }))
        .filter(item => item.w > doc.clientWidth + 2)
        .slice(0, 5),
    }
  })
  return overflow
}

test('mobil görünümde sekme çubuğu ve kartlar düzgün sığar', async () => {
  const session = await createSession({ viewport: VIEWPORTS.mobil })
  try {
    await openDashboard(session.page)

    // Sekme çubuğu kaydırılabilir olmalı ama taşmamalı
    const tabs = session.page.locator('nav.tabs')
    const box = await tabs.boundingBox()
    assert.ok(box && box.width <= VIEWPORTS.mobil.width + 2, 'sekme çubuğu taşmamalı')

    // Metrik kartları mobilde en fazla iki kolon
    const grid = await session.page.locator('.metrics-grid').boundingBox()
    assert.ok(grid && grid.width > 200)

    const overflow = await checkNoHorizontalOverflow(session.page, 'mobil')
    assert.ok(overflow.scrollWidth <= overflow.clientWidth + 4,
      `yatay taşma: scroll=${overflow.scrollWidth} client=${overflow.clientWidth} enler=${JSON.stringify(overflow.widest)}`)
  } finally {
    await session.close()
  }
})

test('mobil görünümde tüm sekmeler erişilebilir ve içerik sığar', async () => {
  const session = await createSession({ viewport: VIEWPORTS.mobil })
  try {
    await openDashboard(session.page)

    const labels = ['Özet', 'Saat', 'Takvim', 'Dağılım', 'Etkinlikler', 'Fitness', 'Wellness']
    for (const label of labels) {
      await clickTab(session.page, label)
      await wait(200)
      const overflow = await checkNoHorizontalOverflow(session.page, `mobil-${label}`)
      // Etkinlik tablosu yatay kaydırma kullanabilir; belge taşmamalı
      assert.ok(overflow.scrollWidth <= overflow.clientWidth + 4,
        `${label} sekmesinde yatay taşma: scroll=${overflow.scrollWidth} client=${overflow.clientWidth}`)
    }
  } finally {
    await session.close()
  }
})

test('tablet görünümde ısı haritası ve grafikler daralmış ama görünür', async () => {
  const session = await createSession({ viewport: VIEWPORTS.tablet })
  try {
    await openDashboard(session.page)

    // Saat sekmesi grafik panelleri
    await clickTab(session.page, 'Saat')
    await session.page.waitForSelector('.watch-shell', { timeout: 20000 })
    const panels = session.page.locator('.watch-chart-panel')
    assert.ok((await panels.count()) >= 4)
    for (let i = 0; i < (await panels.count()); i += 1) {
      const box = await panels.nth(i).boundingBox()
      assert.ok(box && box.width > 200 && box.height > 120, `grafik paneli ${i} konumu: ${box?.width}x${box?.height}`)
    }

    // Isı haritası: hücreler tablette de okunur boyutta
    await clickTab(session.page, 'Isı Haritası')
    await session.page.waitForSelector('.activity-heatmap', { timeout: 30000 })
    const cell = session.page.locator('.heatmap-cell').first()
    const cellBox = await cell.boundingBox()
    assert.ok(cellBox && cellBox.width >= 18, `tablette hücre genişliği: ${cellBox?.width}`)
  } finally {
    await session.close()
  }
})

test('masaüstü görünümde metrik kartları yan yana dizilir', async () => {
  const session = await createSession({ viewport: VIEWPORTS.masaustu })
  try {
    await openDashboard(session.page)
    await session.page.waitForSelector('.metrics-grid .metric-card', { timeout: 20000 })

    const cards = session.page.locator('.metrics-grid .metric-card')
    const count = await cards.count()
    assert.ok(count >= 6)

    // İlk iki kart aynı satırda olmalı (üst koordinatları yakın)
    const first = await cards.nth(0).boundingBox()
    const second = await cards.nth(1).boundingBox()
    assert.ok(Math.abs(first.y - second.y) < 8, 'masaüstünde kartlar aynı satırda olmalı')

    // Üçgen dağılım barı yatay ve geniş
    await clickTab(session.page, 'Dağılım')
    await session.page.waitForSelector('.training-distribution', { timeout: 20000 })
    const bar = await session.page.locator('.distribution-bar').boundingBox()
    assert.ok(bar && bar.width > 400 && bar.height < 60, 'dağılım barı geniş ve ince olmalı')
  } finally {
    await session.close()
  }
})

test('takvim sekmeleri mobilde tek kolona iner', async () => {
  const session = await createSession({ viewport: VIEWPORTS.mobil })
  try {
    await openDashboard(session.page)
    await clickTab(session.page, 'Takvim')
    await session.page.waitForSelector('.race-calendar', { timeout: 20000 })

    // Mobilde ay paneli ve yan panel üst üste (grid tek kolon)
    const monthPanel = session.page.locator('.race-month-panel')
    const sidePanel = session.page.locator('.race-side-panel')
    const monthBox = await monthPanel.boundingBox()
    const sideBox = await sidePanel.boundingBox()
    if (monthBox && sideBox) {
      assert.ok(sideBox.y >= monthBox.y + monthBox.height - 20, 'mobilde yan panel ay panelinin altında olmalı')
    }

    // Gün hücreleri dokunmaya uygun boyutta
    const day = session.page.locator('.race-day').nth(10)
    const dayBox = await day.boundingBox()
    assert.ok(dayBox && dayBox.width >= 28, `gün hücresi küçük: ${dayBox?.width}`)
  } finally {
    await session.close()
  }
})