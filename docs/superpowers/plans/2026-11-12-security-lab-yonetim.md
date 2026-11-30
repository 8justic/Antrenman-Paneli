# Güvenlik, Lab Analizi ve Yönetim Paneli Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Intervals.icu panelinin güvenlik açıklarını kapatmak, bölge/zirve/split analizini `/lab` rotasında deneysel olarak sunmak ve mühendislik/bakım işlerini hafta hafta izleyen bağımsız bir `yonetim.html` paneli eklemek.

**Architecture:** Güvenlik düzeltmeleri ana uygulamada yapılır: kimlik bilgileri AES-256-GCM ile şifrelenip OneDrive dışına taşınır, API Host/CSRF/rate-limit/hata sızıntısı kontrolleriyle sertleştirilir. Analiz motoru saf `src/utils/activityAnalysis.js` modülünde tutulur; sunucu yalnızca hesaplanmış özeti döndürür. `/lab` rotası aynı Vite uygulamasında feature flag ile açılır. Yönetim paneli `public/yonetim.html` içinde bağımsız, localStorage kalıcılığı olan tek dosyadır.

**Tech Stack:** Node 18+ ESM, Express 5, React 18, Vite 5, `node:test`, AES-256-GCM (`node:crypto`), localStorage.

**Spec:** Bu plan, kullanıcıyla yapılan kapsam görüşmesinin (in-app lab modu + bölge/peaks/splits + ayrı HTML yönetim paneli + güvenlik önerileri) uygulama dökümüdür.

## Global Constraints

- Testler `node --test` ile çalışır; yeni test dosyaları `test:analysis` veya `test:security` script'lerine eklenir.
- Yeni özellikler için yeni runtime bağımlılığı eklenmez.
- Kullanıcıya görünen metinler Türkçe; API hata mesajları kullanıcıya teknik ayrıntı sızdırmaz.
- API yalnızca `127.0.0.1` üzerinde dinler; Host allowlist, Origin allowlist, CSRF başlığı ve rate limit korunur.
- API anahtarı hiçbir zaman kaynak koduna, log'a veya istemciye yazılmaz.
- Kimlik dosyası varsayılan konumu: `%APPDATA%\fitness-dashboard\credentials.json` (Windows). Testler `FITNESS_DASHBOARD_DATA_DIR` ile izole edilir.
- Şifreleme anahtarı `CREDENTIAL_ENCRYPTION_KEY` (64 hex veya 32 bayt base64) yoksa `%APPDATA%\fitness-dashboard\credential.key` dosyasında üretilir.
- `/lab` varsayılan olarak açıktır; `VITE_LAB_MODE=false` ile kapatılabilir.
- Yönetim paneli `public/yonetim.html`; harici CDN/font/script kullanmaz, çevrimdışı çalışır.
- Eski düz metin `.local/credentials.json` yalnızca şifreli yeni dosya doğrulandıktan sonra silinir.
- Proje git deposu değildir; commit adımları yoktur. Her görev sonunda test/derleme kanıtı alınır.

## Review Focus

- Eksik veya kısmi stream verisi (time/distance/heartrate/watts/velocity yok): analiz çökmemeli, uydurma değer üretmemeli, `null`/boş sonuç göstermeli.
- Zone sınırları yok, sıfır veya FTP yok: güç bölgeleri uydurulmamalı; nabız bölgeleri yalnızca geçerli sınırlarla hesaplanmalı.
- Kimlik taşıma hatası: yeni şifreli dosya yazılamazsa eski düz metin dosya silinmemeli; sunucu çökmemeli.
- Meşru yerel istemci: Host/CSRF/rate-limit kontrolleri Vite arayüzünü, CORS preflight'ı ve doğrudan yerel API kullanımını engellememeli.
- Büyük/bozuk stream ve etkinlik kimliği: sunucu şişmemeli, 4xx ile temiz JSON dönmeli, upstream ayrıntısı sızmamalı.

---

### Task 1: Repo ve yapılandırma hijyeni

**Files:**
- Modify: `.gitignore`
- Modify: `opencode.json`
- Modify: `.env.example`

**Interfaces:**
- Produces: `opencode.json` içinde `apiKey: "{env:NVIDIA_API_KEY}"`; `.env.example` yeni değişken adları.
- Consumes: yok.

- [ ] **Step 1: `.gitignore`'u genişlet**

Ekle: `.local/`, `opencode.json`, `release/`, `*.rar`, `Antrenman-Paneli-Paylasilabilir.html`, `.superpowers/`, `*.log`, `Thumbs.db`, `.DS_Store`.

- [ ] **Step 2: `opencode.json` içindeki canlı anahtarı ortam değişkenine çevir**

`"apiKey": "nvapi-..."` satırını `"apiKey": "{env:NVIDIA_API_KEY}"` yap. Anahtarın değerini hiçbir yere kopyalama.

- [ ] **Step 3: `.env.example`'a güvenlik değişkenlerini ekle**

`CREDENTIAL_ENCRYPTION_KEY=`, `FITNESS_DASHBOARD_DATA_DIR=`, `VITE_LAB_MODE=true`, `INTERVALS_API_BASE_URL=https://intervals.icu/api/v1`.

- [ ] **Step 4: Doğrula**

Run: `node -e "JSON.parse(require('fs').readFileSync('opencode.json','utf8')); console.log('opencode.json gecerli')"`
Expected: `opencode.json gecerli`.

---

### Task 2: Kimlik bilgilerini şifrele ve OneDrive dışına taşı

**Files:**
- Create: `server/appPaths.js`
- Create: `server/credentialEncryption.js`
- Modify: `server/credentialStore.js`
- Modify: `server/index.js`
- Test: `tests/credentialStore.test.js`
- Modify: `package.json` (`test:security` script)

**Interfaces:**
- Produces:
  - `getCredentialPaths({ rootDir, platform, env, homeDir }) -> { directory, filePath, keyPath, legacyFilePath }`
  - `createCredentialEncryption({ keyFilePath, env, logger }) -> { encrypt(text): Promise<string>, decrypt(text): Promise<string>, getKeySource(): Promise<'env'|'file'> }`
  - `migrateLegacyCredentials({ legacyFilePath, store, logger }) -> Promise<boolean>`
- Consumes: yok.

- [ ] **Step 1: Failing testleri yaz**

`tests/credentialStore.test.js` içinde:
- `encrypt/decrypt` aynı metni geri döndürür; şifreli metin düz anahtarı içermez.
- `store.save` dosyada `encrypted: true` yazar; dosya içeriğinde API anahtarı düz metin geçmez.
- `migrateLegacyCredentials` eski düz metin dosyayı şifreli yeni dosyaya taşır ve eski dosyayı siler.
- Bozuk şifreli içerik `store.get()` tarafından `null` döner ve sunucu çökmez.
- `store.clear()` hem yeni hem eski dosyayı siler.

Testlerde `fs.mkdtemp(path.join(os.tmpdir(), 'fitness-dashboard-'))` kullan ve `t.after` ile temizle.

- [ ] **Step 2: Testleri çalıştır, kırmızı olduğunu gör**

Run: `node --test tests/credentialStore.test.js`
Expected: FAIL — `Cannot find module '../server/appPaths.js'` veya eksik export.

- [ ] **Step 3: `server/appPaths.js` oluştur**

Windows'ta `%APPDATA%\fitness-dashboard`, macOS'ta `~/Library/Application Support/fitness-dashboard`, diğerlerinde `$XDG_CONFIG_HOME/fitness-dashboard`. `FITNESS_DASHBOARD_DATA_DIR` verilirse onu kullan ve `legacyFilePath` boş döndür.

- [ ] **Step 4: `server/credentialEncryption.js` oluştur**

AES-256-GCM; format `v1.<ivB64>.<tagB64>.<cipherB64>`. Anahtar önce `CREDENTIAL_ENCRYPTION_KEY`'den okunur (64 hex veya base64 32 bayt), yoksa `credential.key` dosyasından; dosya yoksa `crypto.randomBytes(32)` ile üretilip `mode: 0o600` yazılır.

- [ ] **Step 5: `server/credentialStore.js`'e migration ve legacy temizliği ekle**

`createCredentialStore` seçeneklerine `legacyFilePath` ekle; `clear()` legacy dosyayı da silsin. `migrateLegacyCredentials` yeni dosya yoksa eskiyi okuyup `store.save` ile şifreli yazsın, geri okuyup doğrulasın, ancak ondan sonra eski dosyayı silsin. Hata durumunda eski dosya kalsın ve fonksiyon `false` dönsün.

- [ ] **Step 6: `server/index.js`'i yeni yola bağla**

`getCredentialPaths`, `createCredentialEncryption`, `migrateLegacyCredentials` kullan; başlangıçta anahtar kaynağını logla (anahtarı değil). Başlangıç mantığını `async function start()` içine al.

- [ ] **Step 7: Testleri yeşile al**

Run: `node --test tests/credentialStore.test.js`
Expected: PASS.

- [ ] **Step 8: `package.json` script'ini güncelle**

`test:security`: `node --test tests/serverSecurity.test.js tests/credentialStore.test.js`.

---

### Task 3: API sertleştirme

**Files:**
- Create: `server/apiSecurity.js`
- Modify: `server/index.js`
- Modify: `src/services/intervalsApi.js`
- Test: `tests/serverSecurity.test.js`

**Interfaces:**
- Produces:
  - `isAllowedHost(hostHeader, port) -> boolean`
  - `createRateLimiter({ windowMs, max, now }) -> express middleware`
  - `requireCsrfHeader(request, response, next)`
  - `isValidApiKey(value) -> boolean`
- Consumes: yok.

- [ ] **Step 1: Failing güvenlik testlerini yaz**

`tests/serverSecurity.test.js`'e ekle:
- `GET /api/health` yanıtında `x-powered-by` yok; `x-content-type-options: nosniff` var.
- `Host: attacker.example` isteği 403 JSON döner.
- `POST /api/settings` `X-Requested-With` olmadan 403 döner.
- `X-Requested-With: XMLHttpRequest` + bozuk JSON gövdesi 400 JSON döner (`detail` yok).
- Bilinmeyen `/api/yok` 404 JSON döner (`text/html` değil).
- `RATE_LIMIT_MAX=3` ile 4. istek 429 ve `Retry-After` döner.
- `POST /api/settings` çok uzun API anahtarıyla 400 döner.
- Fake upstream 500 + `{ message: 'gizli-ayrinti' }` dönerken `/api/dashboard` yanıtı 502 olur ve gövdede `gizli-ayrinti` / `detail` bulunmaz.

Test sunucusunu `FITNESS_DASHBOARD_DATA_DIR` geçici dizini ve `CREDENTIAL_ENCRYPTION_KEY` sabit test anahtarıyla başlat. `INTERVALS_API_BASE_URL` ile fake upstream'e yönlendir.

- [ ] **Step 2: Testleri çalıştır, kırmızı olduğunu gör**

Run: `npm run test:security`
Expected: FAIL — yeni kontroller yok.

- [ ] **Step 3: `server/apiSecurity.js` oluştur**

Host allowlist: `localhost`, `127.0.0.1`, `[::1]`, port yoksa veya sunucu portuyla eşleşiyorsa izin ver. Rate limit: IP başına pencere içi sayaç, aşımda 429 + `Retry-After`. CSRF: `POST/PUT/PATCH/DELETE` için `X-Requested-With: XMLHttpRequest` zorunlu. API anahtarı: 8–256 yazdırılabilir ASCII, boşluk/control karakter yok.

- [ ] **Step 4: `server/index.js`'i sertleştir**

`app.disable('x-powered-by')`; güvenlik başlıkları (`nosniff`, `no-referrer`, `DENY`, `no-store`); Host guard; CORS; JSON limit; CSRF; rate limit; JSON 404; hata middleware. `express.json` parse hatasını 400, gövde büyüklüğünü 413 yap. `listen` hatalarını ve `SIGINT`/`SIGTERM` kapanışını yönet. `INTERVALS_API_BASE_URL` env'ini destekle.

- [ ] **Step 5: Upstream `detail` sızıntısını kaldır**

`/api/dashboard`, `/api/activities/:id/intervals` ve yeni analysis endpoint'inde istemciye `detail` gönderme; ayrıntıyı yalnızca sunucu logunda tut.

- [ ] **Step 6: İstemciye CSRF başlığı ekle**

`src/services/intervalsApi.js` içindeki `request()` fonksiyonu tüm dashboard isteklerine `X-Requested-With: XMLHttpRequest` eklesin.

- [ ] **Step 7: Testleri yeşile al**

Run: `npm run test:security`
Expected: PASS.

---

### Task 4: Bağımlılık denetimi

**Files:**
- Modify: `package-lock.json` (npm audit fix ile)
- Modify: `package.json` (gerekirse)

**Interfaces:**
- Produces: mümkün olan en az zafiyet; kalanlar raporlanır.
- Consumes: yok.

- [ ] **Step 1: Mevcut durumu kaydet**

Run: `npm audit --json`
Expected: 7 zafiyet (2 critical, 3 high, 2 moderate) — başlangıç durumu.

- [ ] **Step 2: Kırıcı olmayan düzeltmeyi uygula**

Run: `npm audit fix`
Expected: kırıcı major yükseltme yapmadan zafiyet sayısı azalır veya aynı kalır.

- [ ] **Step 3: Test ve derleme ile doğrula**

Run: `npm run test:analysis` ve `npm run build`
Expected: tüm testler PASS, build başarılı.

- [ ] **Step 4: Kalan zafiyetleri raporla**

Run: `npm audit --json`
Expected: kalan zafiyetler ve nedenleri (özellikle dev bağımlılıkları) finale yazılır.

---

### Task 5: Analiz motoru (bölge, zirve, split)

**Files:**
- Create: `src/utils/activityAnalysis.js`
- Test: `tests/activityAnalysis.test.js`
- Modify: `package.json` (`test:analysis` script)

**Interfaces:**
- Produces:
  - `buildZoneDistribution({ streams, bounds, metric, maxValue }) -> { metric, totalSeconds, zones: ZoneRow[], source: 'stream'|'none' }`
  - `buildPeaks({ streams, durations, metrics }) -> { heartrate: PeakRow[], watts: PeakRow[], velocity_smooth: PeakRow[] }`
  - `buildDistanceSplits({ streams, splitMeters }) -> SplitRow[]`
  - `buildActivityAnalysis({ activityId, activity, streams }) -> { activityId, available, zones, peaks, splits }`
  - `normalizeHeartRateBounds(activity)`, `normalizePowerBounds(activity)` (yardımcı, test edilebilir)
- Consumes: Intervals.icu stream formatı: `[{ type, data }]`; süreler saniye, mesafe metre, hız m/s.

- [ ] **Step 1: Failing testleri yaz**

`tests/activityAnalysis.test.js`:
- 10 saniyelik HR stream ve `[120,140,160,180,200]` sınırları → 5 bölgede 2'şer saniye, %20'şer.
- `time` aralıkları düzensizse ağırlıklar zaman farkından hesaplanır.
- 2 s ve 3 s peak: HR `[100,110,120,130,140,150]` → 145 ve 140.
- Güç `[200,300,400,100]` için 2 s peak → 350 W.
- Hız `[2,3,4,5]` için 2 s peak → 4.5 m/s ve `paceSecondsPerKm ≈ 222.2`.
- 1000 m split: 2000 m / 480 s → 2 split, her biri 240 s, pace 240 s/km.
- Son kısmi split: 2500 m / 600 s → 2 tam + 500 m kısmi split.
- Stream yoksa `buildActivityAnalysis` boş sonuç döner, hata fırlatmaz.
- `icu_power_zones: [55,75,90,105,120,150,200]` + `icu_ftp: 200` → watt sınırları `[110,150,180,210,240,300,400]`.
- `icu_hr_zones` yoksa nabız bölgeleri boş kalır (uydurma yok).

- [ ] **Step 2: Testleri çalıştır, kırmızı olduğunu gör**

Run: `node --test tests/activityAnalysis.test.js`
Expected: FAIL — modül yok.

- [ ] **Step 3: Saf modülü yaz**

`numberOrNull` ve `getStreamData` yardımcıları; zone ağırlığı `time` farklarından (0–30 s aralığında, yoksa 1 s); peak'ler 1 Hz örnekleme varsayımıyla `Math.round(duration)` pencereli kayan ortalama; split'ler mesafe eşiklerinde zaman interpolasyonu. Tüm çıktılar sonlu sayı veya `null`; NaN/Infinity istemciye gitmez.

- [ ] **Step 4: Testleri yeşile al**

Run: `node --test tests/activityAnalysis.test.js`
Expected: PASS.

- [ ] **Step 5: `test:analysis` script'ine ekle**

`tests/activityAnalysis.test.js` dosyasını script'e ekle.

---

### Task 6: Analiz payload'ı, sunucu endpoint'i ve istemci çağrısı

**Files:**
- Modify: `server/dashboardData.js`
- Modify: `server/index.js`
- Modify: `src/services/intervalsApi.js`
- Test: `tests/dashboardData.test.js`
- Test: `tests/serverSecurity.test.js` (fake upstream ile endpoint testi)

**Interfaces:**
- Produces:
  - `createActivityAnalysisPayload({ activityId, activity, streams }) -> { activityId, activity, available, zones, peaks, splits }`
  - `GET /api/activities/:activityId/analysis`
  - `getActivityAnalysis(activityId, signal)` (istemci)
- Consumes: Task 5'in `buildActivityAnalysis` fonksiyonu.

- [ ] **Step 1: Failing payload testlerini yaz**

`tests/dashboardData.test.js`:
- `createActivityAnalysisPayload` activity'den yalnızca `id`, `name`, `type`, `startDate`, `distance`, `movingTime` alanlarını taşır; `icu_api_key` gibi alanları sızdırmaz.
- Geçersiz `streams` dizisi hata fırlatır.
- Stream yoksa payload `available` alanında tümü `false` ve boş koleksiyonlar döner.

- [ ] **Step 2: Kırmızıyı gör**

Run: `node --test tests/dashboardData.test.js`
Expected: FAIL — export yok.

- [ ] **Step 3: Payload builder'ı yaz**

`server/dashboardData.js` içine `createActivityAnalysisPayload` ekle; `activity` özetini sanitize et, `buildActivityAnalysis` sonucunu birleştir. `activityId` `^i\d+$` değilse `TypeError` fırlat.

- [ ] **Step 4: Sunucu endpoint'ini ekle**

`server/index.js`:
1. Kimlik bilgisi ve activity ID doğrulaması.
2. `/activity/{id}` ile sahiplik kontrolü.
3. `types=time,distance,heartrate,watts,velocity_smooth,altitude` stream isteği.
4. `createActivityAnalysisPayload` yanıtı.
5. Hata durumunda `detail` sızdırmayan 502/4xx JSON.

- [ ] **Step 5: Fake upstream testini yaz**

`tests/serverSecurity.test.js` içinde fake upstream:
- `/athlete/i123` → `{ name: 'Test' }`
- `/activity/i100` → `{ id: 'i100', icu_athlete_id: 'i123', icu_hr_zones: [120,140,160,180,200] }`
- `/activity/i100/streams` → test stream'leri
- API'den `/api/activities/i100/analysis` → 200; `zones.heartrate.zones.length === 5`; `splits.length > 0`; `peaks.heartrate` dolu.

- [ ] **Step 6: İstemci fonksiyonunu ekle**

`src/services/intervalsApi.js`:
- Sunucu modunda `request(`/api/activities/${id}/analysis`)`.
- Shareable modda activity + streams çekip `createActivityAnalysisPayload` ile aynı sonucu üret.

- [ ] **Step 7: Yeşile al**

Run: `npm run test:analysis` ve `npm run test:security`
Expected: PASS.

---

### Task 7: `/lab` arayüzü ve rota

**Files:**
- Create: `src/lab/LabApp.jsx`
- Create: `src/lab/lab.css`
- Modify: `src/main.jsx`
- Modify: `src/components/Dashboard.jsx`
- Modify: `src/Dashboard.css`
- Modify: `.env.example`
- Modify: `README.md`

**Interfaces:**
- Produces: `LabApp` React bileşeni; `/lab` rotası; dashboard header'da `Lab` ve `Yönetim` bağlantıları.
- Consumes: `getDashboardData`, `getActivityAnalysis`, `normalizeActivities`, `formatDistance`, `formatDuration`, `formatPace`; Task 5 çıktı şeması.

- [ ] **Step 1: Lab bileşenini yaz**

Durumlar: `loading`, `error`, `activities`, `selectedId`, `analysisLoading`, `analysisError`, `analysis`. Etkinlik seçimi + "Analizi yükle" düğmesi. Bölge barları, zirve tablosu, split tablosu. Stream yoksa açıklayıcı boş durum. `aria-live` ile yükleme/hata duyurusu. `/` bağlantısı ve "Deneysel" rozeti.

- [ ] **Step 2: Lab CSS'ini yaz**

Mevcut `:root` değişkenlerini kullan; kart, bar, tablo ve responsive stiller; koyu tema otomatik. `prefers-reduced-motion` desteği.

- [ ] **Step 3: Rotayı ekle**

`src/main.jsx`:
```jsx
const path = window.location.pathname.replace(/\/+$/, '')
const labEnabled = import.meta.env.VITE_LAB_MODE !== 'false'
const isLab = path === '/lab' && labEnabled
ReactDOM.createRoot(...).render(<React.StrictMode>{isLab ? <LabApp /> : <App />}</React.StrictMode>)
```

- [ ] **Step 4: Dashboard bağlantılarını ekle**

Header'a `<a href="/lab">Lab</a>` ve `<a href="/yonetim.html" target="_blank" rel="noreferrer">Yönetim</a>` ekle; `.header-link` stilini `Dashboard.css`'e ekle.

- [ ] **Step 5: Derleme ve rota doğrulaması**

Run: `npm run build`
Expected: build başarılı; `dist/yonetim.html` kopyalanmış.

Run (dev sunucu açıkken): `node -e "fetch('http://127.0.0.1:3000/lab').then(r=>console.log(r.status))"`
Expected: `200`.

---

### Task 8: Bağımsız yönetim paneli

**Files:**
- Create: `public/yonetim.html`

**Interfaces:**
- Produces: `/yonetim.html`; localStorage anahtarı `fitness-dashboard-yonetim-v1`; görev kimlikleri `w1-t1` biçiminde.
- Consumes: yok.

- [ ] **Step 1: 8 haftalık içeriği yaz**

Haftalar: güvenlik temeli, test altyapısı, CI/kalite kapıları, bağımlılık/performans, UX/erişilebilirlik, lab olgunlaştırma, repo faz 2, sürüm/bakım. Her haftada 4–6 somut görev, öncelik etiketi ve "bitti" tanımı.

- [ ] **Step 2: Etkileşimi ekle**

Checkbox değişiminde localStorage'a yaz; genel ve haftalık ilerleme çubuklarını güncelle; `role="progressbar"` ve `aria-valuenow` kullan. "Sıfırla" ve "Yazdır" düğmeleri; sıfırlama `confirm()` istesin. Sayfa yüklenirken kayıtlı durumu geri yükle.

- [ ] **Step 3: Erişilebilirlik ve çevrimdışılık**

Harici kaynak yok; `lang="tr"`, semantik `header/main/section`, `fieldset/legend`, klavye odak stilleri, koyu tema, `@media print`. localStorage erişilemezse panel çalışmaya devam etsin ve uyarı göstersin.

- [ ] **Step 4: Doğrula**

Run: `npm run build`
Expected: `dist/yonetim.html` oluşur.

Run (dev sunucu açıkken): `node -e "fetch('http://127.0.0.1:3000/yonetim.html').then(r=>console.log(r.status))"`
Expected: `200`.

---

### Task 9: Dokümantasyon ve final doğrulama

**Files:**
- Modify: `README.md`
- Modify: `KULLANIM-KILAVUZU.md`
- Modify: `.env.example`
- Modify: `package.json`

**Interfaces:**
- Produces: güncel kullanım/kurulum/güvenlik dokümantasyonu.
- Consumes: Task 1–8 çıktıları.

- [ ] **Step 1: README'yi güncelle**

Lab rotası, yönetim paneli, yeni kimlik konumu/şifreleme, `CREDENTIAL_ENCRYPTION_KEY`, `FITNESS_DASHBOARD_DATA_DIR`, `VITE_LAB_MODE`, kalan npm audit durumu. Eski GPS/İzler anlatımını kaldır.

- [ ] **Step 2: Kullanım kılavuzunu düzelt**

"İzler / harita" maddesini kaldır; kimlik saklama bölümünü AES-256-GCM ve `%APPDATA%` konumuyla güncelle; lab ve yönetim paneli kısa açıklamalarını ekle.

- [ ] **Step 3: Tüm testleri çalıştır**

Run: `npm run test:analysis`
Expected: tüm testler PASS.

Run: `npm run test:security`
Expected: tüm testler PASS.

- [ ] **Step 4: Derle**

Run: `npm run build`
Expected: başarılı; `dist/yonetim.html` var.

- [ ] **Step 5: Canlı doğrulama**

Dev sunucuyu yeniden başlat (server değişiklikleri için). Sonra:
- `GET http://127.0.0.1:8787/api/health` → 200, `x-powered-by` yok.
- `POST http://127.0.0.1:8787/api/settings` CSRF başlığı olmadan → 403.
- `GET http://127.0.0.1:3000/lab` → 200.
- `GET http://127.0.0.1:3000/yonetim.html` → 200.
- Gerçek bir etkinlik için `/api/activities/<id>/analysis` → 200 ve `zones/peaks/splits` dolu (ya da stream yoksa temiz boş sonuç).

- [ ] **Step 6: Kimlik taşımasını doğrula**

Sunucu ilk açılışta eski `.local/credentials.json` dosyasını şifreli yeni konuma taşır ve eskiyi siler. Kontrol:
- `%APPDATA%\fitness-dashboard\credentials.json` var, `encrypted: true`.
- `.local/credentials.json` yok.
- Yeni dosyada API anahtarı düz metin geçmiyor.

Expected: üçü de doğru; değilse sunucu logunu ve migration fonksiyonunu incele.

---

## Self-Review Notları

- Kapsam üç bağımsız alt sisteme ayrıldı ama tek plan içinde tutuldu; her görev kendi test/doğrulama döngüsünü taşıyor.
- Güvenlik düzeltmeleri ana uygulamada; lab özelliği `/lab` ile izole; yönetim paneli ayrı HTML.
- Test edilmeyen tek alan gerçek Intervals.icu yanıt şeması; lab endpoint'i gerçek veriyle smoke test edilecek, stream yoksa temiz boş sonuç dönecek.
- Kimlik taşıma testleri gerçek `.local/credentials.json` dosyasına dokunmaz; `FITNESS_DASHBOARD_DATA_DIR` izolasyonu kullanır.
