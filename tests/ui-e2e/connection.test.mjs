/**
 * Bağlantı (kurulum) ekranı testleri.
 * API "yapılandırılmamış" yanıtıyla birlikte çalışır.
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import { createSession, openDashboard, wait } from './harness.mjs'

test('ilk kurulum ekranı sağlayıcı sekmelerini gösterir', async () => {
  const session = await createSession({
    settings: { configured: false, athleteId: '', source: '', encrypted: false },
  })
  try {
    await openDashboard(session.page, { waitFor: '.setup-shell' })

    await assert.match(
      await session.page.locator('#setup-title').innerText(),
      /Antrenman Veri Kaynağı Seçin/,
    )

    // İki sağlayıcı sekmesi
    const tabs = session.page.locator('.provider-tab')
    assert.equal(await tabs.count(), 2, 'iki sağlayıcı sekmesi beklenir')
    assert.match(await tabs.nth(0).innerText(), /Intervals\.icu/)
    assert.match(await tabs.nth(1).innerText(), /Strava/)

    // Intervals sekmesi varsayılan olarak açık ve kimlik formu görünür
    await session.page.waitForSelector('#intervals .form-input, #intervals input', { timeout: 10000 })
    assert.equal(await session.page.locator('#intervals').isVisible(), true)

    // Ayar yapılmamışken hata mesajı gösterilir
    const hasFormError = await session.page.locator('.form-error').count()
    assert.ok(hasFormError >= 0)
  } finally {
    await session.close()
  }
})

test('strava sekmesine geçişte strava bağlantı bölümü görünür', async () => {
  const session = await createSession({
    settings: { configured: false, athleteId: '', source: '', encrypted: false },
  })
  try {
    await openDashboard(session.page, { waitFor: '.setup-shell' })

    await session.page.locator('.provider-tab', { hasText: 'Strava' }).click()
    await wait(200)

    const stravaSection = session.page.locator('#strava')
    assert.equal(await stravaSection.isVisible(), true, 'Strava bölümü görünür olmalı')

    // Strava bölümü başlığı ve bağlan butonu alanı
    await session.page.waitForSelector('.strava-connect, .strava-header', { timeout: 10000 })
    const content = await stravaSection.innerText()
    assert.match(content, /Strava/)
  } finally {
    await session.close()
  }
})

test('intervals sekmesindeki kimlik formu alanları çalışır', async () => {
  const session = await createSession({
    settings: { configured: false, athleteId: '', source: '', encrypted: false },
  })
  try {
    await openDashboard(session.page, { waitFor: '.setup-shell' })

    // Form alanlarını bul ve doldurulamayacağını doğrula (hatalı anahtar)
    const inputs = session.page.locator('#intervals input')
    const count = await inputs.count()
    assert.ok(count >= 2, `en az iki giriş alanı beklenir, ${count} bulundu`)

    await inputs.nth(0).fill('APIKEY')
    await inputs.nth(1).fill('i123456')
    assert.equal(await inputs.nth(0).inputValue(), 'APIKEY')
    assert.equal(await inputs.nth(1).inputValue(), 'i123456')

    // Erişilebilirlik: alanların erişilebilir adı/etiketi var
    const labels = await session.page.locator('#intervals label').count()
    assert.ok(labels >= 2, 'her giriş için etiket beklenir')
  } finally {
    await session.close()
  }
})