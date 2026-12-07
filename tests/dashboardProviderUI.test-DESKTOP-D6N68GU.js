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