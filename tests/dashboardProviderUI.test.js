import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'

test('LoginScreen.jsx has three provider buttons', async () => {
  const content = await fs.readFile('src/components/LoginScreen.jsx', 'utf8')
  assert.ok(content.includes('Strava ile Bağlan'))
  assert.ok(content.includes('TrainingPeaks ile Bağlan'))
  assert.ok(content.includes('intervals.icu ile Bağlan'))
})

test('ProviderBadge.jsx shows active provider', async () => {
  const content = await fs.readFile('src/components/ProviderBadge.jsx', 'utf8')
  assert.ok(content.includes('ProviderBadge'))
})

test('ProviderDropdown.jsx has switch provider option', async () => {
  const content = await fs.readFile('src/components/ProviderDropdown.jsx', 'utf8')
  assert.ok(content.includes('Veri Kaynağı Değiştir'))
  assert.ok(content.includes('strava'))
  assert.ok(content.includes('intervals'))
})

test('SyncButton.jsx has sync functionality', async () => {
  const content = await fs.readFile('src/components/SyncButton.jsx', 'utf8')
  assert.ok(content.includes('Senkronize Et'))
  assert.ok(content.includes('isSyncing'))
  assert.ok(content.includes('syncing'))
})

test('ProviderManager.jsx has connect/disconnect/resync', async () => {
  const content = await fs.readFile('src/components/ProviderManager.jsx', 'utf8')
  assert.ok(content.includes('Bağla'))
  assert.ok(content.includes('Bağlantıyı Kaldır'))
  assert.ok(content.includes('Senkronize Et'))
})

test('Dashboard.jsx integrates provider UI components', async () => {
  const content = await fs.readFile('src/components/Dashboard.jsx', 'utf8')
  assert.ok(content.includes('ProviderBadge'))
  assert.ok(content.includes('ProviderDropdown'))
  assert.ok(content.includes('SyncButton'))
})

test('ShoesView distinguishes an unconfigured Strava app from a disconnected account', async () => {
  const content = await fs.readFile('src/components/ShoesView.jsx', 'utf8')
  assert.ok(content.includes('isStravaConfigured'), 'ShoesView must check Strava app configuration')
  assert.ok(content.includes("'unconfigured'"), 'ShoesView must have an unconfigured state')
  assert.ok(content.includes('STRAVA_CLIENT_ID'), 'guidance must name the required env var')
  assert.ok(content.includes('STRAVA_CLIENT_SECRET'))
})

test('ShoesView shows a RunRepeat photo and review link for each shoe', async () => {
  const view = await fs.readFile('src/components/ShoesView.jsx', 'utf8')
  assert.ok(view.includes('getRunRepeatShoeInfo'), 'ShoesView must fetch RunRepeat info')
  assert.ok(view.includes('shoe-photo'), 'ShoesView must render the shoe photo')
  assert.ok(view.includes('İncelemeyi aç'), 'ShoesView must link to the review')
  assert.ok(view.includes('/100'), 'ShoesView must show the expert score')
  const css = await fs.readFile('src/App.css', 'utf8')
  assert.ok(css.includes('.shoe-photo'), 'App.css must style the shoe photo')
  assert.ok(css.includes('.shoe-review-desc'), 'App.css must style the review summary')
})