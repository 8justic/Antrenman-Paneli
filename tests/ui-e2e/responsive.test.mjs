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

const ALL_TABS = [
  'Özet',
  'AI Koç',
  'Isı Haritası',
  'Yarış Tahminleri',
  'Akıllı Saat',
  'Dağılım',
  'Etkinlikler',
  'Ayakkabılar',
  'Fitness',
  'Wellness',
  'Yerel Dosyalar',
  'Haberler',
  'Takvim',
  'Hava durumu',
]

/**
 * Belge taşması + kırpılmış metin (kaydırılabilir ata içinde olmayan).
 * `label` yalnızca hata mesajlarında kullanılır.
 */
async function checkNoHorizontalOverflow(page, label) {
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement
    // Kırpılmış metin: kaydırılabilir ata içinde olmayan, taşan yaprak metin.
    const clipped = []
    let inspected = 0
    for (const el of document.querySelectorAll('body *')) {
      if (el.children.length > 0) continue
      const text = (el.textContent || '').trim()
      if (!text) continue
      inspected += 1
      if (el.scrollWidth <= el.clientWidth + 2) continue
      let parent = el.parentElement
      let insideScroller = false
      while (parent) {
        const ps = getComputedStyle(parent)
        if (/auto|scroll/.test(ps.overflowX)) { insideScroller = true; break }
        parent = parent.parentElement
      }
      if (!insideScroller) {
        const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''
        clipped.push(`${el.tagName.toLowerCase()}.${cls} ${el.scrollWidth}>${el.clientWidth}`)
      }
    }
    return {
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      clipped: clipped.slice(0, 5),
      clippedTotal: clipped.length,
      inspected,
    }
  })
  return { ...overflow, label }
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
    assert.ok(overflow.scrollWidth <= overflow.clientWidth + 2,
      `yatay taşma: scroll=${overflow.scrollWidth} client=${overflow.clientWidth} kırpılan=${JSON.stringify(overflow.clipped)}`)
    assert.deepEqual(overflow.clipped, [], `kırpılan metin: ${overflow.clipped.join(', ')}`)
  } finally {
    await session.close()
  }
})

test('mobil görünümde tüm sekmeler erişilebilir ve içerik sığar', async () => {
  const session = await createSession({ viewport: VIEWPORTS.mobil })
  try {
    await openDashboard(session.page)

    for (const label of ALL_TABS) {
      await clickTab(session.page, label)
      await wait(200)
      const overflow = await checkNoHorizontalOverflow(session.page, `mobil-${label}`)
      assert.ok(overflow.scrollWidth <= overflow.clientWidth + 1,
        `${label} sekmesinde yatay taşma: scroll=${overflow.scrollWidth} client=${overflow.clientWidth}`)
      assert.deepEqual(overflow.clipped, [],
        `${label} sekmesinde kırpılan metin: ${overflow.clipped.join(', ')}`)
    }
  } finally {
    await session.close()
  }
})

test('tablet görünümünde tüm sekmeler erişilebilir ve içerik sığar', async () => {
  const session = await createSession({ viewport: VIEWPORTS.tablet })
  try {
    await openDashboard(session.page)

    for (const label of ALL_TABS) {
      await clickTab(session.page, label)
      await wait(200)
      const overflow = await checkNoHorizontalOverflow(session.page, `tablet-${label}`)
      assert.ok(overflow.scrollWidth <= overflow.clientWidth + 1,
        `${label} sekmesinde tablet yatay taşma: scroll=${overflow.scrollWidth} client=${overflow.clientWidth}`)
      assert.deepEqual(overflow.clipped, [],
        `${label} sekmesinde tablet kırpılan metin: ${overflow.clipped.join(', ')}`)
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

test('mobilde kayıt listesi kart olarak basılır, tablo basılmaz', async () => {
  const session = await createSession({ viewport: VIEWPORTS.mobil })
  try {
    await openDashboard(session.page)
    for (const label of ['Etkinlikler', 'Fitness', 'Wellness']) {
      await clickTab(session.page, label)
      await session.page.waitForSelector('.record-cards .record-card', { timeout: 20000 })
      assert.equal(await session.page.locator('.record-table table').count(), 0,
        `${label}: mobilde tablo render edilmemeli`)
      const overflow = await checkNoHorizontalOverflow(session.page, `mobil-${label}`)
      assert.ok(overflow.scrollWidth <= overflow.clientWidth + 2,
        `${label}: yatay taşma scroll=${overflow.scrollWidth} client=${overflow.clientWidth}`)
      assert.deepEqual(overflow.clipped, [], `${label}: kırpılan metin: ${overflow.clipped.join(', ')}`)
    }
  } finally {
    await session.close()
  }
})

test('kart alanları etiketlidir: Fitness CTL/ATL/TSB, Wellness Dinlenik nabız', async () => {
  const session = await createSession({ viewport: VIEWPORTS.mobil })
  try {
    await openDashboard(session.page)

    // Fitness: ikinci sütun CTL etiketiyle görünmeli, etiketsiz sayı olmamalı
    await clickTab(session.page, 'Fitness')
    await session.page.waitForSelector('.record-card', { timeout: 20000 })
    const fitnessText = await session.page.locator('.record-card').first().innerText()
    for (const label of ['CTL', 'ATL', 'TSB']) {
      assert.ok(fitnessText.includes(label), `Fitness kartında "${label}" etiketi yok: ${fitnessText.slice(0, 160)}`)
    }
    const fitnessLabels = await session.page.locator('.record-card').first()
      .locator('.record-card-fields dt').allInnerTexts()
    assert.deepEqual(fitnessLabels.map(t => t.trim()), ['CTL', 'ATL', 'TSB', 'VO₂max'],
      `Fitness kartı alan etiketleri beklenmedik: ${fitnessLabels.join('|')}`)

    // Wellness: Dinlenik nabız etiketi görünmeli
    await clickTab(session.page, 'Wellness')
    await session.page.waitForSelector('.record-card', { timeout: 20000 })
    const wellnessText = await session.page.locator('.record-card').first().innerText()
    assert.ok(wellnessText.includes('Dinlenik nabız'),
      `Wellness kartında "Dinlenik nabız" etiketi yok: ${wellnessText.slice(0, 160)}`)

    // Her görünür alan değerinin bir <dt> etiketi olmalı
    const unlabeled = await session.page.evaluate(() => {
      const gaps = []
      for (const card of document.querySelectorAll('.record-card')) {
        const dds = [...card.querySelectorAll('.record-card-fields dd')]
        for (const dd of dds) {
          const holder = dd.closest('.record-card-field')
          const dt = holder?.querySelector('dt')
          if (!dt || !dt.textContent.trim()) gaps.push(dd.textContent.trim().slice(0, 20))
        }
      }
      return gaps.slice(0, 5)
    })
    assert.deepEqual(unlabeled, [], `etiketsiz alan değerleri: ${unlabeled.join(', ')}`)
  } finally {
    await session.close()
  }
})

test('masaüstünde tablo kalır, kart basılmaz', async () => {
  const session = await createSession({ viewport: VIEWPORTS.masaustu })
  try {
    await openDashboard(session.page)
    for (const label of ['Etkinlikler', 'Fitness', 'Wellness']) {
      await clickTab(session.page, label)
      await session.page.waitForSelector('.record-table table', { timeout: 20000 })
      assert.equal(await session.page.locator('.record-cards').count(), 0,
        `${label}: masaüstünde kart render edilmemeli`)
    }
  } finally {
    await session.close()
  }
})

test('kart modu uzun ada, eksik alana ve boş sonuca dayanır', async () => {
  const session = await createSession({ viewport: VIEWPORTS.mobil })
  try {
    await openDashboard(session.page)
    await clickTab(session.page, 'Etkinlikler')
    await session.page.waitForSelector('.record-card', { timeout: 20000 })

    // Eksik alan '—' olarak basılmalı, 'undefined'/'null' asla görünmemeli.
    // Somut kanıt: koşu olmayan bir kartın Pace alanı '—' olur (formatActivityPace).
    // NOT: Bu kontrol uzun metin enjeksiyonundan ÖNCE çalışmalı; enjeksiyon dd'leri bozar.
    const bodies = await session.page.locator('.record-card').allInnerTexts()
    const badCards = bodies.filter(text => /undefined|null/.test(text))
    assert.deepEqual(badCards.map(t => t.slice(0, 60)), [], 'kartta undefined/null var')
    const paceGaps = await session.page.evaluate(() => {
      const gaps = []
      for (const card of document.querySelectorAll('.record-card')) {
        const fields = [...card.querySelectorAll('.record-card-field')]
        const type = fields.find(f => f.querySelector('dt')?.textContent.trim() === 'Tür')
        const pace = fields.find(f => f.querySelector('dt')?.textContent.trim() === 'Pace')
        const typeText = type?.querySelector('dd')?.textContent.trim() || ''
        if (!/^Run$/i.test(typeText) && pace) gaps.push(pace.querySelector('dd')?.textContent.trim())
      }
      return gaps
    })
    assert.ok(paceGaps.length > 0, 'koşu dışı kart bulunamadı, eksik alan testi anlamsız')
    assert.deepEqual([...new Set(paceGaps)], ['—'],
      `koşu dışı Pace alanı '—' değil: ${paceGaps.join(', ')}`)

    // Boşluksuz uzun metin karttan taşmamalı (gerçek Strava adları böyle)
    const tight = await session.page.evaluate(() => {
      const noise = 'X'.repeat(80)
      const targets = [...document.querySelectorAll('.record-card-title, .record-card-fields dd')]
      targets.slice(0, 6).forEach(el => { el.textContent = noise })
      const doc = document.documentElement
      return {
        clipped: targets
          .filter(el => el.scrollWidth > el.clientWidth + 2)
          .map(el => `${el.className} ${el.scrollWidth}>${el.clientWidth}`),
        pageOverflow: doc.scrollWidth - doc.clientWidth,
        injected: targets.slice(0, 6).length,
      }
    })
    assert.ok(tight.injected > 0, 'uzun metin testi hiçbir hedef bulamadı')
    assert.deepEqual(tight.clipped, [], 'kart metni kırpıldı/taştı')
    assert.ok(tight.pageOverflow <= 2, `uzun metin belgeyi taşırdı: +${tight.pageOverflow}px`)

    // Ayrıntı açılınca da kart/belge taşmamalı (detailsFullWidth içeriği kart modunda
    // artık yatay kaydırıcı DIŞINDA render ediliyor).
    const summaries = session.page.locator('.record-card details summary')
    const count = Math.min(await summaries.count(), 3)
    for (let i = 0; i < count; i += 1) {
      await summaries.nth(i).click()
    }
    await wait(200)
    const expanded = await checkNoHorizontalOverflow(session.page, 'mobil-ayrinti-acik')
    assert.ok(expanded.scrollWidth <= expanded.clientWidth + 2,
      `ayrıntı açıkken taşma scroll=${expanded.scrollWidth} client=${expanded.clientWidth}`)
    assert.deepEqual(expanded.clipped, [],
      `ayrıntı açıkken kırpılan metin: ${expanded.clipped.join(', ')}`)

    // Arama eşleşmezse boş durum metni kalır, liste çökmez
    await session.page.locator('.record-search input').fill('yok-boyle-bir-kayit')
    await session.page.waitForSelector('.empty-state', { timeout: 10000 })
    assert.equal(await session.page.locator('.record-card').count(), 0)
  } finally {
    await session.close()
  }
})

test('639 ve 640 px arasında yalnızca bir düzen render edilir', async () => {
  const session = await createSession({ viewport: { width: 640, height: 900 } })
  try {
    await openDashboard(session.page)
    await clickTab(session.page, 'Fitness')
    await session.page.waitForSelector('.record-table table', { timeout: 20000 })

    await session.page.setViewportSize({ width: 390, height: 844 })
    await session.page.waitForSelector('.record-cards .record-card', { timeout: 20000 })
    assert.equal(await session.page.locator('.record-table table').count(), 0,
      'mobilde tablo hâlâ DOM’da')

    await session.page.setViewportSize({ width: 640, height: 900 })
    await session.page.waitForSelector('.record-table table', { timeout: 20000 })
    assert.equal(await session.page.locator('.record-cards').count(), 0,
      'masaüstünde kart listesi hâlâ DOM’da')
  } finally {
    await session.close()
  }
})

test('kart alan etiketleri gerçek metin, ayrıntılar klavyeyle açılır', async () => {
  const session = await createSession({ viewport: VIEWPORTS.mobil })
  try {
    await openDashboard(session.page)
    await clickTab(session.page, 'Etkinlikler')
    await session.page.waitForSelector('.record-card', { timeout: 20000 })

    const labels = await session.page.locator('.record-card').first()
      .locator('.record-card-fields dt').allInnerTexts()
    assert.ok(labels.length > 0, 'kartta alan etiketi yok')
    assert.ok(labels.every(text => text.trim().length > 0), 'kart etiketi boş')
    assert.equal(await session.page.locator('.record-card-fields dt[aria-hidden="true"]').count(), 0)

    await session.page.locator('.record-card details summary').first().focus()
    await session.page.keyboard.press('Enter')
    assert.equal(await session.page.locator('.record-card details[open]').count(), 1,
      'ayrıntılar klavyeyle açılmadı')
  } finally {
    await session.close()
  }
})

test('mobilde her sekme grubu tek satıra, başlık eylemleri tek satıra iner', async () => {
  const session = await createSession({ viewport: VIEWPORTS.mobil })
  try {
    await openDashboard(session.page)
    const measured = await session.page.evaluate(() => {
      // Ortalanmış flex çocuklarında yükseklik farklı olabilir → satır=dikey merkez
      const lineCount = container => new Set(
        [...container.children].map(child => {
          const rect = child.getBoundingClientRect()
          return Math.round(rect.top + rect.height / 2)
        }),
      ).size
      return {
        tabGroupLines: [...document.querySelectorAll('.tab-group-items')].map(lineCount),
        headerLines: lineCount(document.querySelector('.header-actions')),
        tabsHeight: Math.round(document.querySelector('nav.tabs').getBoundingClientRect().height),
        shortestTab: Math.min(...[...document.querySelectorAll('.tab-btn')]
          .map(btn => Math.round(btn.getBoundingClientRect().height))),
      }
    })
    assert.deepEqual(measured.tabGroupLines.filter(lines => lines > 1), [],
      `sekme grupları sarıyor: ${JSON.stringify(measured.tabGroupLines)}`)
    assert.ok(measured.headerLines <= 1, `başlık eylemleri ${measured.headerLines} satır`)
    assert.ok(measured.tabsHeight <= 170, `sekme çubuğu çok yüksek: ${measured.tabsHeight}px`)
    assert.ok(measured.shortestTab >= 44, `dokunma hedefi küçük: ${measured.shortestTab}px`)
  } finally {
    await session.close()
  }
})

test('yatay kayan sekme şeridindeki her sekme kaydırılarak görünür olur', async (t) => {
  const session = await createSession({ viewport: VIEWPORTS.mobil })
  try {
    await openDashboard(session.page)
    const result = await session.page.evaluate(async () => {
      const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
      const strips = [...document.querySelectorAll('.tab-group-items')]
      const clipped = []
      for (const strip of strips) {
        for (const tab of strip.querySelectorAll('.tab-btn')) {
          strip.scrollLeft = 0
          await frame()
          tab.scrollIntoView({ inline: 'center', block: 'nearest' })
          await frame()
          const stripBox = strip.getBoundingClientRect()
          const box = tab.getBoundingClientRect()
          const visible = box.left >= stripBox.left - 1 && box.right <= stripBox.right + 1
          if (!visible) clipped.push(tab.textContent.trim())
        }
      }
      // En çok taşan şeridin son sekmesini işaretleyip dışarıdan tıklayarak gel
      const widest = strips.reduce((a, b) =>
        (b.scrollWidth - b.clientWidth > a.scrollWidth - a.clientWidth ? b : a))
      const tabs = widest.querySelectorAll('.tab-btn')
      const target = tabs[tabs.length - 1]
      widest.scrollLeft = 0
      target.dataset.e2eScrollTarget = '1'
      return {
        clipped,
        scrollable: widest.scrollWidth > widest.clientWidth + 4,
        overflow: widest.scrollWidth - widest.clientWidth,
      }
    })
    assert.deepEqual(result.clipped, [], 'kaydırılarak görünür olmayan sekmeler: ' + result.clipped.join(', '))
    // 390px'te 9 sekmeli grup kesinlikle kaydırılabilir olmalı; skip bir gerilemeyi gizlerdi.
    assert.ok(result.scrollable,
      `sekme şeridi beklenmedik şekilde kaydırılamıyor (taşma ${result.overflow}px) — sekmeler sıkışmış olabilir`)
    const tab = session.page.locator('[data-e2e-scroll-target="1"]')
    await tab.click()
    assert.equal(await tab.getAttribute('aria-pressed'), 'true', 'kaydırılan sekme tıklanmadı')
  } finally {
    await session.close()
  }
})

test('320px genişlikte sekme çubuğu ve başlık taşmaz', async () => {
  const session = await createSession({ viewport: { width: 320, height: 700 } })
  try {
    await openDashboard(session.page)
    const overflow = await checkNoHorizontalOverflow(session.page, '320')
    assert.ok(overflow.scrollWidth <= overflow.clientWidth + 2,
      `320px yatay taşma: scroll=${overflow.scrollWidth} client=${overflow.clientWidth}`)
    assert.deepEqual(overflow.clipped, [], `320px kırpılan metin: ${overflow.clipped.join(', ')}`)

    // Dekoratif grup etiketi şeridi yutmasın: sekmeler için en az ~9rem kalsın
    const stripWidths = await session.page.evaluate(() =>
      [...document.querySelectorAll('.tab-group-items')].map(el => Math.round(el.getBoundingClientRect().width)))
    assert.ok(stripWidths.every(w => w >= 120),
      `320px'te sekme şeridi çok dar: ${stripWidths.join(', ')}px`)
  } finally {
    await session.close()
  }
})
