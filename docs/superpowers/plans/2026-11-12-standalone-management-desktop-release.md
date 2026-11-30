# Bağımsız Yönetim Paneli ve 1.2.0 Masaüstü Sürümü — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dashboard'tan yönetim panelini tamamen ayırıp bağımsız HTML yapmak, Lab'dan güç bölümünü kaldırmak, kök projeyi Electron + electron-builder ile Windows Setup/portable EXE olarak paketlemek ve 1.2.0 çıktılarını `Antrenman-Paneli-Son-Surumler` klasörüne eklemek.

**Architecture:** Mevcut monolotik `server/index.js` iki parçaya ayrılır: `server/app.js` (Express factory, `createDashboardApp`) ve `server/start.js` (HTTP sunucu başlatma). Electron ana süreci `server/start.js` ile rastgele portta loopback-only sunucu başlatır, `dist` klasörünü sunar, `x-app-token` tabanlı kimlik doğrulaması yapar. Yönetim paneli `management/yonetim.html` kaynak dosyasından derleme bağımsız tek HTML olarak `Yonetim-Paneli.html` adıyla yayınlanır. Lab analiz motoru güç/FTP/watts mantığını tamamen çıkarır; sunucu ve istemci `watts` stream'i istemez. Paylaşılabilir HTML `scripts/build-shareable.mjs` ile `dist`'ten üretilir. Kılavuz PDF'i sade Markdown parser + Edge headless ile basılır. Yayın birleştirme `scripts/prepare-release.mjs` ile yapılır.

**Tech Stack:** Node.js 20+, Vite 5, React 18, Express 5, Electron 45.2.2, electron-builder 26.18.0, AES-256-GCM (mevcut) → Electron `safeStorage` (DPAPI) geçişi. Yeni npm bağımlılığı yok.

**Spec:** `docs/superpowers/specs/2026-11-12-standalone-management-desktop-release-design.md`

---

## Global Constraints

- Sürüm: `1.2.0` (package.json, uygulama başlığı, paket adları, kılavuz)
- Yönetim paneli kaynak: `management/yonetim.html`; yayın kopyası: `Yonetim-Paneli.html`
- `public/yonetim.html` taşındıktan sonra silinir; build çıktısında `dist/yonetim.html` olmamalı
- Lab çıktısında `available.power`, `zones.power`, `peaks.watts` yok; sunucu/istemci `watts` stream'i istemez
- Electron `safeStorage` (DPAPI) kullanılır; mevcut `credential.key` + AES-256-GCM deposu **yerine** geçer; mevcut kullanıcılar kimlikleri yeniden girer
- Paylaşılabilir HTML `scripts/build-shareable.mjs` (Node betiği) ile üretilir
- Kılavuz PDF: Sade Markdown→HTML parser + Edge `--headless=new --print-to-pdf`
- Yayın klasörü: `Antrenman-Paneli-Son-Surumler/` — 1.1.0 dosyaları korunur, 1.2.0 dosyaları üzerine yazılır
- `release-build/` electron-builder çıktısı; `.gitignore`'a eklenir
- Test komutları: `npm run test:analysis`, `npm run test:security`, `npm run test:management`, `npm run test:all`
- Masaüstü duman testi: `npm run desktop:smoke` ve paketlenmiş `Antrenman Paneli.exe --smoke-test`
- Yeni npm bağımlılığı eklenmez (markdown-it, asar CLI vb. script içinde `require` edilmez; `@electron/asar` sadece doğrulamada `npx` ile çalıştırılır)

---

## Review Focus

1. **Yönetim paneli sızıntısı:** Dashboard/EXE içinde `yonetim.html` veya `management/` bulunmamalı; smoke test ve asar listeleme bunu doğrular.
2. **Lab güç sızıntısı:** Analiz yanıtında `power`/`watts` alanı olmamalı; sunucu upstream'e `watts` istememeli; paylaşılabilir mod da istememeli.
3. **Kimlik geçişi:** `safeStorage` ile şifreleme değiştiği için eski `credentials.json` açılmamalı; yeni kimlik girişi istenmeli; hata mesajı açık olmalı.
4. **Paylaşılabilir HTML temizliği:** Çıktıda `fitness-dashboard-yonetim-v1`, `<athlete-name>`, `<athlete-id>`, API anahtarı, harici script/link, yönetim bağlantısı olmamalı.
5. **Yayın klasörü bütünlüğü:** 1.1.0 dosyaları silinmemeli; 1.2.0 dosyaları eksiksiz olmalı; `.env`/`credentials.json`/`credential.key` sızmamalı.

---

### Task 1: Yönetim paneli kaynak dosyasını taşı ve temizle

**Files:**
- Create: `management/yonetim.html`
- Delete: `public/yonetim.html`
- Modify: `.gitignore` (management/ eklenirse izlenir, public/ zaten yok)

**Interfaces:**
- Produces: `management/yonetim.html` — bağımsız, çevrimdışı çalışan, `localStorage` anahtarı `fitness-dashboard-yonetim-v1`, 8 hafta/40 görev, yazdırma/sıfırlama, dashboard bağlantısı yok, harici kaynak yok.

- [ ] **Step 1: Write the failing test** — `tests/managementPanel.test.js`

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'

const filePath = path.resolve('management/yonetim.html')

test('management panel source exists at management/yonetim.html', async () => {
  const content = await fs.readFile(filePath, 'utf8')
  assert.ok(content.length > 10000)
})

test('public/yonetim.html does not exist', async () => {
  const publicPath = path.resolve('public/yonetim.html')
  try {
    await fs.access(publicPath)
    assert.fail('public/yonetim.html should not exist')
  } catch (e) {
    assert.equal(e.code, 'ENOENT')
  }
})

test('panel has no external resources and no dashboard link', async () => {
  const content = await fs.readFile(filePath, 'utf8')
  assert.equal(content.includes('href="'), false)  // sadece butonlarda olabilir, dashboard linki yok
  assert.equal(content.includes('/dashboard'), false)
  assert.equal(content.includes('/lab'), false)
  assert.equal(content.includes('fetch('), false)
  assert.equal(content.includes('XMLHttpRequest'), false)
  assert.ok(content.includes('fitness-dashboard-yonetim-v1'))
})

test('panel has 8 weeks and 40 tasks', async () => {
  const content = await fs.readFile(filePath, 'utf8')
  const weekMatches = content.match(/id="w\d"/g) || []
  assert.equal(weekMatches.length, 8)
  const taskMatches = content.match(/id="w\d-t\d"/g) || []
  assert.equal(taskMatches.length, 40)
})

test('panel has print and reset buttons', async () => {
  const content = await fs.readFile(filePath, 'utf8')
  assert.ok(content.includes('id="print-button"'))
  assert.ok(content.includes('id="reset-button"'))
})

test('panel does not reference power/watts in task text', async () => {
  const content = await fs.readFile(filePath, 'utf8')
  // Yönetim panelinin kendi görev metinlerinde güç/FTP/watts geçmemeli
  const lower = content.toLowerCase()
  assert.equal(lower.includes('güç bölgeleri'), false)
  assert.equal(lower.includes('ftp'), false)
  assert.equal(lower.includes('watts'), false)
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm run test:management
```
Expected: FAIL (dosya yok, test dosyası yok)

- [ ] **Step 3: Implement**

- `public/yonetim.html` → `management/yonetim.html` kopyala
- İçerikte şu değişiklikleri yap:
  - Başlık: "8 Haftalık Yönetim Planı — Fitness Dashboard 1.2.0"
  - Üstteki `← Panele dön` linkini kaldır; yerine `<p class="standalone-note">Bağımsız dosya — bu panel dashboard'dan ayrı açılır.</p>` ekle
  - Hafta 3 görev 4 (derleme kontrolü): `dist/yonetim.html` yerine `dist/index.html` ve asset'ler; yönetim paneli `dist` dışında olduğunu kontrol et
  - Hafta 6 görev 2: "Eksik güç/FTP senaryosu" → "Lab güç bölümü kaldırıldı ve watts isteği yapılmadığını doğrula"
  - Hafta 7 görev 4: Paketleme görevi Setup, portable, paylaşılabilir HTML ve ayrı `Yonetim-Paneli.html` çıktısını kapsar
  - Hafta 8 görev 2: Sürüm 1.2.0, ayrı yönetim dosyası, kılavuz/PDF güncellemesi
- `public/yonetim.html` sil
- `.gitignore` kontrol: `management/` izlenmeli (zaten `public/` yok)

- [ ] **Step 4: Run test to verify it passes**

```bash
npm run test:management
```
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add management/yonetim.html tests/managementPanel.test.js .gitignore
git rm public/yonetim.html
git commit -m "feat: move management panel to management/yonetim.html, remove from public/"
```

---

### Task 2: Dashboard başlığından Yönetim bağlantısını ve Lab güç referanslarını kaldır

**Files:**
- Modify: `src/components/Dashboard.jsx:189-196`
- Modify: `src/lab/LabApp.jsx` (AVAILABILITY, ZoneCard, PeakTable, metinler)
- Modify: `README.md` (Lab ve Yönetim açıklamaları)
- Modify: `KULLANIM-KILAVUZU.md` (Lab ve Yönetim açıklamaları)

**Interfaces:**
- Consumes: Task 1'in `management/yonetim.html` taşındığı bilgisini
- Produces: Dashboard header'da `shareableMode` false iken sadece Lab linki (flag kontrollü); Yönetim linki yok. Lab UI'da güç kartı/sütunu yok.

- [ ] **Step 1: Write the failing test** — `tests/dashboardHeader.test.js` (yeni)

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'

test('Dashboard.jsx has no management link', async () => {
  const content = await fs.readFile(path.resolve('src/components/Dashboard.jsx'), 'utf8')
  assert.equal(content.includes('/yonetim.html'), false)
  assert.equal(content.includes('Yönetim'), false)
  // Lab linki VITE_LAB_MODE flag'li kalmalı
  assert.ok(content.includes('VITE_LAB_MODE'))
  assert.ok(content.includes('/lab'))
})

test('LabApp.jsx has no power references', async () => {
  const content = await fs.readFile(path.resolve('src/lab/LabApp.jsx'), 'utf8')
  // AVAILABILITY'de power yok
  assert.equal(content.includes("key: 'power'"), false)
  assert.equal(content.includes('label: \'Güç\'"), false)
  // ZoneCard güç çağrısı yok
  assert.equal(content.includes('title="Güç bölgeleri"'), false)
  assert.equal(content.includes('zones?.power'), false)
  assert.equal(content.includes('available?.power'), false)
  // PeakTable güç sütunu yok
  assert.equal(content.includes('<th scope="col">Güç</th>'), false)
  assert.equal(content.includes("findPeak(peaks, 'watts'"), false)
  assert.equal(content.includes('formatMetric(power?.value'), false)
  // Metinler güncellenmiş
  assert.ok(content.includes('nabız bölgeleri, zirve değerler ve kilometre split'))
  assert.equal(content.includes('nabız/güç bölgeleri'), false)
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
node --test tests/dashboardHeader.test.js
```
Expected: FAIL

- [ ] **Step 3: Implement**

`src/components/Dashboard.jsx`:
- Satır 189-196 arası: `!shareableMode && (` bloğundan Yönetim `<a>` tamamen kaldır; sadece Lab linki kalsın (zaten flag kontrollü).

`src/lab/LabApp.jsx`:
- `AVAILABILITY` dizisinden `{ key: 'power', label: 'Güç' }` çıkar
- `<ZoneCard title="Güç bölgeleri" ... />` bloğunu (satır 205-212) sil
- `PeakTable` içinde `findPeak(peaks, 'watts', duration)` ve güç sütunu (`<th>Güç</th>`, `<td>{formatMetric(power?.value, 'W')}</td>`) sil
- Satır 160: "nabız/güç bölgeleri" → "nabız bölgeleri"
- Diğer güç referansları (açıklama metinleri, boş durum mesajları) temizle

`README.md`:
- Satır 14: "nabız/güç bölgeleri" → "nabız bölgeleri"
- Satır 68: "nabız ve güç bölgelerini" → "nabız bölgelerini"
- Satır 72-74: Yönetim paneli `/yonetim.html` bağımsız dosya olarak anlatılır; dashboard'da bağlantısı olmadığı yazılır

`KULLANIM-KILAVUZU.md`:
- Satır 49: "nabız/güç bölgeleri" → "nabız bölgeleri"
- Satır 50: Yönetim paneli dashboard'dan ayrı açıldığı, pakette dashboard'a bağlantısı olmadığı yazılır

- [ ] **Step 4: Run test to verify it passes**

```bash
node --test tests/dashboardHeader.test.js
```
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/Dashboard.jsx src/lab/LabApp.jsx README.md KULLANIM-KILAVUZU.md tests/dashboardHeader.test.js
git commit -m "feat: remove management link from dashboard header, strip power from Lab UI and docs"
```

---

### Task 3: Analiz motorundan güç/FTP/watts mantığını kaldır

**Files:**
- Modify: `src/utils/activityAnalysis.js`
- Modify: `server/index.js` (stream isteği)
- Modify: `server/app.js` (stream isteği — Dasboard1'deki ve kökteki aynı mantık)
- Modify: `src/services/intervalsApi.js` (paylaşılabilir mod stream isteği)

**Interfaces:**
- Consumes: Task 2'nin Lab UI güncellemesi
- Produces: `buildActivityAnalysis` çıktısında `available.power`, `zones.power`, `peaks.watts` yok; sunucu/istemci Intervals.icu'dan `watts` istemez.

- [ ] **Step 1: Write the failing test** — `tests/activityAnalysis.test.js` (mevcut dosyayı genişlet)

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { buildActivityAnalysis, normalizePowerBounds } from '../src/utils/activityAnalysis.js'

const stream = (type, data) => ({ type, data })

test('normalizePowerBounds returns empty array (removed)', () => {
  // İşlev tamamen kaldırıldığı için test de kaldırılır veya boş dizi döndürür
  // Bu test, fonksiyonun varlığını kontrol etmek için; kaldırıldıysa test de silinir
})

test('buildActivityAnalysis output has no power fields', () => {
  const analysis = buildActivityAnalysis({
    activityId: 'i100',
    activity: {
      icu_hr_zones: [120, 140, 160, 180, 200],
      icu_power_zones: [55, 75, 90, 105, 120, 150, 200],
      icu_ftp: 200,
    },
    streams: [
      stream('time', [0, 60, 120, 180, 240]),
      stream('distance', [0, 500, 1000, 1500, 2000]),
      stream('heartrate', [130, 140, 150, 160, 170]),
      stream('watts', [100, 200, 300, 250, 200]),  // güç verisi gönderilse bile
      stream('velocity_smooth', [3, 3.5, 4, 4.2, 4]),
      stream('altitude', [100, 105, 110, 108, 112]),
    ],
  })

  // available'da power yok
  assert.deepEqual(Object.keys(analysis.available).sort(), [
    'altitude', 'distance', 'heartrate', 'time', 'velocity'
  ])
  assert.equal('power' in analysis.available, false)

  // zones'da sadece heartrate var
  assert.deepEqual(Object.keys(analysis.zones), ['heartrate'])
  assert.equal('power' in analysis.zones, false)

  // peaks'te sadece heartrate ve velocity_smooth var
  assert.deepEqual(Object.keys(analysis.peaks).sort(), ['heartrate', 'velocity_smooth'])
  assert.equal('watts' in analysis.peaks, false)
})

test('buildZoneDistribution called with metric=power returns empty (no power metric)', () => {
  // buildZoneDistribution artık 'power' metrik bilmiyor
  const { buildZoneDistribution } = await import('../src/utils/activityAnalysis.js')
  const result = buildZoneDistribution({
    streams: [stream('watts', [100, 200, 300])],
    bounds: [100, 200, 300],
    metric: 'power',
  })
  // metric 'power' tanınmadığı için boş döner
  assert.deepEqual(result, { metric: 'power', totalSeconds: 0, zones: [], source: 'none' })
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm run test:analysis
```
Expected: FAIL (power alanları hâlâ var)

- [ ] **Step 3: Implement**

`src/utils/activityAnalysis.js`:
- `DEFAULT_PEAK_METRICS = ['heartrate', 'velocity_smooth']` (watts çıkar)
- `normalizePowerBounds` fonksiyonunu **tamamen sil**
- `buildZoneDistribution`: `metric === 'power' ? 'watts' : metric` satırını sil; `streamType = metric` yap
- `buildPeaks`: `DEFAULT_PEAK_METRICS` sadece `heartrate`, `velocity_smooth`; `watts` filtrelenir
- `buildActivityAnalysis`:
  - `normalizePowerBounds` çağrısı silinir
  - `available` objesinden `power: hasStream('watts')` çıkar
  - `zones` objesinden `power: buildZoneDistribution({..., metric: 'power'})` çıkar
  - `peaks`: `buildPeaks({ streams })` zaten yeni `DEFAULT_PEAK_METRICS` kullanır

`server/index.js`:
- Satır 252: `params: { types: 'time,distance,heartrate,velocity_smooth,altitude' }` (watts çıkar)

`server/app.js` (Dasboard1/server/app.js VE kök/server/app.js — ikisi de güncellenmeli):
- Aynı stream isteği satırında `watts` çıkar

`src/services/intervalsApi.js`:
- Satır 127: paylaşılabilir mod `requestActivityAnalysis` içinde `params: { types: 'time,distance,heartrate,velocity_smooth,altitude' }` (watts çıkar)

- [ ] **Step 4: Run test to verify it passes**

```bash
npm run test:analysis
```
Expected: PASS (48/48)

- [ ] **Step 5: Commit**

```bash
git add src/utils/activityAnalysis.js server/index.js server/app.js src/services/intervalsApi.js tests/activityAnalysis.test.js
git commit -m "feat: remove power/FTP/watts from analysis engine, server and client stream requests"
```

---

### Task 4: Sunucu mimarisini `createDashboardApp` + `startDashboardServer` olarak ayır

**Files:**
- Create: `server/app.js` (kök/server/app.js — mevcut Dasboard1/server/app.js tabanlı, güvenlik sertleştirilmiş)
- Modify: `server/start.js` (mevcut Dasboard1/server/start.js tabanlı)
- Modify: `server/index.js` (CLI giriş noktası, factory'yi kullanacak şekilde basitleştir)

**Interfaces:**
- Consumes: Task 3'ün stream istekleri (watts yok)
- Produces:
  - `createDashboardApp(options)` — Express app döndürür; options: `credentialStore`, `authToken`, `staticDir`, `allowedOrigins`, `allowedHostPort`, `intervalsApiBaseUrl`, `rateLimitWindowMs`, `rateLimitMax`, `verifyCredentials`, `logger`
  - `startDashboardServer(options)` — `{ server, port, url }` döndürür; `allowedHostPort: null` masaüstü için, sabit port CLI için
  - `closeServer(server)` — mevcut

- [ ] **Step 1: Write the failing test** — `tests/desktopServer.test.js` (yeni)

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createCredentialStore } from '../server/credentialStore.js'
import { createDashboardApp, startDashboardServer, closeServer } from '../server/start.js'

const AUTH_TOKEN = 'test-app-token-123'

async function withTempStore() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'fitness-test-'))
  const filePath = path.join(dir, 'credentials.json')
  const store = createCredentialStore({ filePath, logger: { warn() {} } })
  return { dir, filePath, store }
}

test('createDashboardApp requires credentialStore', () => {
  assert.throws(() => createDashboardApp({}), { name: 'TypeError', message: /Kimlik deposu/ })
})

test('embedded server: token required for /api/*', async () => {
  const { store, dir } = await withTempStore()
  const app = createDashboardApp({
    credentialStore: store,
    authToken: AUTH_TOKEN,
    staticDir: '',
    allowedOrigins: [],
    allowedHostPort: null,
    intervalsApiBaseUrl: 'https://intervals.icu/api/v1',
    logger: { error() {}, warn() {} },
  })
  const server = app.listen(0, '127.0.0.1')
  const port = server.address().port
  const base = `http://127.0.0.1:${port}`

  try {
    // token olmadan 401
    const noToken = await fetch(`${base}/api/settings`)
    assert.equal(noToken.status, 401)

    // token ile 200 (yapılandırılmamış)
    const withToken = await fetch(`${base}/api/settings`, {
      headers: { 'x-app-token': AUTH_TOKEN }
    })
    assert.equal(withToken.status, 200)
    const json = await withToken.json()
    assert.equal(json.configured, false)

    // /api bilinmeyen 404 JSON
    const unknown = await fetch(`${base}/api/bilinmeyen`, { headers: { 'x-app-token': AUTH_TOKEN } })
    assert.equal(unknown.status, 404)
    assert.ok((await unknown.json()).error)

    // /yonetim.html 404 (SPA fallback'e düşmez)
    const yonetim = await fetch(`${base}/yonetim.html`, { headers: { 'x-app-token': AUTH_TOKEN } })
    assert.equal(yonetim.status, 404)
  } finally {
    await closeServer(server)
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('startDashboardServer returns server, port, url', async () => {
  const { store, dir } = await withTempStore()
  const started = await startDashboardServer({
    credentialStore: store,
    authToken: AUTH_TOKEN,
    staticDir: '',
    allowedOrigins: [],
    allowedHostPort: null,
    host: '127.0.0.1',
    port: 0,
  })
  assert.ok(started.server)
  assert.ok(typeof started.port === 'number' && started.port > 0)
  assert.ok(started.url.startsWith('http://127.0.0.1:'))
  await closeServer(started.server)
  await fs.rm(dir, { recursive: true, force: true })
})

test('Host header validation allows any local port when allowedHostPort=null', async () => {
  const { store, dir } = await withTempStore()
  const started = await startDashboardServer({
    credentialStore: store,
    authToken: AUTH_TOKEN,
    staticDir: '',
    allowedOrigins: [],
    allowedHostPort: null,
    host: '127.0.0.1',
    port: 0,
  })
  const port = started.port
  try {
    // farklı port numaralı Host header kabul edilmeli (allowedHostPort=null)
    const res = await fetch(`http://127.0.0.1:${port}/api/health`, {
      headers: { 'x-app-token': AUTH_TOKEN, 'Host': `127.0.0.1:${port}` }
    })
    assert.equal(res.status, 200)
  } finally {
    await closeServer(started.server)
    await fs.rm(dir, { recursive: true, force: true })
  }
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
node --test tests/desktopServer.test.js
```
Expected: FAIL (app.js/start.js henüz yok veya eksik)

- [ ] **Step 3: Implement**

`server/app.js` (yeni dosya, `Dasboard1/server/app.js` tabanlı ama kök güvenlik modeliyle):
- `createDashboardApp` export eder
- Middleware sırası: x-powered-by kapat, güvenlik başlıkları, Host kontrolü (`allowedHostPort` null ise herhangi bir yerel port), Origin kontrolü, CORS, JSON limit, `/api` token kontrolü (`authToken` boşsa atla), CSRF, rate limit
- Rotalar: `/api/health`, `/api/settings` (GET/POST/DELETE), `/api/dashboard`, `/api/activities/:id/intervals`, `/api/activities/:id/analysis` — hata mesajları sanitize
- `/api` 404 JSON
- `/yonetim.html` ve `/yonetim` için açık 404 (SPA fallback'e düşmesin)
- `staticDir` varsa statik dosyalar + GET/HTML SPA fallback (`index.html`)
- JSON hata yakalayıcı
- `createIntervalsClient`, `verifyIntervalsCredentials` export edilir (server/index.js kullanır)

`server/start.js`:
- `startDashboardServer` ve `closeServer` export eder (mevcut Dasboard1/start.js tabanlı)
- `allowedHostPort: null` varsayılan

`server/index.js`:
- `createDashboardApp` ve `startDashboardServer` import eder
- Kimlik yolu/şifreleme/taşıma mevcut kodla aynı
- `createDashboardApp` çağrısına `allowedOrigins`, `allowedHostPort: port`, `intervalsApiBaseUrl`, rate limit ayarları geçir
- `startDashboardServer` ile sunucuyu başlat; log ve sinyal kapatma korunur

- [ ] **Step 4: Run test to verify it passes**

```bash
node --test tests/desktopServer.test.js
npm run test:security
```
Expected: PASS (17/17 security + yeni desktop testleri)

- [ ] **Step 5: Commit**

```bash
git add server/app.js server/start.js server/index.js tests/desktopServer.test.js
git commit -m "feat: split server into createDashboardApp + startDashboardServer for embedded Electron use"
```

---

### Task 5: Electron kabuğunu kök projeye ekle (safeStorage kimlik deposu)

**Files:**
- Create: `electron/main.mjs`
- Create: `electron/preload.cjs`
- Create: `build/icon.png` (yeni ikon — kullanıcı "yeni ikon üret/ara" dedi; mevcut `Dasboard1/build/icon.png` referans alınabilir)
- Modify: `package.json` (electron, electron-builder, scripts, build config, version 1.2.0)

**Interfaces:**
- Consumes: Task 4'ün `startDashboardServer`, `createCredentialStore`, `createCredentialEncryption`, `migrateLegacyCredentials`
- Produces: `npm run desktop` çalışır; `--smoke-test` 0 dönüşlü; token rastgele, preload/IPC ile renderer'a verilir; kimlik `safeStorage` ile şifrelenir.

- [ ] **Step 1: Write the failing test** — `tests/electronSmoke.test.js` (yeni, entegrasyon)

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import path from 'node:path'
import { once } from 'node:events'

test('electron --smoke-test exits 0 with healthy server', async () => {
  const child = spawn(process.execPath, [
    path.resolve('electron/main.mjs'),
    '--smoke-test'
  ], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NODE_ENV: 'test',
      FITNESS_DASHBOARD_DATA_DIR: await fs.mkdtemp(path.join(os.tmpdir(), 'fitness-smoke-')),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  let stdout = ''
  child.stdout.on('data', d => stdout += d.toString())
  await once(child, 'exit')
  const code = child.exitCode

  assert.equal(code, 0, `smoke test exited with code ${code}: ${stdout}`)

  const result = JSON.parse(stdout.trim())
  assert.equal(result.smoke, true)
  assert.equal(result.serverStatus, 200)
  assert.equal(result.health.ok, true)
  assert.equal(result.unauthorizedStatus, 401)
  assert.equal(result.pageStatus, 200)
  assert.equal(result.pageLooksLikeApp, true)
  assert.equal(result.tokenLeak, false)
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
node --test tests/electronSmoke.test.js
```
Expected: FAIL (electron/main.mjs yok)

- [ ] **Step 3: Implement**

`electron/preload.cjs`:
```js
const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('desktopApp', {
  isDesktop: true,
  getAuthToken: () => ipcRenderer.invoke('app:get-token'),
})
```

`electron/main.mjs`:
- `Dasboard1/electron/main.mjs` tabanlı ama kök `server/` import'ları
- Kimlik deposu: `safeStorage` kullanır
  - `encryptionAvailable = await safeStorage.isAsyncEncryptionAvailable()` (Windows'ta true)
  - `encrypt: async value => (await safeStorage.encryptStringAsync(value)).toString('base64')`
  - `decrypt: async value => { const decrypted = await safeStorage.decryptStringAsync(Buffer.from(value, 'base64')); return decrypted.result }`
  - **Not:** `credential.key` dosyası artık kullanılmaz; mevcut kullanıcılar kimlikleri yeniden girer
- `migrateLegacyCredentials` çağrılır (eski `.local/credentials.json` varsa yeni safeStorage deposuna taşır; eski dosya silinmez, kullanıcı manuel temizler)
- Sunucu: `startDashboardServer` ile `staticDir: path.join(app.getAppPath(), 'dist')`, `allowedOrigins: []`, `allowedHostPort: null`, `host: '127.0.0.1'`, `port: 0`
- IPC `app:get-token` → `authToken`
- Pencere: 1280x860, min 960x640, `autoHideMenuBar`, `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, preload
- Navigation: dış linkler `shell.openExternal`
- Smoke test: mevcut desen (health, unauthorized, page, lab, yonetim 404, token leak)
- Tek örnek kilidi, `activate`, `window-all-closed`, `before-quit` kapanışı
- Hata iletişim kutusu Türkçe

`build/icon.png`:
- Yeni ikon dosyası (256x256 PNG önerilir). Kullanıcı "yeni ikon üret/ara" dedi; basit bir Fitness temalı ikon oluşturulabilir veya yerel bir tasarımcıdan alınabilir. Bu adımda dosya koyulur.

`package.json`:
- `"version": "1.2.0"`
- `"productName": "Antrenman Paneli"`
- `"main": "electron/main.mjs"`
- `"engines": { "node": "^20.19.0 || >=22.12.0" }`
- DevDependencies'e: `"electron": "^45.2.2"`, `"electron-builder": "^26.18.0"`
- Scripts:
  - `"desktop": "electron ."`
  - `"desktop:smoke": "electron . --smoke-test"`
  - `"dist:win": "npm run build && electron-builder --win"`
- `build` config (Dasboard1/package.json tabanlı):
  - `appId: "com.intervals.fitnessdashboard"`
  - `productName: "Antrenman Paneli"`
  - `directories: { output: "release-build" }`
  - `files`: `dist/**/*`, `electron/**/*`, `server/**/*`, `src/utils/**/*`, `package.json`; hariç: `.env`, `.env.*`, `.local/**/*`, `tests/**/*`, `docs/**/*`, `management/**/*`, `scripts/**/*`, `*.test.js`, `build/icon.png` (asar içine girmez, electron-builder ikon için kullanır)
  - `win: { icon: "build/icon.png", target: ["nsis", "portable"] }`
  - `nsis: { oneClick: false, allowToChangeInstallationDirectory: true, createDesktopShortcut: true }`
  - `portable: { artifactName: "AntrenmanPaneli-${version}-portable.exe" }`

- [ ] **Step 4: Run test to verify it passes**

```bash
npm install  # electron, electron-builder indirir
npm run desktop:smoke
```
Expected: 0 çıkış kodu, JSON çıktısı sağlıklı

- [ ] **Step 5: Commit**

```bash
git add electron/main.mjs electron/preload.cjs build/icon.png package.json tests/electronSmoke.test.js
git commit -m "feat: add Electron shell with safeStorage credentials, desktop token auth, smoke test"
```

---

### Task 6: Paylaşılabilir HTML üretici betiği

**Files:**
- Create: `scripts/build-shareable.mjs`

**Interfaces:**
- Consumes: `dist/index.html`, `dist/assets/*.js`, `dist/assets/*.css` (npm run build sonrası)
- Produces: `Antrenman-Paneli-Paylasilabilir.html` — `createShareableDashboardHtml` kullanarak, harici kaynak yok, `__SHAREABLE_DASHBOARD__=true`, yönetim bağlantısı/anahtarı yok.

- [ ] **Step 1: Write the failing test** — `tests/offlineSnapshot.test.js` (mevcut genişlet)

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { createShareableHtmlFromDist, writeShareableHtml } from '../scripts/build-shareable.mjs'

test('createShareableHtmlFromDist reads dist and produces standalone HTML', async () => {
  // Geçici dist klasörü oluştur
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'fitness-dist-'))
  const assetsDir = path.join(tmpDir, 'assets')
  await fs.mkdir(assetsDir, { recursive: true })
  await fs.writeFile(path.join(tmpDir, 'index.html'), `<!doctype html><html><head><link rel="stylesheet" href="/assets/style.css"><script type="module" src="/assets/app.js"></script></head><body><div id="root"></div></body></html>`)
  await fs.writeFile(path.join(assetsDir, 'app.js'), 'document.querySelector("#root").textContent="OK"')
  await fs.writeFile(path.join(assetsDir, 'style.css'), '#root{min-height:100vh}')

  try {
    const html = await createShareableHtmlFromDist({ distDir: tmpDir })
    assert.ok(html.includes('__SHAREABLE_DASHBOARD__=true'))
    assert.ok(html.includes('document.querySelector("#root").textContent="OK"'))
    assert.ok(html.includes('#root{min-height:100vh}'))
    // Harici kaynak yok
    assert.equal(html.includes('href="/assets/'), false)
    assert.equal(html.includes('src="/assets/'), false)
    // Yönetim yok
    assert.equal(html.includes('yonetim'), false)
    assert.equal(html.includes('fitness-dashboard-yonetim-v1'), false)
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true })
  }
})

test('writeShareableHtml writes output file', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'fitness-dist-'))
  const assetsDir = path.join(tmpDir, 'assets')
  await fs.mkdir(assetsDir, { recursive: true })
  await fs.writeFile(path.join(tmpDir, 'index.html'), `<!doctype html><html><head><link rel="stylesheet" href="/assets/s.css"><script type="module" src="/assets/a.js"></script></head><body><div id="root"></div></body></html>`)
  await fs.writeFile(path.join(assetsDir, 'a.js'), 'x')
  await fs.writeFile(path.join(assetsDir, 's.css'), 'y')
  const outPath = path.join(tmpDir, 'output.html')
  try {
    await writeShareableHtml({ distDir: tmpDir, outputPath: outPath })
    const content = await fs.readFile(outPath, 'utf8')
    assert.ok(content.length > 1000)
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true })
  }
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
node --test tests/offlineSnapshot.test.js
```
Expected: FAIL (script yok)

- [ ] **Step 3: Implement**

`scripts/build-shareable.mjs`:
- `import { createShareableDashboardHtml } from '../src/utils/offlineSnapshot.js'`
- `createShareableHtmlFromDist({ distDir })`:
  - `dist/index.html` oku
  - `/assets/` içeren `<script type="module" src="...">` ve `<link rel="stylesheet" href="...">` bul (regex veya basit parse)
  - Dosyaları oku
  - `createShareableDashboardHtml({ appScript, appStylesheet })` çağır
  - HTML döndür
- `writeShareableHtml({ distDir, outputPath })`:
  - Yukarıdaki fonksiyonu çağır, dosyaya yaz
- CLI: `node scripts/build-shareable.mjs` → `Antrenman-Paneli-Paylasilabilir.html` yazar
- Hatalar: eksik asset, boş script/stil, okunamayan dosya → açıklayıcı hata

- [ ] **Step 4: Run test to verify it passes**

```bash
npm run build
node --test tests/offlineSnapshot.test.js
```
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add scripts/build-shareable.mjs tests/offlineSnapshot.test.js
git commit -m "feat: add build-shareable script to generate standalone HTML from dist"
```

---

### Task 7: Kılavuz PDF üretici betiği (Markdown→HTML→Edge)

**Files:**
- Create: `scripts/build-guide-pdf.mjs`

**Interfaces:**
- Consumes: `KULLANIM-KILAVUZU.md`
- Produces: `KULLANIM-KILAVUZU.pdf` — Edge headless ile basılmış.

- [ ] **Step 1: Write the failing test** — `tests/buildGuidePdf.test.js` (yeni)

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { markdownToHtml, buildGuidePdf } from '../scripts/build-guide-pdf.mjs'

test('markdownToHtml converts basic markdown', () => {
  const md = '# Başlık\n\nParagraf **kalın** ve `kod`.\n\n- Madde 1\n- Madde 2'
  const html = markdownToHtml(md)
  assert.ok(html.includes('<h1>Başlık</h1>'))
  assert.ok(html.includes('<strong>kalın</strong>'))
  assert.ok(html.includes('<code>kod</code>'))
  assert.ok(html.includes('<li>Madde 1</li>'))
})

test('buildGuidePdf creates PDF file (requires Edge)', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'fitness-pdf-'))
  const mdPath = path.join(tmpDir, 'guide.md')
  const pdfPath = path.join(tmpDir, 'guide.pdf')
  await fs.writeFile(mdPath, '# Test\n\nİçerik.')
  try {
    await buildGuidePdf({ inputPath: mdPath, outputPath: pdfPath })
    const stats = await fs.stat(pdfPath)
    assert.ok(stats.size > 1000) // PDF en az 1KB
    // PDF magic bytes
    const buf = await fs.readFile(pdfPath)
    assert.equal(buf.subarray(0, 4).toString(), '%PDF')
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true })
  }
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
node --test tests/buildGuidePdf.test.js
```
Expected: FAIL (script yok, Edge yolu sabit)

- [ ] **Step 3: Implement**

`scripts/build-guide-pdf.mjs`:
- `markdownToHtml(markdown)` — basit parser:
  - Satır bazlı: `# ` → `<h1>`, `## ` → `<h2>`, `### ` → `<h3>`
  - `**...**` → `<strong>`, `` `...` `` → `<code>`
  - `- ` veya `* ` başlayan satırlar → `<ul><li>...</li></ul>`
  - Boş satır paragraf ayırıcı
  - Diğer satırlar `<p>...</p>`
  - HTMLspecialchars (`<`, `>`, `&`) escape
- `buildGuidePdf({ inputPath, outputPath })`:
  - Markdown oku, HTML'e çevir
  - Basit bir HTML şablonuna sar (CSS: font-family, max-width, padding, code/pre stilleri, `@media print` yok; Edge `--no-pdf-header-footer` kullanır)
  - Geçici HTML dosyasına yaz
  - Edge komutu: `"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe" --headless=new --disable-gpu --no-pdf-header-footer --print-to-pdf="${outputPath}" "${tempHtmlPath}"`
  - `child_process.execFileSync` veya `spawn` ile çalıştır
  - Edge yolu yoksa hata: "Microsoft Edge bulunamadı. PDF üretilemedi."
  - Geçici HTML sil

- [ ] **Step 4: Run test to verify it passes**

```bash
node --test tests/buildGuidePdf.test.js
```
Expected: PASS (Edge kuruluysa)

- [ ] **Step 5: Commit**

```bash
git add scripts/build-guide-pdf.mjs tests/buildGuidePdf.test.js
git commit -m "feat: add guide PDF generator using Edge headless"
```

---

### Task 8: Yayın birleştirme betiği ve doğrulama

**Files:**
- Create: `scripts/prepare-release.mjs`
- Modify: `.gitignore` (`release-build/` ekle)

**Interfaces:**
- Consumes: `release-build/` (electron-builder çıktısı), `Antrenman-Paneli-Paylasilabilir.html`, `management/yonetim.html`, `KULLANIM-KILAVUZU.pdf`, `package.json` (sürüm)
- Produces: `Antrenman-Paneli-Son-Surumler/` içine 1.2.0 dosyaları kopyalanır; doğrulama raporu yazdırılır.

- [ ] **Step 1: Write the failing test** — `tests/prepareRelease.test.js` (yeni)

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { prepareRelease } from '../scripts/prepare-release.mjs'

test('prepareRelease copies 1.2.0 artifacts and verifies them', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'fitness-release-'))
  const releaseBuildDir = path.join(tmpDir, 'release-build')
  const artifactsDir = path.join(tmpDir, 'Antrenman-Paneli-Son-Surumler')
  const distDir = path.join(tmpDir, 'dist')
  const managementDir = path.join(tmpDir, 'management')
  
  await fs.mkdir(releaseBuildDir, { recursive: true })
  await fs.mkdir(distDir, { recursive: true })
  await fs.mkdir(managementDir, { recursive: true })
  
  // Sahte dosyalar
  await fs.writeFile(path.join(releaseBuildDir, 'Antrenman Paneli Setup 1.2.0.exe'), 'x'.repeat(60000000))
  await fs.writeFile(path.join(releaseBuildDir, 'AntrenmanPaneli-1.2.0-portable.exe'), 'x'.repeat(55000000))
  await fs.writeFile(path.join(distDir, 'Antrenman-Paneli-Paylasilabilir.html'), '<html>__SHAREABLE_DASHBOARD__=true</html>'.repeat(10000))
  await fs.writeFile(path.join(managementDir, 'yonetim.html'), '<html>fitness-dashboard-yonetim-v1</html>'.repeat(1000))
  await fs.writeFile(path.join(tmpDir, 'KULLANIM-KILAVUZU.pdf'), '%PDF-test'.repeat(2000))
  
  // Eski 1.1.0 dosyası
  await fs.mkdir(artifactsDir, { recursive: true })
  await fs.writeFile(path.join(artifactsDir, 'Antrenman Paneli Setup 1.1.0.exe'), 'old')
  
  try {
    const result = await prepareRelease({
      version: '1.2.0',
      releaseBuildDir,
      artifactsDir,
      distDir,
      managementDir,
      guidePdfPath: path.join(tmpDir, 'KULLANIM-KILAVUZU.pdf'),
      packageJsonPath: path.join(tmpDir, 'package.json'),
    })
    
    assert.ok(result.copied.setup)
    assert.ok(result.copied.portable)
    assert.ok(result.copied.shareableHtml)
    assert.ok(result.copied.managementHtml)
    assert.ok(result.copied.guidePdf)
    
    // Eski 1.1.0 hala var
    const oldSetup = await fs.stat(path.join(artifactsDir, 'Antrenman Paneli Setup 1.1.0.exe'))
    assert.ok(oldSetup.isFile())
    
    // Yeni 1.2.0 var
    const newSetup = await fs.stat(path.join(artifactsDir, 'Antrenman Paneli Setup 1.2.0.exe'))
    assert.ok(newSetup.isFile())
    
    // Doğrulamalar
    assert.ok(result.verified.noPersonalData)
    assert.ok(result.verified.noManagementInAsar)
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true })
  }
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
node --test tests/prepareRelease.test.js
```
Expected: FAIL (script yok)

- [ ] **Step 3: Implement**

`scripts/prepare-release.mjs`:
- `package.json`dan `version` oku
- Kaynak dosyaları kontrol et (varsa)
- `Antrenman-Paneli-Son-Surumler/` oluştur (yoksa)
- Kopyala:
  - `release-build/Antrenman Paneli Setup ${version}.exe`
  - `release-build/AntrenmanPaneli-${version}-portable.exe`
  - `dist/Antrenman-Paneli-Paylasilabilir.html` (veya `Antrenman-Paneli-Paylasilabilir.html` kökünde)
  - `management/yonetim.html` → `Yonetim-Paneli.html`
  - `KULLANIM-KILAVUZU.pdf`
- Doğrula (async, hata toplar):
  - Dosya boyutları: EXE > 50MB, HTML > 500KB, yönetim > 20KB, PDF > 100KB
  - Paylaşılabilir HTML: `yonetim`, `fitness-dashboard-yonetim-v1`, `<athlete-name>`, `<athlete-id>`, API key pattern yok
  - Yönetim HTML: harici `src`/`href`, `fetch`/`XMLHttpRequest`, `href="/"` yok; `fitness-dashboard-yonetim-v1` var; 8 hafta/40 görev var
  - `dist` içinde `yonetim.html` yok
  - `release-build/win-unpacked/resources/app.asar` içinde `yonetim.html` veya `management` yok (`npx @electron/asar list` ile)
  - Yayın klasöründe `.env`, `credentials.json`, `credential.key`, `*.local` yok
- Rapor: kopyalanan dosyalar, boyutlar, doğrulama sonuçları `console.log`
- Hata varsa `process.exitCode = 1`

`.gitignore`:
- `release-build/` ekle

- [ ] **Step 4: Run test to verify it passes**

```bash
npm run dist:win
npm run build:shareable
npm run build:guide-pdf
node --test tests/prepareRelease.test.js
```
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add scripts/prepare-release.mjs .gitignore tests/prepareRelease.test.js
git commit -m "feat: add release preparation script with verification"
```

---

### Task 9: Dokümantasyon güncellemesi (README, KULLANIM-KILAVUZU)

**Files:**
- Modify: `README.md`
- Modify: `KULLANIM-KILAVUZU.md`

**Interfaces:**
- Consumes: Tüm önceki task'lerin sonuçları
- Produces: 1.2.0 sürümüyle uyumlu, yönetim paneli bağımsızlığı ve Lab güç kaldırma yansıyan dokümanlar.

- [ ] **Step 1: Write the failing test** — `tests/docs.test.js` (yeni)

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'

test('README.md reflects 1.2.0 changes', async () => {
  const content = await fs.readFile(path.resolve('README.md'), 'utf8')
  // Lab güç yok
  assert.equal(content.includes('nabız/güç bölgeleri'), false)
  assert.ok(content.includes('nabız bölgeleri') || content.includes('nabız bölgelerini'))
  // Yönetim paneli bağımsız dosya
  assert.ok(content.includes('management/yonetim.html') || content.includes('Yonetim-Paneli.html'))
  assert.ok(content.includes('bağımsız') || content.includes('ayrı'))
  // Masaüstü komutları
  assert.ok(content.includes('npm run desktop') || content.includes('electron'))
  assert.ok(content.includes('npm run dist:win') || content.includes('release:build'))
  // 1.1.0 dosyaları korunur
  assert.ok(content.includes('1.1.0') || content.includes('korunur'))
})

test('KULLANIM-KILAVUZU.md reflects 1.2.0 package', async () => {
  const content = await fs.readFile(path.resolve('KULLANIM-KILAVUZU.md'), 'utf8')
  // Paket dosyaları 1.2.0
  assert.ok(content.includes('1.2.0'))
  // Yönetim paneli ayrı dosya
  assert.ok(content.includes('Yonetim-Paneli.html'))
  assert.ok(content.includes('dashboard') && content.includes('bağlantısı yok') || content.includes('ayrı'))
  // Lab güç yok
  assert.equal(content.includes('nabız/güç bölgeleri'), false)
  // Eski 1.1.0 dosyaları klasörde kalabilir
  assert.ok(content.includes('1.1.0') || content.includes('eski'))
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
node --test tests/docs.test.js
```
Expected: FAIL (dokümanlar henüz güncellenmemiş)

- [ ] **Step 3: Implement**

`README.md`:
- Özellikler: Lab "nabız bölgeleri, zirve değerler ve split'ler" (güç yok)
- Yönetim paneli: `management/yonetim.html` kaynak, yayın `Yonetim-Paneli.html`; dashboard'da bağlantı yok, pakete girmez
- Kurulum: `npm run desktop` (geliştirme), `npm run dist:win` (paketleme), `npm run release:build` (tüm çıktılar)
- Masaüstü: token tabanlı auth, loopback-only, safeStorage şifreleme
- Sürüm: 1.2.0; 1.1.0 dosyaları yayın klasöründe korunur
- Audit notu korunur

`KULLANIM-KILAVUZU.md`:
- Paket dosyaları: Setup 1.2.0, Portable 1.2.0, Paylaşılabilir HTML, `Yonetim-Paneli.html`, PDF
- Yönetim paneli: dashboard'dan ayrı açılır, pakette dashboard'a bağlantı yok, ilerleme tarayıcıda kalır
- Lab: nabız/pace/split odaklı, güç göstermez
- Sürüm: 1.2.0; eski 1.1.0 dosyaları klasörde kalabilir
- "ZIP" → "paket klasörü" terminolojisi

- [ ] **Step 4: Run test to verify it passes**

```bash
node --test tests/docs.test.js
```
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add README.md KULLANIM-KILAVUZU.md tests/docs.test.js
git commit -m "docs: update README and guide for 1.2.0 standalone management, desktop release, Lab power removal"
```

---

### Task 10: Test paketini çalıştır ve tüm doğrulamaları tamamla

**Files:** (sadece çalıştırma)

**Interfaces:**
- Consumes: Tüm önceki task'ler
- Produces: Yeşil test süiti, çalışan masaüstü duman testi, doğrulanmış yayın klasörü.

- [ ] **Step 1: Run full test suite**

```bash
npm run test:all
```
Expected: `test:analysis` 48/48, `test:security` 17/17, `test:management` PASS, `build` PASS

- [ ] **Step 2: Run desktop smoke test (geliştirme modu)**

```bash
npm run desktop:smoke
```
Expected: 0 çıkış kodu, JSON çıktı sağlıklı

- [ ] **Step 3: Build release artifacts**

```bash
npm run release:build
```
Expected: Setup EXE, portable EXE, paylaşılabilir HTML, Yonetim-Paneli.html, PDF üretilir; `Antrenman-Paneli-Son-Surumler/` klasöründe 1.1.0 ve 1.2.0 dosyaları birlikte durur

- [ ] **Step 4: Packaged app smoke test**

```bash
release-build/win-unpacked/Antrenman\ Paneli.exe --smoke-test
```
Expected: 0 çıkış kodu, JSON çıktı sağlıklı

- [ ] **Step 5: Manual verification checklist**

- [ ] `/api/health` 200, güvenlik başlıkları doğru, `x-powered-by` yok
- [ ] CSRF'siz POST `/api/settings` 403
- [ ] `/lab` 200, UI'de güç kartı/sütunu yok, nabız bölgeleri/zirve/split var
- [ ] `/yonetim.html` 404 (dashboard sunucusunda)
- [ ] Gerçek etkinlik analizi: `zones.power`, `peaks.watts`, `available.power` yok; 7 nabız bölgesi, 5 zirve süresi, 4+ split
- [ ] Paylaşılabilir HTML Edge'de açılır: yönetim linki yok, ayarlar çalışır, API anahtarı bellekte kalır
- [ ] `Yonetim-Paneli.html` Edge'de çevrimdışı açılır: 8 hafta görünür, görev işaretlenip yenilenince korunur, sıfırlama/ yazdırma çalışır
- [ ] Yayın klasöründe `.env`, `credentials.json`, `credential.key`, `.local` yok
- [ ] `release-build/win-unpacked/resources/app.asar` içinde `yonetim.html`/`management` yok

- [ ] **Step 6: Commit final**

```bash
git add -A
git commit -m "chore: 1.2.0 release verified — all tests pass, artifacts ready in Antrenman-Paneli-Son-Surumler"
```

---

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-11-12-standalone-management-desktop-release.md`. Please review the plan. Does it capture what you want?

If approved, I recommend **Subagent-driven** execution because:
- 10 tasks with clear interface contracts between them
- Each task has independent test cycle and can be reviewed separately
- Electron/safeStorage migration is a breaking change for existing users — deserves independent review
- Release verification involves multiple moving parts (asar, file copy, checksums) — isolated review reduces shipped mistakes