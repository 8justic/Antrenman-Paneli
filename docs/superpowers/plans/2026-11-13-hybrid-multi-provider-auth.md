# Hibrit Çoklu Provider Kimlik Doğrulama ve Veri Birleştirme — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Strava OAuth, TrainingPeaks OAuth ve intervals.icu API key ile çoklu provider girişi; aktivite verilerini birleştirip mükerrer kayıtları önleyen deduplication; mevcut fitness/wellness pipeline'ını koruyan adapter tabanlı mimari.

**Architecture:** Adapter pattern ile her provider (Strava, TrainingPeaks, intervals.icu) normalize edilmiş aktivite formatına çevrilir; merkezi `merge.js` deduplication yapar; mevcut `loadModel`/`trainingAnalysis` pipeline'ı dokunulmadan adapter çıktısıyla beslenir. `safeStorage` tabanlı çoklu provider credential store.

**Tech Stack:** Node.js 20+, Vite 5, React 18, Express 5, Electron 45, `safeStorage` (DPAPI), Strava OAuth PKCE, TrainingPeaks OAuth 2.0, intervals.icu REST API. Yeni npm bağımlılığı yok (mevcut `fetch`, `crypto`, `url` kullanılır).

**Spec:** `docs/superpowers/specs/2026-11-13-hybrid-multi-provider-auth-design.md`

---

## Global Constraints

- Sürüm: `1.3.0` (package.json, uygulama başlığı, paket adları)
- Mevcut `loadModel`, `trainingAnalysis`, `buildLoadModel`, `buildReadinessSummary` **değiştirilmez** — adapter çıktısı bu pipeline'a beslenir
- `safeStorage` (DPAPI) ile şifreleme; Windows'ta mevcut, Linux/macOS'ta fallback uyarısı
- intervals.icu OAuth **yok** — mevcut API key/ID girişi korunur
- Strava `activity:read_all` scope üretimde featured app onayı gerektirir; MVP'de `read,activity:read` ile başlanır
- TrainingPeaks API v2 erişimi geliştirici onayı gerektirir; MVP'de Strava + intervals.icu ile çıkılabilir, TP sonradan eklenir
- Deduplication kuralları: external ID → tarih+mesafe+isim → tarih+süre+tip; provider önceliği strava > trainingpeaks > intervals
- Mevcut v1 credential format migration v2'ye otomatik; hata durumunda eski dosya korunur
- Yeni npm bağımlılığı eklenmez (mevcut `fetch`, `crypto`, `url`, `path` yeterli)

---

## Review Focus

1. **Credential sızıntısı:** Token/key düz metin loglanmamalı, UI'da maskelenmeli, `safeStorage` dışında yazılmamalı
2. **Deduplication bozulması:** Aynı aktivite iki provider'dan gelirse tek kayıt görünmeli; veri kaybı olmamalı (en zengin provider verisi kazanılmalı)
3. **Token refresh döngüsü:** Expired token → auto refresh → başarısızsa kullanıcıya "Yeniden bağla" uyarısı; sonsuz döngü olmamalı
4. **Provider değişimi UI tutarlılığı:** "Veri Kaynağı Değiştir" dropdown'ında sadece bağlı provider'lar görünmeli; aktif provider verisi panellerde anında yansımalı
5. **Migration v1→v2:** Mevcut intervals.icu kullanıcıları credentials kaybetmemeli; v1 format algılanıp v2'ye taşınmalı; hata durumunda eski dosya korunmalı

---

### Task 1: Multi-Provider Credential Store (`safeStorage` Genelleştirme)

**Files:**
- Create: `src/auth/store.js`
- Modify: `server/credentialStore.js` (mevcut `createCredentialStore` genellenir), `server/credentialEncryption.js` (safeStorage wrapper)
- Test: `tests/authStore.test.js`

**Interfaces:**
- Consumes: `server/credentialEncryption.js` (safeStorage encrypt/decrypt)
- Produces: `createMultiProviderStore({ filePath, legacyFilePath, encryption })` → `{ getAll, get(provider), set(provider, creds), delete(provider), getActive, setActive(provider), migrateV1ToV2, info }`

- [ ] **Step 1: Write the failing test**

```js
// tests/authStore.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { createMultiProviderStore } from '../src/auth/store.js'

test('creates empty multi-provider store', async () => {
  const store = createMultiProviderStore({ filePath: '/tmp/test-creds.json' })
  const info = await store.info()
  assert.deepEqual(info, { version: 2, providers: {}, activeProvider: null, lastSync: {} })
})

test('stores and retrieves Strava credentials with encryption', async () => {
  const store = createMultiProviderStore({ filePath: '/tmp/test-creds2.json' })
  await store.set('strava', { accessToken: 'strava_at', refreshToken: 'strava_rt', expiresAt: 1234567890, athleteId: '123' })
  const creds = await store.get('strava')
  assert.equal(creds.accessToken, 'strava_at')
  assert.equal(creds.athleteId, '123')
})

test('sets and gets active provider', async () => {
  const store = createMultiProviderStore({ filePath: '/tmp/test-creds3.json' })
  await store.set('strava', { accessToken: 'a', refreshToken: 'r', expiresAt: 1, athleteId: '1' })
  await store.set('intervals', { apiKey: 'key', athleteId: 'i1' })
  await store.setActive('strava')
  assert.equal((await store.info()).activeProvider, 'strava')
})

test('migrates v1 intervals credentials to v2 format', async () => {
  const store = createMultiProviderStore({ 
    filePath: '/tmp/test-migration.json',
    legacyFilePath: '/tmp/legacy-v1.json' // v1 format: { apiKey, athleteId, encrypted: true }
  })
  // v1 dosyası önceden yazılmış gibi simüle et
  const info = await store.info()
  assert.equal(info.providers.intervals?.athleteId, 'i123')
  assert.equal(info.activeProvider, 'intervals')
})

test('deletes a provider and clears active if it was active', async () => {
  const store = createMultiProviderStore({ filePath: '/tmp/test-delete.json' })
  await store.set('strava', { accessToken: 'a', refreshToken: 'r', expiresAt: 1, athleteId: '1' })
  await store.setActive('strava')
  await store.delete('strava')
  const info = await store.info()
  assert.equal(info.providers.strava, undefined)
  assert.equal(info.activeProvider, null)
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/authStore.test.js`
Expected: FAIL (module not found)

- [ ] **Step 3: Implement `src/auth/store.js`**

- `createMultiProviderStore({ filePath, legacyFilePath, encryption })` — `safeStorage` encrypt/decrypt kullanır
- v1 migration: `legacyFilePath` varsa v1 format (`{ apiKey, athleteId, encrypted, source }`) okur, v2 `providers.intervals` olarak yazar, `activeProvider: 'intervals'` ayarlar
- `set(provider, creds)` — provider objesini encrypt edip yazar
- `get(provider)` — decrypt edip döndürür
- `delete(provider)` — provider siler, active ise `activeProvider: null`
- `setActive(provider)` — active provider ayarlar
- `info()` — `{ version: 2, providers: {...}, activeProvider, lastSync }` döndürür (token'lar maskelenir)

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/authStore.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/auth/store.js tests/authStore.test.js
git commit -m "feat(auth): add multi-provider credential store with v1 migration"
```

---

### Task 2: Strava OAuth Provider Adapter

**Files:**
- Create: `src/auth/providers/strava.js`
- Test: `tests/stravaProvider.test.js`

**Interfaces:**
- Consumes: `src/auth/store.js` (token get/set), `crypto` (PKCE)
- Produces: `stravaProvider = { getAuthUrl(), handleCallback(code), refreshToken(), fetchActivities(after?), fetchActivity(id) }`

- [ ] **Step 1: Write the failing test**

```js
// tests/stravaProvider.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { createStravaProvider } from '../src/auth/providers/strava.js'

test('generates PKCE auth URL with correct params', () => {
  const provider = createStravaProvider({ clientId: '123', redirectUri: 'http://localhost:3000/callback' })
  const url = provider.getAuthUrl()
  assert.ok(url.includes('response_type=code'))
  assert.ok(url.includes('client_id=123'))
  assert.ok(url.includes('redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fcallback'))
  assert.ok(url.includes('scope=read,activity%3Aread'))
  assert.ok(url.includes('code_challenge='))
  assert.ok(url.includes('code_challenge_method=S256'))
})

test('handles callback and exchanges code for tokens', async () => {
  const provider = createStravaProvider({ clientId: '123', clientSecret: 'secret', redirectUri: 'http://localhost/callback' })
  // Mock fetch for token exchange
  global.fetch = async (url, opts) => {
    if (url.includes('/oauth/token')) {
      return new Response(JSON.stringify({
        access_token: 'strava_at',
        refresh_token: 'strava_rt',
        expires_in: 21600,
        athlete: { id: 12345 }
      }), { status: 200 })
    }
    throw new Error('Unexpected fetch')
  }
  const tokens = await provider.handleCallback('auth_code_123')
  assert.equal(tokens.accessToken, 'strava_at')
  assert.equal(tokens.athleteId, '12345')
})

test('refreshes expired access token', async () => {
  const provider = createStravaProvider({ clientId: '123', clientSecret: 'secret' })
  global.fetch = async (url) => {
    if (url.includes('/oauth/token')) {
      return new Response(JSON.stringify({ access_token: 'new_at', refresh_token: 'new_rt', expires_in: 21600 }), { status: 200 })
    }
    throw new Error('Unexpected')
  }
  const tokens = await provider.refreshToken('old_rt')
  assert.equal(tokens.accessToken, 'new_at')
})

test('fetches activities with pagination', async () => {
  const provider = createStravaProvider({ clientId: '123', clientSecret: 'secret' })
  global.fetch = async (url) => {
    if (url.includes('/athlete/activities')) {
      return new Response(JSON.stringify([{ id: 1, name: 'Run', type: 'Run', start_date_local: '2026-11-13T07:00:00Z', distance: 5000, moving_time: 1800, average_heartrate: 140 }]), { status: 200 })
    }
    throw new Error('Unexpected')
  }
  const activities = await provider.fetchActivities()
  assert.equal(activities.length, 1)
  assert.equal(activities[0].name, 'Run')
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/stravaProvider.test.js`
Expected: FAIL

- [ ] **Step 3: Implement `src/auth/providers/strava.js`**

- `createStravaProvider({ clientId, clientSecret, redirectUri, store })`
- PKCE: `crypto.randomBytes(32)` → `code_verifier`, SHA256 → `code_challenge` (S256)
- `getAuthUrl()` → `https://www.strava.com/oauth/authorize?...` (scope: `read,activity:read` MVP, prod: `activity:read_all`)
- `handleCallback(code)` → token exchange, `store.set('strava', {...})`, `{ accessToken, refreshToken, expiresAt, athleteId }` döndürür
- `refreshToken(refreshToken)` → yeni token alır, store günceller
- `fetchActivities(after?)` → `/athlete/activities?after=...&per_page=200` sayfalama, normalize formatta döndürür
- `fetchActivity(id)` → `/activities/{id}`

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/stravaProvider.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/auth/providers/strava.js tests/stravaProvider.test.js
git commit -m "feat(auth): add Strava OAuth provider with PKCE"
```

---

### Task 3: intervals.icu Provider Adapter (Mevcut Koddan Adapter)

**Files:**
- Create: `src/auth/providers/intervals.js`
- Test: `tests/intervalsProvider.test.js`

**Interfaces:**
- Consumes: `src/auth/store.js`, mevcut `src/services/intervalsApi.js` mantığı
- Produces: `intervalsProvider = { validateCredentials(apiKey, athleteId), fetchActivities(), fetchWellness(), fetchActivityAnalysis(id) }`

- [ ] **Step 1: Write the failing test**

```js
// tests/intervalsProvider.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { createIntervalsProvider } from '../src/auth/providers/intervals.js'

test('validates credentials via intervals.icu API', async () => {
  const provider = createIntervalsProvider({})
  global.fetch = async (url) => {
    if (url.includes('/athlete/i123')) return new Response(JSON.stringify({ name: 'Test Athlete' }), { status: 200 })
    throw new Error('Unexpected')
  }
  const result = await provider.validateCredentials('test_key', 'i123')
  assert.equal(result.athleteName, 'Test Athlete')
})

test('fetches activities and normalizes', async () => {
  const provider = createIntervalsProvider({})
  global.fetch = async (url) => {
    if (url.includes('/activities')) return new Response(JSON.stringify([{ id: 'i1', name: 'Run', type: 'Run', start_date_local: '2026-11-13T07:00:00Z', distance: 5000, moving_time: 1800 }]), { status: 200 })
    throw new Error('Unexpected')
  }
  const activities = await provider.fetchActivities()
  assert.equal(activities.length, 1)
  assert.equal(activities[0].provider, 'intervals')
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/intervalsProvider.test.js`
Expected: FAIL

- [ ] **Step 3: Implement `src/auth/providers/intervals.js`**

- Mevcut `server/createIntervalsClient`, `verifyIntervalsCredentials`, `fetchActivities` mantığını adapter'a taşır
- `validateCredentials(apiKey, athleteId)` → `/athlete/{id}` çağırır, `{ athleteName }` döndürür
- `fetchActivities(params?)` → `/athlete/{id}/activities` çağırır, normalize formatta `[]` döndürür
- `fetchWellness(params?)` → `/athlete/{id}/wellness` → normalize wellness format
- `fetchActivityAnalysis(id)` → `/activity/{id}/streams` + `/activity/{id}` → mevcut analiz payload

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/intervalsProvider.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/auth/providers/intervals.js tests/intervalsProvider.test.js
git commit -m "feat(auth): add intervals.icu provider adapter"
```

---

### Task 4: TrainingPeaks Provider Adapter (Stub / İleride)

**Files:**
- Create: `src/auth/providers/trainingpeaks.js`
- Test: `tests/trainingpeaksProvider.test.js`

**Interfaces:**
- Consumes: `src/auth/store.js`
- Produces: `tpProvider = { getAuthUrl(), handleCallback(code), refreshToken(), fetchWorkouts(), fetchWellness() }`

- [ ] **Step 1: Write the failing test**

```js
// tests/trainingpeaksProvider.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { createTPProvider } from '../src/auth/providers/trainingpeaks.js'

test('generates OAuth auth URL', () => {
  const provider = createTPProvider({ clientId: '123', redirectUri: 'http://localhost/callback' })
  const url = provider.getAuthUrl()
  assert.ok(url.includes('response_type=code'))
  assert.ok(url.includes('client_id=123'))
})

test('handles callback and exchanges code', async () => {
  const provider = createTPProvider({ clientId: '123', clientSecret: 'secret', redirectUri: 'http://localhost/callback' })
  global.fetch = async (url) => {
    if (url.includes('/oauth/token')) return new Response(JSON.stringify({ access_token: 'tp_at', refresh_token: 'tp_rt', expires_in: 3600 }), { status: 200 })
    throw new Error('Unexpected')
  }
  const tokens = await provider.handleCallback('code_123')
  assert.equal(tokens.accessToken, 'tp_at')
})
```

- [ ] **Step 2: Run test to verify it fails** → PASS (stub implementation)

- [ ] **Step 3: Implement `src/auth/providers/trainingpeaks.js`** — TP API v2 dokümantasyonuna göre OAuth + workout/wellness fetch; MVP'de stub, dokümantasyon netleşince doldurulur

- [ ] **Step 4: Commit**

```bash
git add src/auth/providers/trainingpeaks.js tests/trainingpeaksProvider.test.js
git commit -m "feat(auth): add TrainingPeaks OAuth provider (stub)"
```

---

### Task 5: Activity Normalize ve Merge (Deduplication)

**Files:**
- Create: `src/activities/normalize.js`
- Create: `src/activities/merge.js`
- Create: `src/activities/adapter/strava.js`
- Create: `src/activities/adapter/intervals.js`
- Create: `src/activities/adapter/trainingpeaks.js`
- Test: `tests/activityNormalize.test.js`, `tests/activityMerge.test.js`

**Interfaces:**
- Consumes: Provider adapter'ları raw response üretir
- Produces: 
  - `normalizeActivity(raw, provider)` → standard format
  - `mergeActivities(activities[])` → deduplicated `[]`

- [ ] **Step 1: Write the failing test**

```js
// tests/activityNormalize.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeStrava, normalizeIntervals } from '../src/activities/adapter/strava.js'

test('normalizes Strava activity to standard format', () => {
  const raw = { id: 123, name: 'Morning Run', type: 'Run', start_date_local: '2026-11-13T07:00:00+03:00', distance: 10000, moving_time: 3600, average_heartrate: 145, average_speed: 2.78 }
  const norm = normalizeStrava(raw)
  assert.equal(norm.id, 'strava_123')
  assert.equal(norm.externalId, '123')
  assert.equal(norm.provider, 'strava')
  assert.equal(norm.name, 'Morning Run')
  assert.equal(norm.distance, 10000)
  assert.equal(norm.movingTime, 3600)
  assert.equal(norm.averageHeartrate, 145)
})

test('normalizes intervals.icu activity', () => {
  const raw = { id: 'i123', name: 'Ride', type: 'Ride', start_date_local: '2026-11-13T08:00:00Z', distance: 30000, moving_time: 5400 }
  const norm = normalizeIntervals(raw)
  assert.equal(norm.id, 'intervals_i123')
  assert.equal(norm.provider, 'intervals')
})
```

```js
// tests/activityMerge.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { mergeActivities } from '../src/activities/merge.js'

test('merges same activity from Strava and intervals by external ID', () => {
  const activities = [
    { id: 'strava_1', externalId: '1', provider: 'strava', name: 'Run', distance: 10000, movingTime: 3600, averageHeartrate: 145 },
    { id: 'intervals_1', externalId: '1', provider: 'intervals', name: 'Run', distance: 10000, movingTime: 3600 }
  ]
  const merged = mergeActivities(activities)
  assert.equal(merged.length, 1)
  assert.equal(merged[0].provider, 'strava') // provider priority
  assert.equal(merged[0].averageHeartrate, 145) // strava verisi korunur
})

test('merges by date+distance+name when no external ID', () => {
  const activities = [
    { id: 'strava_2', externalId: '2', provider: 'strava', name: 'Morning Run', startDateLocal: '2026-11-13T07:00:00+03:00', distance: 5000, movingTime: 1800 },
    { id: 'intervals_2', externalId: '3', provider: 'intervals', name: 'Morning Run', startDateLocal: '2026-11-13T07:00:00Z', distance: 5000, movingTime: 1800 }
  ]
  const merged = mergeActivities(activities)
  assert.equal(merged.length, 1)
})

test('keeps separate activities when date+distance+name differ', () => {
  const activities = [
    { id: 'strava_1', provider: 'strava', name: 'Run', startDateLocal: '2026-11-13T07:00:00', distance: 5000, movingTime: 1800 },
    { id: 'intervals_1', provider: 'intervals', name: 'Ride', startDateLocal: '2026-11-13T07:00:00', distance: 20000, movingTime: 3600 }
  ]
  const merged = mergeActivities(activities)
  assert.equal(merged.length, 2)
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/activityNormalize.test.js tests/activityMerge.test.js`
Expected: FAIL

- [ ] **Step 3: Implement**

`src/activities/adapter/strava.js`: `normalizeStrava(raw)` → standard format
`src/activities/adapter/intervals.js`: `normalizeIntervals(raw)` → standard format
`src/activities/adapter/trainingpeaks.js`: `normalizeTP(raw)` → standard format (stub)
`src/activities/normalize.js`: `normalizeActivity(raw, provider)` → doğru adapter'ı çağırır
`src/activities/merge.js`: `mergeActivities(activities[])` → deduplication algoritması (external ID → date+distance+name → date+duration+type; provider priority strava > tp > intervals)

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/activityNormalize.test.js tests/activityMerge.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/activities/normalize.js src/activities/merge.js src/activities/adapter/*.js tests/activityNormalize.test.js tests/activityMerge.test.js
git commit -m "feat(activities): add normalize and merge (deduplication)"
```

---

### Task 6: Auth Index ve UI Entegrasyonu (Login, Provider Seçimi, Senkron)

**Files:**
- Create: `src/auth/index.js`
- Modify: `src/services/intervalsApi.js` (yeni multi-provider API), `src/components/Dashboard.jsx` (provider badge, dropdown, senkron butonu), `src/main.jsx` (auth state)
- Test: `tests/authIndex.test.js`

**Interfaces:**
- Consumes: `src/auth/store.js`, `src/auth/providers/*.js`, `src/activities/merge.js`, `src/activities/normalize.js`
- Produces: `authService = { login(provider), logout(provider), getActiveProvider(), setActiveProvider(), syncActiveProvider(), getActivities(), getWellness(), onAuthChange(cb) }`

- [ ] **Step 1: Write the failing test**

```js
// tests/authIndex.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { createAuthService } from '../src/auth/index.js'

test('login with Strava stores credentials and sets active', async () => {
  const store = { set: async () => {}, setActive: async () => {} }
  const stravaProvider = { getAuthUrl: () => 'url', handleCallback: async () => ({ accessToken: 'at', refreshToken: 'rt', expiresAt: 1, athleteId: '1' }) }
  const service = createAuthService({ store, providers: { strava: stravaProvider } })
  await service.handleCallback('strava', 'code123')
  assert.equal(service.getActiveProvider(), 'strava')
})

test('syncActiveProvider fetches and merges activities from all connected providers', async () => {
  const stravaProvider = { fetchActivities: async () => [{ id: 'strava_1', externalId: '1', provider: 'strava', name: 'Run', distance: 5000, movingTime: 1800 }] }
  const intervalsProvider = { fetchActivities: async () => [{ id: 'intervals_1', externalId: '1', provider: 'intervals', name: 'Run', distance: 5000, movingTime: 1800 }] }
  const store = { getAll: async () => ({ strava: {}, intervals: {} }), getActive: async () => 'strava' }
  const service = createAuthService({ store, providers: { strava: stravaProvider, intervals: intervalsProvider }, merge: (acts) => acts }) // merge mock
  const activities = await service.syncActiveProvider()
  assert.ok(Array.isArray(activities))
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/authIndex.test.js`
Expected: FAIL

- [ ] **Step 3: Implement `src/auth/index.js`**

- `createAuthService({ store, providers, merge, normalize })`
- `login(provider)` → provider `getAuthUrl()` → yeni pencere/redirect
- `handleCallback(provider, code)` → provider `handleCallback` → store.set + setActive
- `logout(provider)` → store.delete(provider)
- `setActiveProvider(name)` → store.setActive
- `syncActiveProvider()` → bağlı tüm provider'lar için `fetchActivities()` → `normalize` → `merge` → store.lastSync günceller
- `getActivities()` → merge edilmiş aktiviteleri döndürür (cache/lastSync varsa kullanır)
- `getWellness()` → intervals/TP bağlıysa wellness çeker
- `onAuthChange(cb)` — auth state değişikliklerinde callback tetikler (UI güncellemesi için)

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/authIndex.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/auth/index.js tests/authIndex.test.js
git commit -m "feat(auth): add auth service with multi-provider sync and merge"
```

---

### Task 7: UI Entegrasyonu — Dashboard Header, Provider Badge, Dropdown, Senkron Butonu

**Files:**
- Modify: `src/components/Dashboard.jsx`, `src/components/ProviderManager.jsx` (yeni), `src/components/LoginScreen.jsx` (yeni), `src/App.jsx` (auth state routing), `src/main.jsx` (auth provider)
- Test: `tests/dashboardProviderUI.test.js`

**Interfaces:**
- Consumes: `src/auth/index.js` (authService), `src/auth/store.js`
- Produces: UI bileşenleri

- [ ] **Step 1: Write the failing test**

```js
// tests/dashboardProviderUI.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'

test('Dashboard.jsx has provider badge and dropdown', async () => {
  const content = await fs.readFile('src/components/Dashboard.jsx', 'utf8')
  assert.ok(content.includes('ProviderBadge'))
  assert.ok(content.includes('ProviderDropdown'))
  assert.ok(content.includes('SyncButton'))
})

test('LoginScreen.jsx has three provider buttons', async () => {
  const content = await fs.readFile('src/components/LoginScreen.jsx', 'utf8')
  assert.ok(content.includes('Strava ile Bağlan'))
  assert.ok(content.includes('TrainingPeaks ile Bağlan'))
  assert.ok(content.includes('intervals.icu ile Bağlan'))
})

test('ProviderManager.jsx has connect/disconnect/resync', async () => {
  const content = await fs.readFile('src/components/ProviderManager.jsx', 'utf8')
  assert.ok(content.includes('Bağla'))
  assert.ok(content.includes('Bağlantıyı Kaldır'))
  assert.ok(content.includes('Senkronize Et'))
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/dashboardProviderUI.test.js`
Expected: FAIL

- [ ] **Step 3: Implement**

`src/components/LoginScreen.jsx` — 3 buton: Strava (OAuth), TP (OAuth), intervals.icu (API key form)
`src/components/ProviderBadge.jsx` — aktif provider ikon/renk + isim
`src/components/ProviderDropdown.jsx` — bağlı provider'lar listesi, "Veri Kaynağı Değiştir", aktif olanı işaretler
`src/components/SyncButton.jsx` — "Senkronize Et", loading state, son senkron zamanı, rate limit uyarısı
`src/components/ProviderManager.jsx` — modal: bağlı hesaplar listesi, "Bağla" (yeni provider), "Kaldır", "Yeniden Yetkilendir" (token refresh failed)
`src/App.jsx` — auth state context, login screen conditional render
`src/components/Dashboard.jsx` — header'a ProviderBadge + ProviderDropdown + SyncButton ekle; `authService.onAuthChange` ile re-render

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/dashboardProviderUI.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/LoginScreen.jsx src/components/ProviderBadge.jsx src/components/ProviderDropdown.jsx src/components/SyncButton.jsx src/components/ProviderManager.jsx src/App.jsx src/components/Dashboard.jsx tests/dashboardProviderUI.test.js
git commit -m "feat(ui): add multi-provider login, badge, dropdown, sync button"
```

---

### Task 8: intervals.icu API Client Güncellemesi (Multi-Provider Destekli)

**Files:**
- Modify: `src/services/intervalsApi.js` (yeni `getActivities()`, `getWellness()` multi-provider), `src/utils/offlineSnapshot.js` (shareable HTML'de authService kullanımı)
- Test: `tests/shareableApiMultiProvider.test.js`

**Interfaces:**
- Consumes: `src/auth/index.js` (authService)
- Produces: `getActivities(signal)`, `getWellness(signal)`, `getActivityAnalysis(id, signal)` — aktif provider'a göre doğru adapter'ı çağırır

- [ ] **Step 1: Write the failing test**

```js
// tests/shareableApiMultiProvider.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { getActivities, getWellness, getActivityAnalysis } from '../src/services/intervalsApi.js'

test('shareable mode uses intervals.icu directly with browser credentials', async () => {
  globalThis.window = { __SHAREABLE_DASHBOARD__: true }
  globalThis.fetch = async (url) => {
    if (url.includes('/athlete/i123')) return new Response(JSON.stringify({ name: 'Test' }), { status: 200 })
    if (url.includes('/activities')) return new Response(JSON.stringify([{ id: 'i1', name: 'Run' }]), { status: 200 })
    throw new Error('Unexpected')
  }
  const acts = await getActivities()
  assert.equal(acts.activities.length, 1)
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/shareableApiMultiProvider.test.js`
Expected: FAIL

- [ ] **Step 3: Implement `src/services/intervalsApi.js`**

- `getActivities(signal)` → `authService.getActivities()` kullanır (merge edilmiş)
- `getWellness(signal)` → `authService.getWellness()` (intervals/TP bağlıysa)
- `getActivityAnalysis(id, signal)` → aktif provider intervals/TP ise o adapter, Strava ise yerel analiz (veya Strava'da analiz yoksa boş)
- Shareable mode: `window.__SHAREABLE_DASHBOARD__` true ise intervals.icu direkt API (mevcut mantık korunur)

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/shareableApiMultiProvider.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/services/intervalsApi.js tests/shareableApiMultiProvider.test.js
git commit -m "feat(api): update intervalsApi for multi-provider auth"
```

---

### Task 9: Migration v1→v2 ve Test Entegrasyonu

**Files:**
- Modify: `src/main.jsx` (migration çağrısı), `server/index.js` (credential store v2), `package.json` (version 1.3.0)
- Test: `tests/migration.test.js`, `tests/integration.test.js`

**Interfaces:**
- Consumes: Tüm önceki task'ler
- Produces: Çalışan v1→v2 migration, tam entegrasyon testleri

- [ ] **Step 1: Write the failing test**

```js
// tests/migration.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { createMultiProviderStore } from '../src/auth/store.js'
import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'

test('v1 credentials migrated to v2 on first load', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'migration-'))
  const v1Path = path.join(tmpDir, 'v1-creds.json')
  const v2Path = path.join(tmpDir, 'v2-creds.json')
  await fs.writeFile(v1Path, JSON.stringify({ apiKey: 'test_key', athleteId: 'i123', encrypted: true, source: 'file' }), 'utf8')
  
  const store = createMultiProviderStore({ filePath: v2Path, legacyFilePath: v1Path })
  const info = await store.info()
  
  assert.equal(info.providers.intervals?.athleteId, 'i123')
  assert.equal(info.activeProvider, 'intervals')
  assert.equal(info.version, 2)
  
  await fs.rm(tmpDir, { recursive: true })
})
```

```js
// tests/integration.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { createAuthService } from '../src/auth/index.js'
import { createMultiProviderStore } from '../src/auth/store.js'

test('full flow: login strava -> sync -> merge with intervals -> getActivities', async () => {
  const store = createMultiProviderStore({ filePath: '/tmp/integration-test.json' })
  // Mock providers
  const stravaProvider = {
    getAuthUrl: () => 'url',
    handleCallback: async () => ({ accessToken: 'at', refreshToken: 'rt', expiresAt: Date.now() + 3600000, athleteId: '123' }),
    fetchActivities: async () => [{ id: 'strava_1', externalId: '1', provider: 'strava', name: 'Run', distance: 5000, movingTime: 1800, averageHeartrate: 145 }]
  }
  const intervalsProvider = {
    fetchActivities: async () => [{ id: 'intervals_1', externalId: '1', provider: 'intervals', name: 'Run', distance: 5000, movingTime: 1800 }]
  }
  
  const service = createAuthService({ 
    store, 
    providers: { strava: stravaProvider, intervals: intervalsProvider },
    merge: (acts) => acts, // mergeActivities import edilecek
    normalize: (raw, p) => raw
  })
  
  await service.handleCallback('strava', 'code123')
  const activities = await service.syncActiveProvider()
  
  assert.ok(activities.length >= 1)
  // merged: strava + intervals aynı externalId -> 1 kayıt
  const merged = activities.find(a => a.externalId === '1')
  assert.ok(merged)
  assert.equal(merged.provider, 'strava') // priority
  assert.equal(merged.averageHeartrate, 145) // strava verisi
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/migration.test.js tests/integration.test.js`
Expected: FAIL

- [ ] **Step 3: Implement**

- `src/main.jsx` başlangıçta `store.migrateV1ToV2()` çağırır
- `server/index.js` credential store v2 kullanacak şekilde güncellenir
- `package.json` version `1.3.0`

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/migration.test.js tests/integration.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/main.jsx server/index.js package.json tests/migration.test.js tests/integration.test.js
git commit -m "feat: v1->v2 migration, version 1.3.0, full integration"
```

---

### Task 10: Test Süiti ve Build Doğrulama

**Files:** (sadece çalıştırma)

- [ ] **Step 1: Run all tests**

```bash
npm run test:analysis
npm run test:security
npm run test:management
npm run test:desktop
node --test tests/authStore.test.js tests/stravaProvider.test.js tests/intervalsProvider.test.js tests/trainingpeaksProvider.test.js tests/activityNormalize.test.js tests/activityMerge.test.js tests/authIndex.test.js tests/migration.test.js tests/integration.test.js
```

Expected: All PASS

- [ ] **Step 2: Build**

```bash
npm run build
```

Expected: Build succeeds, dist/ generated

- [ ] **Step 3: Electron smoke test**

```bash
npm run desktop:smoke
```

Expected: Exit code 0, smoke test JSON output healthy

- [ ] **Step 4: Manual verification checklist**

- [ ] Strava OAuth flow: "Strava ile Bağlan" → Strava onay → panelde aktiviteler görünür
- [ ] intervals.icu API key girişi: mevcut akış çalışır, v1→v2 migration olur
- [ ] Çoklu provider: Strava + intervals.icu bağlı → "Veri Kaynağı Değiştir" dropdown → panel anında değişir
- [ ] Deduplication: Aynı koşu Strava ve intervals.icu'dan gelirse tek kayıt, Strava verisi (HR) korunur
- [ ] Senkronize Et: rate limit handling, progress, son senkron zamanı güncellenir
- [ ] Token refresh: expired token → auto refresh → başarısızsa "Yeniden bağla" uyarısı
- [ ] Shareable HTML: intervals.icu API key ile çalışır, Strava/TP butonları görünmez
- [ ] v1 migration: Eski intervals.icu kullanıcısı açar → credentials taşınır, Strava/TP butonları görünür

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore: 1.3.0 release verified — multi-provider auth, deduplication, migration"
```

---

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-11-13-hybrid-multi-provider-auth.md`. Please review the plan. Does it capture what you want?

If approved, I recommend **Subagent-driven** execution because:
- 10 tasks with clear interface contracts
- Auth providers (Strava, intervals, TP) independent — parallelizable
- Adapter/merge logic isolated — can be reviewed separately
- UI integration depends on auth service — natural sequence
- Migration is breaking change for existing users — deserves independent review