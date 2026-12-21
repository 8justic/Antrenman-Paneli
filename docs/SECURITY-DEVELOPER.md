# Geliştirici Güvenlik Dokümantasyonu

Bu dosya, Fitness Dashboard (Antrenman Paneli) projesinin güvenlik mimarisini, mevcut korumaları ve geliştiriciye yönelik iş kurallarını açıklar. Tüm açıklamalar Türkçedir; kod ve test isimleri İngilizcede bırakılmıştır (kod tabanına uygun).

## 1. Genel bakış

Uygulama üç katmandan oluşur:

- **React 18 + Vite arayüzü** (`src/`, `:3000` veya Electron içeriği)
- **Express 5 API sunucusu** (`server/`, varsayılan `:8787`, yalnızca `127.0.0.1`)
- **Electron masaüstü uygulaması** (`electron/`, yerel sunucuyu barındırır)

API ve arayüz varsayılan olarak yalnızca bu bilgisayardan erişilebilirdir. API'yi asla doğrudan ağa, tünele veya ters vekile açmayın. API uç noktalarında kullanıcı kimlik doğrulaması yoktur; erişim kontrolü Host başlığı, Origin/CORS ve CSRF başlığı ile yapılır.

## 2. API güvenlik katmanları

Tüm kontrollere `server/apiSecurity.js` ve `server/app.js` dosyalarında bakabilirsiniz.

### 2.1 Host başlığı izin listesi (`isAllowedHost`)

Her istek için `Host` başlığı kontrol edilir. İzin verilen sunucu isimleri `localhost`, `127.0.0.1`, `[::1]` şeklindedir. Port belirtilmişse, sunucu portu ile eşleşmelidir. Uygun olmayan bir Host başlığına sahip istekler `403` ile reddedilir.

**Geliştirici kuralı:** `Host` başlığı güvenlik sınırı için tek gerçek kaynaktır. `X-Forwarded-Host` gibi başlıklar Express'te "trust proxy" etkin olmadığı için güvenlik kararı üzerinde etkili değildir (test: `API Host allowlist is not bypassed by X-Forwarded-Host`).

### 2.2 Origin / CORS kontrolü (`isLocalOrigin`, `cors`)

Tarayıcı kaynakları (`Origin` başlığı) izinli origin listesine (`CLIENT_ORIGIN`) karşı kontrol edilir. Varsayılan liste `localhost` ve `127.0.0.1` için Vite portları `3000`-`3002` ile önizleme portu `4173`'ü kapsar; böylece port çakışmalarında Vite'ın seçtiği yedek geliştirme portu da çalışır. İzin verilmeyen kaynaklar `403` döner. Masaüstü modunda (`authToken` tanımlıysa) yerel kaynaklar kabul edilir.

`cors` middleware aynı izinli kaynaklarla yapılandırılmıştır.

### 2.3 CSRF koruması (`requireCsrfHeader`)

Durum değiştiren istekler (`POST`, `PUT`, `DELETE`, `PATCH` gibi; `GET`/`HEAD`/`OPTIONS` hariç) için `X-Requested-With: XMLHttpRequest` başlığı zorunludur. Bu başlık eksikse `403` döner. Bu, basit tarayıcı form gönderimlerinin durum değiştiren işlemleri yapmasını engeller.

**Geliştirici kuralı:** Yeni bir durum değiştiren endpoint eklediğinizde `requireCsrfHeader` middleware'in zaten o yolda çalıştığından emin olun (şu anda tüm `/api` istekleri için global olarak etkindir).

### 2.4 İstek hızı sınırı (rate limiting)

`createRateLimiter` ile IP bazlı bir hız sınırı uygulanır (varsayılan: 60 saniyede 240 istek). Aşıldığında `429 Too Many Requests` ve `Retry-After` başlığı döner.

### 2.5 Güvenlik başlıkları

Tüm yanıtlara şu başlıklar eklenir:

- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: no-referrer`
- `X-Frame-Options: DENY`
- `Cache-Control: no-store`
- `X-Powered-By` devre dışı bırakılmıştır (`app.disable('x-powered-by')`)

İstemciye çerçeve içine alma (clickjacking), MIME türü karıştırma ve referrer sızdırması engellenir.

**Not:** Şu anda `Content-Security-Policy` (CSP) başlığı yoktur. İleriye dönük bir iyileştirme olarak CSP eklenebilir, ancak buna Vite/Electron varlıklarıyla uyumluluk testi gerekir.

## 3. Kimlik bilgileri ve şifreleme

API anahtarı ve sporcu ID'si şifrelenerek diske kaydedilir.

### 3.1 Şifreleme

`server/credentialEncryption.js`:
- Algoritma: `aes-256-gcm`
- Anahtar: 32 bayt (64 haneli hex veya 32 baytlık base64)
- Payload biçimi: `v1.iv.tag.ciphertext` (tüm parça base64)
- Anahtar kaynağı: `CREDENTIAL_ENCRYPTION_KEY` ortam değişkeni varsa o kullanılır; yoksa `credential.key` dosyası oluşturulur ve yeniden kullanılır.
- Anahtar dosyası `0o600` modunda oluşturulmaya çalışılır (Windows'ta `chmod` sınırlıdır).

`CREDENTIAL_ENCRYPTION_KEY` verilmezse yerel bir anahtar dosyası üretilir. Anahtar kaybolursa şifreli kimlik dosyası açılamaz; anahtarı güvenli bir yerde yedekleyin.

### 3.2 Depolama

`server/credentialStore.js`:
- Dosya: `%APPDATA%\fitness-dashboard\credentials.json` (Windows) veya `FITNESS_DASHBOARD_DATA_DIR` ile geçersiz kılınabilir.
- Eski düz metin `.local/credentials.json` dosyası ilk açılışta şifreli hedefe taşınır; yeni dosya doğrulanmadan eski dosya silinmez.
- Bozuk şifreli metin (`tampered ciphertext`) reddedilir ve mağaza çökmez (`get()` `null` döner).
- `clear()` hem şifreli dosyayı hem eski dosyayı siler.

### 3.3 Ortam değişkeninden kimlik

`INTERVALS_API_KEY` ve `INTERVALS_ATHLETE_ID` ortam değişkenleri üzerinden de kimlik sağlanabilir; bu dosyadaki kimlikten önce denenmez (dosya önce okunur, yoksa env kullanılır).

## 4. Hata yanıtlarının temizlenmesi

Upstream (Intervals.icu) hata ayrıntıları istemciye sızdırılmaz:

- Upstream hata mesajı günlüğe kaydedilir (`logUpstreamFailure`), ancak istemciye genel bir mesaj döner.
- 502 yanıtlarında `detail` alanı yoktur.
- Geçersiz JSON gövdesi → `400 Geçersiz JSON gövdesi.`
- Aşırı büyük istek gövdesi (`32kb` sınırı) → `413 İstek gövdesi çok büyük.`
- Genel sunucu hatası → `500 Sunucuda beklenmeyen bir hata oluştu.` (stack trace sızdırılmaz).

## 5. Intervals.ucu API istemcisi

`server/app.js` içindeki `createIntervalsClient`:
- `Authorization: Basic <base64(API_KEY:apiKey)>` başlığı ile istek atar.
- Zaman aşımı: 20 saniye.
- Etkinlik kimliği `/^i\d+$/` ile doğrulanır; eşleşmeyen kimlikler `400` döner.
- Etkinlikin kendi sporcu ID'si ile eşleşmediği durumlarda `404` döner (başkası etkinliğine erişim engellenir).

Tarayıcı tarafında (`src/services/intervalsApi.js`) API anahtarı sadece geçerli sekme belleğinde tutulur, tarayıcı kalıcı deposuna yazılmaz.

## 6. Electron masaüstü güvenliği

`electron/main.mjs`:

- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` etkindir.
- Ön komut dosyası (`preload.cjs`) üzerinden sadece sınırlı API açılır.
- Yeni pencereler (`setWindowOpenHandler`) dış URL'ler hariç reddedilir; dış URL'ler `shell.openExternal` ile açılır.
- Gezinme (`will-navigate`) dış URL'lere engel olur, dışarı açılır.
- Kimlik bilgileri Electron `safeStorage` ile şifrelenir (`safeStorage.encryptStringAsync` / `decryptStringAsync`).
- Masaüstü sunucu `127.0.0.1` üzerinde, rastgele bir portta çalışır; `x-app-token` ile iç kimlik doğrulaması yapılır.
- Token yanıtlara sızdırılmaz (daha tests: `tokenLeak: false`).

## 7. Güvenlik testlerini çalıştırma

### 7.1 Güvenlik test seti

```bash
# API güvenliği ve kimlik şifreleme testleri
npm run test:security
```

Bu komut şunları çalıştırır:
- `tests/serverSecurity.test.js` — CORS/Origin, Host başlığı, CSRF, hız sınırı, güvenlik başlıkları, upstream hata temizleme, istek boyutu sınırı, apiKey sızdırmazlığı, 활동 ID doğrulama.
- `tests/credentialStore.test.js` — AES-256-GCM şifreleme/şifre çözme, anahtar dosyası üretimi, eski dosya geçişi, bozuk şifreli metin reddetme, dosya izinleri.

### 7.2 Tüm testler

```bash
npm run test:all
```

Analiz, veri, masaüstü, paketleme ve güvenlik testlerinin hepsi.

## 8. Yeni bir güvenlik testi ekleme

1. `tests/serverSecurity.test.js` dosyasının sonuna yeni bir `test()` bloğu ekleyin.
2. `startApi(t, env)` yardımcı fonksiyonunu kullanarak ayrı bir API örneği başlatın (her test izole bir portta çalışır).
3. `request({ port, path, method, headers, body })` yardımcı fonksiyonu ile ham HTTP isteği atın.
4. `node:assert/strict` ile durum kodu, başlık ve gövdeyi doğrulayın.
5. `npm run test:security` ile çalıştırın ve tüm testlerin geçtiğinden emin olun.

Öruntü olarak mevcut testlere bakın; her test kendi `t.after` temizleme fonksiyonuyla API işlemini sonlandırır.

## 9. Dağıtım ve çalışma kuralları

- API ve arayüz yalnızca `127.0.0.1` üzerinde çalışacak şekilde tasarlanmıştır.
- API'yi bir ağ arayüzüne, tünele veya ters vekile açmayın.
- Telefon veya internet üzerinden erişim gerekiyorsa, kimlik doğrulama ve HTTPS içeren güvenli bir dağıtım yapılandırın.
- `.env` dosyası derlemeye dahil edilmez (`package.json` build.files içinde `!**/.env`).
- API anahtarı istemciye asla aktarılmaz; Express sunucusunda kalır.
- Masaüstü ve mobil tarayıcı kullanımı için güvenli bir dağıtım (kimlik doğrulama + HTTPS) gerekir.

## 10. Bağımlılık denetimi

```bash
npm audit
```

Son denetimde `npm audit`, geliştirme/derleme bağımlılıklarında 17 bulgu (15 moderate, 1 high, 1 critical) bildirdi; `npm audit --omit=dev` üretim bağımlılıklarında bulgu bildirmedi. Bulgular Vite, esbuild, vite-plugin-pwa/workbox ve electron-builder/tar araç zincirini ve geçişli bağımlılıklarını etkiliyor. `npm audit fix --force` kırıcı sürüm yükseltmeleri önerdiğinden otomatik uygulanmamalı; uyumluluk ayrı bir dalda test edilmelidir (`/yonetim.html` panelindeki 4. hafta).

CI'daki `Security Audit` işi bu ayrımı yansıtır: **kırmızıya düşüren** adım `npm audit --audit-level=high --omit=dev`, yani kullanıcıya gönderilen paketlerdir (kurulum paketinde Vite ve tar yer almaz). Araç zincirindeki bulgular ikinci bir adımda `|| true` ile raporlanır; böylece açıklar görünür kalır ama araç zinciri yükseltmesi yayın akışını bloke etmez. Araç zinciri yükseltmeleri (ör. Vite 5 → 6, tar 8) `npm run test:all` ve tam `npm run release:build` ile doğrulanmadan bu raporlama adımını zorunlu yapmaya alınmamalıdır.

Yeni bir bağımlılık eklemeden önce `npm audit` çalıştırın ve yüksek/kritik bulguları değerlendirin.

## 11. Geliştiriciye öneriler

- Yeni bir API endpointi eklerken: Host kontrolü, Origin kontrolü, CSRF (durum değiştirenler için), hız sınırı, güvenlik başlıkları zaten global middleware olarak uygulanır; ek işlem gerekmez.
- Upstream hatalarını asla doğrudan istemciye sızdırmayın; `sendUpstreamFailure`模asyonunu kullanın.
- Kullanıcı tarafından sağlanan girdileri (aktivite adı, tür, tarih vb.) `sanitizeText` ile temizleyin (denetim karakterleri kaldırılır, uzunluk sınırı uygulanır).
- Kimlik bilgilerini kodun içine sabitlemek (hardcode) yerine `.env` veya yapılandırma ekranı üzerinden girin.
- Güvenlikle ilgili bir değişiklik yaptıktan sonra her zaman `npm run test:security` ve `npm audit` çalıştırın.

## 12. Dosya haritası (güvenlikle ilgili)

| Dosya | Sorumluluk |
|-------|------------|
| `server/apiSecurity.js` | Host izin listesi, Origin kontrolü, hız sınırı, CSRF başlığı, API anahtarı doğrulama |
| `server/app.js` | Express uygulama, güvenlik başlıkları, CORS, API route'ları, hata yöneticisi |
| `server/index.js` | Sunucu giriş noktası, ortam değişkenleri, kimlik deposu başlatma |
| `server/start.js` | HTTP sunucusu oluşturma ve `127.0.0.1` üzerinde dinleme |
| `server/credentialEncryption.js` | AES-256-GCM şifreleme/şifre çözme, anahtar yönetimi |
| `server/credentialStore.js` | Kimlik dosyası okuma/yazma/temizleme, eski dosya geçişi |
| `server/appPaths.js` | Kimlik dosyası yollarını belirleme (`FITNESS_DASHBOARD_DATA_DIR` dahil) |
| `electron/main.mjs` | Electron penceresi, sandbox, safeStorage, masaüstü token kimlik doğrulama |
| `tests/serverSecurity.test.js` | API güvenlik testleri |
| `tests/credentialStore.test.js` | Kimlik şifreleme ve depolama testleri |
| `docs/SECURITY-DEVELOPER.md` | Bu dosya |
