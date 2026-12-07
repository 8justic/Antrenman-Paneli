/**
 * Diyalog (modal) testleri: haftalık özet, hekim notu, ayarlar.
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import { createSession, openDashboard, wait } from './harness.mjs'

test('haftalık özet diyaloğu açılır ve alanları doğru gösterir', async () => {
  const session = await createSession()
  try {
    await openDashboard(session.page)

    await session.page.getByRole('button', { name: /Haftalık Özet/i }).first().click()
    await session.page.waitForSelector('.weekly-summary-dialog', { timeout: 15000 })

    // Başlık ve ipucu
    assert.match(await session.page.locator('.weekly-summary-dialog h2').innerText(), /Haftalık özet/i)
    assert.ok((await session.page.locator('.weekly-summary-hint').innerText()).length > 20)

    // Tarih alanları varsayılan dolu
    const dateInputs = session.page.locator('.weekly-summary-range-field input')
    assert.equal(await dateInputs.count(), 2, 'başlangıç ve bitiş tarihi beklenir')
    const startValue = await dateInputs.nth(0).inputValue()
    const endValue = await dateInputs.nth(1).inputValue()
    assert.match(startValue, /^\d{4}-\d{2}-\d{2}$/, `başlangıç tarihi: ${startValue}`)
    assert.match(endValue, /^\d{4}-\d{2}-\d{2}$/, `bitiş tarihi: ${endValue}`)

    // Dönem önizlemesi: tarih aralığı ve sayaçlar
    const preview = await session.page.locator('.weekly-summary-range-preview').innerText()
    assert.match(preview, /gün/)
    assert.match(preview, /etkinlik/)
    assert.match(preview, /wellness/)

    // Sporcu notu alanı
    const note = session.page.locator('#weekly-athlete-note')
    assert.equal(await note.inputValue(), '')
    await note.fill('Uzun koşu iyi geçti.')
    assert.equal(await note.inputValue(), 'Uzun koşu iyi geçti.')

    // Eylem butonları
    assert.equal(await session.page.locator('.weekly-summary-dialog-actions button', { hasText: 'Vazgeç' }).count(), 1)
    const printButton = session.page.locator('.weekly-summary-dialog-actions button', { hasText: /Raporu aç/i })
    assert.equal(await printButton.count(), 1)
    assert.equal(await printButton.isDisabled(), false, 'geçerli aralıkta rapor butonu aktif olmalı')
  } finally {
    await session.close()
  }
})

test('haftalık özet tarih aralığı değişince sayaçlar güncellenir', async () => {
  const session = await createSession()
  try {
    await openDashboard(session.page)
    await session.page.getByRole('button', { name: /Haftalık Özet/i }).first().click()
    await session.page.waitForSelector('.weekly-summary-dialog', { timeout: 15000 })

    const dateInputs = session.page.locator('.weekly-summary-range-field input')
    // Tek günlük aralık: bugün
    const today = await dateInputs.nth(1).inputValue()
    await dateInputs.nth(0).fill(today)
    await wait(400)

    const preview = await session.page.locator('.weekly-summary-range-preview').innerText()
    assert.match(preview, /1 gün/, `tek gün aralığı önizlemesi: ${preview}`)

    // "Bu hafta" ile sıfırlama
    await session.page.locator('.weekly-summary-range-reset').click()
    await wait(400)
    const resetPreview = await session.page.locator('.weekly-summary-range-preview').innerText()
    assert.match(resetPreview, /gün/)
  } finally {
    await session.close()
  }
})

test('geçersiz tarih aralığında rapor butonu devre dışı ve uyarı görünür', async () => {
  const session = await createSession()
  try {
    await openDashboard(session.page)
    await session.page.getByRole('button', { name: /Haftalık Özet/i }).first().click()
    await session.page.waitForSelector('.weekly-summary-dialog', { timeout: 15000 })

    const dateInputs = session.page.locator('.weekly-summary-range-field input')
    const today = await dateInputs.nth(1).inputValue()
    // Bitiş başlangıçtan önce
    await dateInputs.nth(0).fill('2030-01-10')
    await dateInputs.nth(1).fill('2030-01-01')
    await wait(400)

    const printButton = session.page.locator('.weekly-summary-dialog-actions button', { hasText: /Raporu aç/i })
    assert.equal(await printButton.isDisabled(), true, 'geçersiz aralıkta rapor butonu kapalı olmalı')
    const preview = await session.page.locator('.weekly-summary-range-preview').innerText()
    assert.match(preview, /geçerli|önce|sonra|aralık|hata/i, `uyarı metni: ${preview}`)
  } finally {
    await session.close()
  }
})

test('haftalık özet diyaloğu vazgeç ile kapanır', async () => {
  const session = await createSession()
  try {
    await openDashboard(session.page)
    await session.page.getByRole('button', { name: /Haftalık Özet/i }).first().click()
    await session.page.waitForSelector('.weekly-summary-dialog', { timeout: 15000 })

    await session.page.locator('.weekly-summary-dialog-actions button', { hasText: 'Vazgeç' }).click()
    await wait(600) // kapanış animasyonu
    assert.equal(await session.page.locator('.weekly-summary-dialog').count(), 0, 'diyalog kapanmalı')
  } finally {
    await session.close()
  }
})

test('spor hekimi notu diyaloğu açılır, içerik gösterir ve kapanır', async () => {
  const session = await createSession()
  try {
    await openDashboard(session.page)

    const trigger = session.page.locator('button.hekim-not-button')
    assert.equal(await trigger.count(), 1, 'hekim notu butonu beklenir')
    await trigger.click()

    await session.page.waitForSelector('.readiness-dialog-panel', { timeout: 15000 })

    // Diyalog başlığı ve roll attribute
    const panel = session.page.locator('.readiness-dialog-panel')
    assert.equal(await panel.getAttribute('role'), 'dialog')
    const content = await panel.innerText()
    assert.ok(content.length > 50, `diyalog içeriği çok kısa: ${content.length}`)
    assert.match(content, /TL|ATL|TSB|HRV|Uyku|Form|Yük|durum/i)

    // Esc ile kapatma
    await session.page.keyboard.press('Escape')
    await wait(600)
    assert.equal(await session.page.locator('.readiness-dialog-panel').count(), 0, 'Esc ile kapanmalı')
  } finally {
    await session.close()
  }
})

test('ayarlar diyaloğu açılır ve bağlantı bilgisini gösterir', async () => {
  const session = await createSession()
  try {
    await openDashboard(session.page)

    await session.page.getByRole('button', { name: /^Ayarlar$/i }).first().click()
    await session.page.waitForSelector('.settings-dialog', { timeout: 15000 })

    const content = await session.page.locator('.settings-dialog').innerText()
    assert.match(content, /Bağlantı|Sporcu|API|kaynak/i)

    // Modal kapat butonu
    const closeButtons = session.page.locator('.settings-dialog .modal-close')
    if ((await closeButtons.count()) > 0) {
      await closeButtons.first().click()
      await wait(600)
      assert.equal(await session.page.locator('.settings-dialog').count(), 0, 'ayarlar diyaloğu kapanmalı')
    }
  } finally {
    await session.close()
  }
})

test('diğer sekmelere geçerken açık diyalog kalmaz', async () => {
  const session = await createSession()
  try {
    await openDashboard(session.page)

    await session.page.getByRole('button', { name: /Haftalık Özet/i }).first().click()
    await session.page.waitForSelector('.weekly-summary-dialog', { timeout: 15000 })
    await session.page.keyboard.press('Escape')

    // Sekmeye geçiş diyaloğu engellememeli
    await session.page.locator('nav.tabs button').filter({ hasText: /Etkinlikler/i }).first().click()
    await wait(400)
    assert.ok(await session.page.locator('table, .record-table').count() > 0, 'etkinlik tablosu görünmeli')
  } finally {
    await session.close()
  }
})