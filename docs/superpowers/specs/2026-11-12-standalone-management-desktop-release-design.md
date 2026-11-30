# Bağımsız Yönetim Paneli ve 1.2.0 Masaüstü Sürümü — Tasarım

## Amaç

Antrenman panelini arkadaşlarla paylaşılabilir tutmak; mühendislik/bakım yönetim panelini panelin dışına, tek başına açılabilen ayrı bir HTML dosyasına taşımak; Lab ekranındaki güç bölümünü kaldırmak; kök projeyi Windows Setup ve portable EXE olarak paketlemek ve 1.2.0 çıktılarını `Antrenman-Paneli-Son-Surumler` klasörüne eklemek.

Bu iş, mevcut güvenlik sertleştirmesini ve Lab analiz motorunu korur; yeni bir ürün yönü açmaz.

## Hedefler

1. **Bağımsız yönetim paneli**
   - `public/yonetim.html` dosyası `management/yonetim.html` altına taşınır.
   - Panel ana uygulamadan, `dist` çıktısından ve Windows paketinden tamamen çıkarılır.
   - Dashboard başlığındaki **Yönetim** bağlantısı kaldırılır; `/yonetim.html` rotası sunulmaz.
   - Panel tek dosya olarak çevrimdışı açılır; 8 haftalık görev listesini, ilerleme çubuğunu, yazdırma ve sıfırlama özelliklerini korur.
   - İlerleme `fitness-dashboard-yonetim-v1` anahtarıyla yalnızca tarayıcının `localStorage` alanında tutulur.
   - Panelde dashboard'a dönüş bağlantısı bulunmaz; panelin bağımsız olduğunu söyleyen kısa bir not bulunur.
   - Yayın klasörüne `Yonetim-Paneli.html` adıyla kopyalanır.

2. **Lab'dan güç bölümünün kaldırılması**
   - Lab yalnızca nabız bölgeleri, zirve değerler (nabız/pace) ve kilometre split'lerini gösterir.
   - Analiz motoru güç bölgesi, FTP, watt zirvesi ve `available.power` üretmez.
   - Sunucu ve istemci, analiz için Intervals.icu'dan `watts` stream'i istemez.
   - Güçle ilgili testler kaldırılır; güç verisi gönderilse bile çıktıya girmediğini doğrulayan test eklenir.

3. **Kök projede güvenli masaüstü uygulaması**
   - Mevcut `server/index.js` monolotik yapısı `createDashboardApp` + `startDashboardServer` olarak ayrılır; CLI davranışı korunur.
   - Electron ana süreci, rastgele portta yalnızca `127.0.0.1` dinleyen yerel sunucuyu başlatır ve `dist` klasörünü sunar.
   - Her açılışta rastgele bir uygulama tokenı üretilir; token preload/IPC ile yalnızca renderer'a verilir ve `/api` isteklerinde `x-app-token` olarak gönderilir.
   - Host allowlist, Origin kontrolü, CSRF başlığı, hız sınırı, güvenlik başlıkları ve hata ayrıntısı gizleme korunur.
   - Kimlik bilgileri mevcut AES-256-GCM deposunda, `%APPDATA%\fitness-dashboard\` altında kalır; eski düz metin dosya aynı doğrulama kurallarıyla taşınır.
   - Electron penceresinde `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false` kullanılır; dış bağlantılar sistem tarayıcısında açılır.

4. **1.2.0 çıktıları**
   - Paylaşılabilir tek HTML dosyası, derlenmiş `dist` varlıklarından Node betiğiyle yeniden üretilir.
   - Windows Setup ve portable EXE `electron-builder` ile üretilir.
   - Kullanım kılavuzu güncellenir ve Edge ile PDF'e basılır.
   - Çıktılar `Antrenman-Paneli-Son-Surumler` klasörüne kopyalanır; mevcut 1.1.0 dosyaları korunur.
   - Yayın klasöründe en az şu dosyalar bulunur:
     - `Antrenman Paneli Setup 1.2.0.exe`
     - `AntrenmanPaneli-1.2.0-portable.exe`
     - `Antrenman-Paneli-Paylasilabilir.html`
     - `Yonetim-Paneli.html`
     - `KULLANIM-KILAVUZU.pdf`
     - Önceki 1.1.0 dosyaları

## Hedef Olmayanlar

- Lab'a yeni güç/FTP özelliği eklemek.
- Yönetim panelini dashboard içinde bir sekme veya rota olarak tutmak.
- Yönetim panelini ayrı bir Electron uygulaması yapmak.
- Sunucuyu internete/ağa açmak, kullanıcı hesapları veya bulut senkronizasyonu eklemek.
- Vite 8'e geçiş veya kalan `npm audit` bulgularını bu işte kapatmak.
- Otomatik güncelleme, kod imzalama, mağaza yayını veya kurumsal dağıtım.
- Git deposu başlatmak, commit/PR üretmek.
- 236 MB'lık eski `Antrenman-Paneli-Son-Surumler.rar` arşivini yeniden oluşturmak.
- Dashboard'ın görsel tasarımını yeniden yapmak.

## Anti-Hedefler

- Yönetim panelinin arkadaşlara giden HTML veya EXE içinde kalması.
- Dashboard'da yönetim bağlantısının görünmesi.
- Yayın paketinde API anahtarı, kimlik dosyası, kişisel antrenman verisi veya `.env` bulunması.
- Masaüstü sunucusunun loopback dışında dinlemesi veya token olmadan `/api` erişimi sunması.
- Lab'da güç verisi varmış gibi sahte bölge/zirve üretilmesi.
- 1.1.0 yayın dosyalarının silinmesi veya üzerine yazılması.
- Yönetim panelinin `localStorage` anahtarının değişmesi.

## Kısıtlar

- Proje bir Git deposu değil; dosya silmeleri geri alınamaz. OneDrive'ın silinen dosyaları geri getirme ihtimali nedeniyle taşıma sonrası `public/yonetim.html` tekrar kontrol edilir.
- Mevcut Node.js 26.13.0, Electron 45.2.2 ve electron-builder 26.18.0 ile uyumludur.
- Kök projede Vite 5 kullanılıyor; bu iş Vite sürümünü değiştirmez.
- Electron ve electron-builder kök `package.json`'a eklenecek; `Dasboard1` yalnızca referans olarak kalacak.
- Windows paketleme çıktısı `release-build/` altında üretilecek; yayın klasörü ayrı kalacak.
- Edge `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe` PDF üretimi için kullanılabilir.
- Yönetim paneli harici CDN, font, script veya ağ isteği kullanmaz.
- Paylaşılabilir HTML kişisel veri/API anahtarı içermez; API anahtarı yalnızca açık sekmenin belleğinde tutulur.
- Kullanıcıya ait mevcut kimlik bilgileri `%APPDATA%\fitness-dashboard\credentials.json` ve `credential.key` dosyalarında şifreli olarak duruyor.

## Yaklaşımlar

### 1. Yönetim paneli biçimi

- **Ayrı tek HTML dosyası (seçilen):** En küçük dağıtım yükü, çevrimdışı çalışma, dashboard'dan tam ayrışma. Kullanıcı dosyayı çift tıklayarak açar. `localStorage` dosya origin'inde çalışır; tarayıcı kısıtlarsa panel oturum içi çalışır ve uyarı gösterir.
- **Dashboard içinde rota (reddedildi):** Arkadaşlara giden pakette yönetim kodunun kalmasına ve bağlantı gizleme hatasına açık.
- **Ayrı Electron uygulaması (reddedildi):** Kullanıcı daha önce bağımsız HTML'i seçti; ikinci bir kurulum/paket bakım yükü getirir.

### 2. Masaüstü paketleme kaynağı

- **Kök projede birleştirme (seçilen):** Tek `package.json`, tek `dist`, tek güvenlik modeli. `Dasboard1`'deki çalışan Electron kabuğu, token ve statik sunucu deseni kök projeye taşınır; eski güvenlik açıkları taşınmaz.
- **`Dasboard1`'i paketleme kaynağı olarak tutmak (reddedildi):** İki ayrı kod tabanı, iki güvenlik modeli ve sürüm kayması riski.
- **Ayrı paketleme deposu (reddedildi):** Bu proje için gereksiz karmaşıklık.

### 3. Masaüstünde kimlik saklama

- **Mevcut AES-256-GCM deposu, `%APPDATA%\fitness-dashboard\` (seçilen):** Kullanıcının hâlihazırdaki kimlik bilgileri korunur; web API ve masaüstü aynı dosyayı kullanır. Anahtar ciphertext'in yanında durur; bu, mevcut tasarımın bilinen sınırıdır, ancak dosya düz metin değildir ve OneDrive dışındadır.
- **Electron `safeStorage` + `userData` (reddedildi):** Daha güçlü olabilir, fakat mevcut kimliklerin yeniden girilmesini gerektirir ve iki ayrı kimlik konumu yaratır. İleride ayrı bir geçiş işi olarak değerlendirilebilir.

### 4. Paylaşılabilir HTML üretimi

- **Derlenmiş `dist`'ten Node betiği (seçilen):** Sürüm çıktısı tekrarlanabilir; tarayıcıda düğmeye basmaya bağlı kalmaz.
- **Yalnızca tarayıcıdaki indirme düğmesi (reddedildi):** Yayın klasörü için otomatik ve doğrulanabilir üretim sağlamaz.
- **Elle bakımı yapılan snapshot (reddedildi):** Kaynakla senkron kalması güvenilir değil.

### 5. Yayın birleştirme

- **Betikli kopyalama + doğrulama (seçilen):** `release:build` tek komutu; kopyalama sonrası dosya boyutu, kişisel veri, `dist`/asar içeriği ve yönetim paneli sızıntısı denetlenir.
- **Elle kopyalama (reddedildi):** Hata ve unutma riski yüksek.

## Ayrıntılı Tasarım

### A. Dosya yerleşimi

```text
management/yonetim.html              # bağımsız yönetim paneli kaynağı
electron/main.mjs                    # Electron ana süreci
electron/preload.cjs                 # yalnızca token veren preload
server/app.js                        # createDashboardApp + API rotaları
server/start.js                      # startDashboardServer + closeServer
server/index.js                      # CLI giriş noktası (mevcut davranış)
scripts/build-shareable.mjs          # dist -> paylaşılabilir HTML
scripts/build-guide-pdf.mjs          # Markdown -> HTML -> Edge PDF
scripts/prepare-release.mjs          # yayın klasörü kopyalama + doğrulama
build/icon.png                       # electron-builder uygulama ikonu
```

`public/` klasörü boş kalırsa kaldırılır. `public/yonetim.html` hiçbir build çıktısında görünmemelidir.

### B. Yönetim paneli

- Kaynak `management/yonetim.html` olur; `public/` altından çıkar.
- Başlık ve alt bilgi 1.2.0 kapsamına göre güncellenir.
- Üstteki `← Panele dön` bağlantısı kaldırılır. Yerine `Bağımsız dosya — bu panel dashboard'dan ayrı açılır.` notu eklenir.
- 8 haftalık yol haritası korunur; görev kimlikleri (`w1-t1` vb.) mümkün olduğunca korunur ki mevcut `localStorage` işaretleri kaybolmasın.
- İçerik güncellemeleri:
  - Hafta 3: derleme kontrolü `dist/yonetim.html` yerine yalnızca `dist/index.html` ve asset'leri doğrular; yönetim panelinin `dist` dışında olduğunu kontrol eder.
  - Hafta 6: güç/FTP senaryosu yerine Lab'ın güç bölümünün kaldırıldığını ve `watts` isteği yapılmadığını doğrulayan görev gelir.
  - Hafta 7: paketleme görevi Setup, portable, paylaşılabilir HTML ve ayrı `Yonetim-Paneli.html` çıktısını kapsar.
  - Hafta 8: sürüm numarası 1.2.0, ayrı yönetim dosyası ve kullanım kılavuzu/PDF güncellemesi.
- Görev sayısı 40 ve hafta sayısı 8 olarak korunur; her haftanın "bitti" tanımı güncel kapsamla uyumludur.
- `localStorage` anahtarı değişmez. Eski kayıtlardaki bilinmeyen görev kimlikleri yok sayılır; bilinen kimlikler korunur.
- Panelde `fetch`, `XMLHttpRequest`, harici `src`/`href` veya dashboard bağlantısı bulunmaz.
- Yazdırma stilleri (`@media print`) korunur; yazdırma ve sıfırlama düğmeleri çalışır.
- Yayın kopyası `Yonetim-Paneli.html` adını alır; kaynak dosya adı `yonetim.html` olarak kalır.

### C. Lab'dan güç kaldırma

`src/utils/activityAnalysis.js`:

- `DEFAULT_PEAK_METRICS` yalnızca `['heartrate', 'velocity_smooth']` olur.
- `normalizePowerBounds` ve güç bölgesi üretimi kaldırılır.
- `buildZoneDistribution` yalnızca verilen metrik adını kullanır; özel `power -> watts` eşlemesi kalkar.
- `buildActivityAnalysis` çıktısı:
  - `available`: `time`, `heartrate`, `distance`, `velocity`, `altitude`.
  - `zones`: yalnızca `heartrate`.
  - `peaks`: yalnızca `heartrate`, `velocity_smooth`.
  - `splits`: değişmez.
- Güç stream'i gönderilse bile çıktıda güç alanı oluşmaz.

`src/lab/LabApp.jsx`:

- `AVAILABILITY` listesinden `power` çıkar.
- `Güç bölgeleri` kartı ve `ZoneCard` çağrısı kaldırılır; nabız kartı tek başına kalır.
- Zirve tablosundan `Güç` sütunu ve `watts` aramaları kaldırılır.
- Açıklama metinleri "nabız bölgeleri, zirve değerler ve kilometre split'leri" olur.

`server/index.js` / `server/app.js`:

- Analiz stream isteği `time,distance,heartrate,velocity_smooth,altitude` olur; `watts` çıkar.
- Tur/interval stream isteği zaten `watts` içermiyor; değişmez.

`src/services/intervalsApi.js`:

- Paylaşılabilir moddaki analiz stream isteğinden `watts` çıkar.
- Yerel API isteğine desktop token desteği eklenir (aşağıda).

`tests/activityAnalysis.test.js` ve `tests/serverSecurity.test.js`:

- Güç normalize testi kaldırılır.
- Dolu analiz testinde `available.power`, `zones.power`, `peaks.watts` bulunmadığı doğrulanır.
- Sahte Intervals.icu upstream'i, stream isteğinde `watts` görürse hata döndürür; böylece sunucunun güç istemediği sözleşme olarak test edilir.
- Paylaşılabilir mod analiz testi, `watts` istemediğini ve çıktıda güç alanı olmadığını doğrular.

Not: `src/utils/watchModel.js` içindeki genel güç yeteneği bu kapsamın dışındadır; dashboard'da bir güç bölümü render etmiyor. Lab dışındaki saat yetenek modeli değiştirilmez.

### D. Sunucu mimarisi

`server/app.js`:

```js
createDashboardApp({
  credentialStore,
  authToken = '',
  staticDir = '',
  allowedOrigins = [],
  allowedHostPort = null,       // null: herhangi bir yerel port
  intervalsApiBaseUrl,
  rateLimitWindowMs,
  rateLimitMax,
  verifyCredentials,
  logger = console,
})
```

- `credentialStore` yoksa `TypeError`.
- Middleware sırası:
  1. `x-powered-by` kapatılır.
  2. Güvenlik başlıkları (`nosniff`, `no-referrer`, `DENY`, `no-store`).
  3. Host kontrolü: yalnızca `localhost`, `127.0.0.1`, `[::1]`; `allowedHostPort` verilmişse port eşleşmeli, `null` ise herhangi bir yerel port kabul edilir.
  4. Origin kontrolü: Origin yoksa geç; aynı origin ise geç; `allowedOrigins` listesindeyse geç; aksi halde 403.
  5. CORS: yalnızca yapılandırılmış origin'ler için.
  6. `express.json({ limit: '32kb' })`.
  7. `/api` token kontrolü: `authToken` boşsa atlanır; `x-app-token` veya `Authorization: Bearer` eşleşmezse 401.
  8. CSRF: güvenli olmayan metotlarda `X-Requested-With: XMLHttpRequest` yoksa 403.
  9. Hız sınırı.
  10. API rotaları.
  11. `/api` 404 JSON.
  12. `/yonetim.html` ve `/yonetim` için açık 404 (SPA fallback'e düşmesin).
  13. `staticDir` varsa statik dosyalar ve GET/HTML SPA fallback.
  14. JSON hata yakalayıcı.
- `/api/health`, `/api/settings`, `/api/dashboard`, `/api/activities/:id/intervals`, `/api/activities/:id/analysis` mevcut davranışlarını korur; hata mesajları sanitize edilir.
- `createIntervalsClient` ve `verifyIntervalsCredentials` `app.js`'den export edilir; `server/index.js` bunları kullanır.
- `allowedHostPort: null` yalnızca rastgele portlu masaüstü sunucusu için kullanılır; CLI sabit portu geçirir.

`server/start.js`:

- `startDashboardServer(options)` uygulamayı oluşturur, `http.createServer` ile dinler, `{ server, port, url }` döndürür.
- Varsayılanlar: `host: '127.0.0.1'`, `port: 0`, `allowedHostPort: null`, `allowedOrigins: []`.
- `closeServer(server)` mevcut desenle kapatır.

`server/index.js`:

- `dotenv/config` korunur.
- Kimlik yolu/şifreleme/taşıma aynı kalır.
- `createDashboardApp` çağrısına `allowedOrigins`, `allowedHostPort: port`, `intervalsApiBaseUrl`, rate limit ayarları geçirilir.
- `app.listen(port, '127.0.0.1')` yerine `startDashboardServer` kullanılabilir; log ve sinyal kapatma davranışı korunur.
- Geliştirme API'si 8787'de, yalnızca loopback'te çalışmaya devam eder.

### E. Electron kabuğu

`electron/main.mjs`:

- `authToken = crypto.randomBytes(32).toString('hex')`.
- Kimlik deposu:
  - `getCredentialPaths({ rootDir: app.getAppPath() })`
  - `createCredentialEncryption({ keyFilePath: keyPath })`
  - `createCredentialStore({ filePath, legacyFilePath, encrypt, decrypt })`
  - Başlangıçta `migrateLegacyCredentials`.
- Sunucu:
  - `staticDir: path.join(app.getAppPath(), 'dist')`
  - `allowedOrigins: []`
  - `allowedHostPort: null`
  - `host: '127.0.0.1'`, `port: 0`
- Pencere:
  - 1280x860, minimum 960x640, `autoHideMenuBar`, uygulama başlığı.
  - `webPreferences`: preload, `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`.
  - `setWindowOpenHandler` ve `will-navigate`: uygulama origin'i dışındaki http/https adresleri `shell.openExternal` ile açar, pencere açmaz.
- IPC: `app:get-token` yalnızca token döndürür.
- Smoke test (`--smoke-test`):
  - Token ile `/api/health` 200.
  - Tokensız `/api/settings` 401.
  - `/` 200 ve `#root` içeriyor.
  - `/lab` 200 ve `#root` içeriyor.
  - `/yonetim.html` 404 ve yönetim paneli metni içermiyor.
  - Sağlık yanıtında token sızıntısı yok.
  - Başarıda 0, hatada 1 ile çıkar.
- Tek örnek kilidi, `activate`, `window-all-closed`, `before-quit` kapanışı korunur.
- Başlatma hatasında kullanıcıya Türkçe hata iletişim kutusu gösterilir.

`electron/preload.cjs`:

```js
contextBridge.exposeInMainWorld('desktopApp', {
  isDesktop: true,
  getAuthToken: () => ipcRenderer.invoke('app:get-token'),
})
```

`src/services/intervalsApi.js`:

- `tokenPromise` ile token bir kez alınır.
- Yerel API isteklerinde `x-app-token` ve `X-Requested-With: XMLHttpRequest` gönderilir.
- Token yoksa (normal tarayıcı geliştirme) başlık eklenmez; mevcut davranış korunur.
- Paylaşılabilir mod doğrudan Intervals.icu'ya gider; token kullanmaz.

### F. Paketleme ve sürüm

`package.json`:

- `version: "1.2.0"`.
- `productName: "Antrenman Paneli"`.
- `description`, `author`.
- `main: "electron/main.mjs"`.
- `engines.node: "^20.19.0 || >=22.12.0"`.
- Dev dependencies: `electron ^45.2.2`, `electron-builder ^26.18.0`. Mevcut Vite 5 ve React bağımlılıkları korunur.
- Scripts:
  - `desktop`: `electron .`
  - `desktop:smoke`: `electron . --smoke-test`
  - `dist:win`: `npm run build && electron-builder --win`
  - `build:shareable`: `node scripts/build-shareable.mjs`
  - `release:build`: `npm run dist:win && npm run build:shareable && node scripts/build-guide-pdf.mjs && node scripts/prepare-release.mjs`
  - `release:prepare`: `node scripts/prepare-release.mjs`
  - `test:management`: `node --test tests/managementPanel.test.js`
  - `test:all`: `npm run test:analysis && npm run test:security && npm run test:management && npm run build`
- `build` config:
  - `appId: "com.intervals.fitnessdashboard"`.
  - `directories.output: "release-build"`.
  - `files`: `dist/**/*`, `electron/**/*`, `server/**/*`, `src/utils/**/*`, `package.json`; `.env`, `.local`, `tests`, `docs`, `management`, `scripts`, `*.test.js` hariç.
  - `win.icon: "build/icon.png"`.
  - `win.target: ["nsis", "portable"]`.
  - `nsis`: `oneClick: false`, `allowToChangeInstallationDirectory: true`, `createDesktopShortcut: true`.
  - `portable.artifactName: "AntrenmanPaneli-${version}-portable.exe"`.
  - NSIS varsayılan adı `Antrenman Paneli Setup ${version}.exe` olarak korunur.
- `build/icon.png`, `Dasboard1/build/icon.png` dosyasından kopyalanır.
- `.gitignore`: `release-build/` eklenir; `management/` kaynak olarak izlenir.
- `vite.config.js` değişmez; geliştirme proxy'si 8787'ye devam eder.

### G. Paylaşılabilir HTML üretimi

`scripts/build-shareable.mjs`:

- `dist/index.html` okunur.
- `/assets/` içeren modül script'i ve stil dosyası bulunur.
- Dosyalar UTF-8 okunur.
- `createShareableDashboardHtml({ appScript, appStylesheet })` çağrılır.
- Çıktı `Antrenman-Paneli-Paylasilabilir.html` olarak yazılır.
- Eksik asset, boş script/stil veya okunamayan dosyada açıklayıcı hata verir.
- Test edilebilirlik için `createShareableHtmlFromDist({ distDir })` ve `writeShareableHtml({ distDir, outputPath })` fonksiyonları export edilir.

### H. Yayın birleştirme

`scripts/build-guide-pdf.mjs`:

- `KULLANIM-KILAVUZU.md` dosyasını basit bir Markdown dönüştürücüyle stilli HTML'e çevirir (başlıklar, listeler, kalın metin, satır içi kod; harici bağımlılık yok).
- Geçici HTML dosyasını Edge `--headless=new --disable-gpu --no-pdf-header-footer --print-to-pdf=...` ile PDF'e basar.
- Edge yolu sabittir; yoksa anlaşılır hata verir.
- Çıktı `KULLANIM-KILAVUZU.pdf` olur.

`scripts/prepare-release.mjs`:

- Sürümü `package.json`'dan okur.
- Kaynakları doğrular:
  - `release-build/Antrenman Paneli Setup ${version}.exe`
  - `release-build/AntrenmanPaneli-${version}-portable.exe`
  - `Antrenman-Paneli-Paylasilabilir.html`
  - `management/yonetim.html`
  - `KULLANIM-KILAVUZU.pdf`
- `Antrenman-Paneli-Son-Surumler/` klasörünü oluşturur; 1.1.0 dosyalarına dokunmaz.
- 1.2.0 dosyalarını kopyalar; aynı adlı eski 1.2.0 varsa üzerine yazar.
- Kopyalama sonrası doğrular:
  - Dosya boyutları makul (EXE > 50 MB, HTML > 500 KB, yönetim > 20 KB, PDF > 100 KB).
  - Paylaşılabilir HTML'de `yonetim.html`, `fitness-dashboard-yonetim-v1`, `<athlete-name>`, `<athlete-id>` ve API anahtarı desenleri yok.
  - Yönetim HTML'inde harici `src`/`href`, `fetch`/`XMLHttpRequest` ve `href="/"` yok; `fitness-dashboard-yonetim-v1` var; 8 hafta ve 40 görev var.
  - `dist` içinde `yonetim.html` yok.
  - `release-build/win-unpacked/resources/app.asar` içinde `yonetim.html` veya `management` yok (`@electron/asar` ile).
  - Yayın klasöründe `.env`, `credentials.json`, `credential.key` veya `*.local` yok.
- Sonuçta kopyalanan dosyaları ve doğrulama özetini yazar.

### I. Dokümantasyon

`README.md`:

- Lab özelliği "nabız bölgeleri, zirve değerler ve split'ler" olur; güç kaldırılır.
- Yönetim paneli `management/yonetim.html` ve yayın kopyası `Yonetim-Paneli.html` olarak anlatılır; dashboard'da bağlantısı olmadığı ve pakete girmediği yazılır.
- Masaüstü geliştirme/çalıştırma/paketleme komutları eklenir.
- Desktop token ve loopback güvenliği kısaca açıklanır.
- 1.2.0 yayın akışı ve 1.1.0 dosyalarının korunduğu yazılır.
- Kalan `npm audit` bulguları ve Vite 8 notu korunur.

`KULLANIM-KILAVUZU.md`:

- Paket dosyaları 1.2.0 Setup/portable, paylaşılabilir HTML, ayrı `Yonetim-Paneli.html` ve PDF olarak listelenir.
- Yönetim panelinin dashboard'dan ayrı açıldığı, paket içinde dashboard'a bağlantısı olmadığı ve ilerlemenin tarayıcıda kaldığı anlatılır.
- Lab'ın güç göstermediği, nabız/pace/split odaklı olduğu yazılır.
- Sürüm bilgisi 1.2.0 olur; eski 1.1.0 dosyalarının klasörde kalabileceği belirtilir.
- "ZIP" yerine "paket klasörü" ifadesi kullanılır; mobil HTML yönergeleri korunur.

### J. Test ve doğrulama planı

**Birim/statik testler**

- `npm run test:analysis`: mevcut analiz, dashboardData, offlineSnapshot ve shareableApi testleri; güç kaldırma ve paylaşılabilir HTML üretici testleri.
- `npm run test:security`: mevcut API güvenliği ve kimlik testleri; yeni gömülü sunucu testleri.
- `npm run test:management`: yönetim paneli kaynak ve yayın kopyası denetimleri.
- Yeni `tests/desktopServer.test.js`:
  - Geçici kimlik deposu ve geçici `dist` ile sunucu başlatılır.
  - Token olmadan `/api/settings` 401; token ile 200.
  - `/` ve `/lab` 200, `#root` içerir.
  - `/yonetim.html` 404.
  - `/api/bilinmeyen` JSON 404.
  - Host/Origin/CSRF kontrolleri korunur.
  - Token yanıtta sızmaz.
- Yeni `tests/managementPanel.test.js`:
  - Dosya `management/yonetim.html` altında; `public/yonetim.html` yok.
  - Harici kaynak yok; dashboard bağlantısı yok; `localStorage` anahtarı var.
  - 8 hafta, 40 görev, yazdırma/sıfırlama düğmeleri var.
  - `watts`/güç bölgesi görev metni yok (yönetim panelinin kendisi güçten bahsetmez).
- `tests/offlineSnapshot.test.js`:
  - `createShareableHtmlFromDist` geçici `dist` ile çalışır.
  - Çıktıda harici script/link yok, `__SHAREABLE_DASHBOARD__` var.
  - Yönetim bağlantısı/anahtarı yok.

**Derleme ve masaüstü**

- `npm run build`: başarılı; `dist` içinde `yonetim.html` yok.
- `npm run desktop:smoke`: 0 dönüş; health 200, tokensız 401, `/`, `/lab` 200, `/yonetim.html` 404, token sızıntısı yok.
- `npm run release:build`: Setup, portable, paylaşılabilir HTML, yönetim HTML ve PDF üretir.
- `release-build/win-unpacked/Antrenman Paneli.exe --smoke-test` ile paketlenmiş uygulama duman testi.
- `@electron/asar` listesinde yönetim paneli/`management` yok.

**Canlı doğrulama**

- Geliştirme sunucuları yeniden başlatılır (`npm run dev:all`).
- `/api/health` 200 ve güvenlik başlıkları doğru.
- CSRF başsız POST 403.
- `/lab` 200.
- `/yonetim.html` 404.
- Gerçek etkinlik analizi 200; yanıtta `zones.power`, `peaks.watts`, `available.power` yok; split ve nabız bölgeleri var.
- Paylaşılabilir HTML Edge'de açılır; yönetim bağlantısı görünmez; ayarlar ekranı yüklenir.
- `Yonetim-Paneli.html` Edge'de çevrimdışı açılır; 8 hafta görünür; bir görev işaretlenip yenilenince korunur; sıfırlama çalışır.
- Yayın klasöründe 1.1.0 ve 1.2.0 dosyaları birlikte listelenir.
- Yayın klasöründe kişisel veri/anahtar bulunmaz.

## Riskler ve Açık Noktalar

- **Kod imzalama yok:** Windows SmartScreen uyarısı beklenir; kılavuzda açıklanır.
- **`file://` ve `localStorage`:** Bazı tarayıcılar dosya origin'inde depolamayı kısıtlayabilir. Panel bu durumda oturum içi çalışır ve uyarı gösterir. Edge ile doğrulanır.
- **Kimlik anahtarı ciphertext yanında:** Mevcut tasarımın bilinen sınırıdır; bu işte değiştirilmez. `safeStorage` geçişi ayrı bir iş olarak not edilir.
- **OneDrive silme geri getirme:** `public/yonetim.html` taşındıktan sonra tekrar belirirse build öncesi kontrol edilir.
- **Elektron indirmesi:** Electron/electron-builder kök projeye eklenince ilk `npm install` büyük indirme yapabilir; önbellek mevcut.
- **NSIS dosya adı:** electron-builder varsayılanı `Antrenman Paneli Setup 1.2.0.exe` olmalıdır; üretim sonrası ad doğrulanır.
- **Vite 5 uyarısı:** Ana JS chunk ~678 KB uyarısı bu kapsamda giderilmez; yayın engeli değildir.
- **Eski `.rar`:** Yeniden üretilmez; yalnızca klasör güncellenir.

## Yapıcıya Bırakılanlar

- Yönetim paneli CSS'i ve görev metinlerinin son yazımı.
- Sunucu app factory'sindeki hata mesajlarının mevcut Türkçe tonla birebir uyumu.
- Edge PDF komutunun Windows'ta yol/quoting ayrıntıları.
- Release doğrulama betiğinin okunabilir çıktı biçimi.
- Test fixture'larının dosya adları ve yardımcı fonksiyonları.
- Electron pencere boyutu/menü ayrıntıları (mevcut çalışan kabuk örnek alınır).
