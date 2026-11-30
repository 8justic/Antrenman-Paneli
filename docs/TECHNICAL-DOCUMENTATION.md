# Fitness Dashboard — Teknik Doküman

**Proje:** Fitness Dashboard (Antrenman Paneli)  
**Sürüm:** 1.2.1<br>
**Dil:** Türkçe  
**Son Güncelleme:** 30 Kasım 2026

---

## 1. Genel Bakış

Fitness Dashboard, Intervals.icu platformundan antrenman ve toparlanma (wellness) verilerini çeken, yerel olarak işleyen ve sade bir arayüzde gösteren bir masaüstü/web uygulamasıdır. Intervals.ucu API anahtarı ile bağlantı kurulur; veriler sadece yerel sunucuda ve tarayıcı belleğinde tutulur.

### Temel Özellikler

| Özellik | Açıklama |
|---------|----------|
| **Fitness metrikleri** | CTL, ATL, TSB, VO₂max geçmişi ve grafikleri |
| **Wellness takibi** | Dinlenik nabız, HRV, uyku skoru, adım |
| **Etkinlikler** | Antrenman kayıtları, mesafe, süre, pace, nabız |
| **Koç yorumu** | Yerel kurallarla üretilen antrenman yorumu |
| **Lab modu** | Deneysel nabız bölgeleri, zirve değerleri, kilometre splitleri (`/lab`) |
| **Yönetim paneli** | Ayrı tek dosyalık bakım paneli (`management/yonetim.html`) |
| **Paylaşılabilir uygulama** | Tek HTML dosyası, kendi API anahtarı ile kullanım |
| **Masaüstü** | Electron ile sarmalanmış yerel uygulama |

---

## 2. Mimari

Uygulama üç ana katmandan oluşur:

```
┌─────────────────────────────────────┐
│  Katman 1: Arayüz (React + Vite)    │
│  src/  →  :3000 (dev) / dist/ (prod)│
└─────────────────────────────────────┘
              ↕ HTTP (localhost:8787)
┌─────────────────────────────────────┐
│  Katman 2: API Sunucusu (Express)   │
│  server/  →  127.0.0.1:8787         │
└─────────────────────────────────────┘
              ↕ HTTPS
┌─────────────────────────────────────┐
│  Katman 3: Intervals.icu API        │
│  https://intervals.icu/api/v1       │
└─────────────────────────────────────┘
```

Elektron masaüstü uygulaması, Katman 2'yi yerel olarak barındırır ve Katman 1'i yerel sunucu üzerinden yükler.

### Teknoloji Yığını

| Bileşen | Teknoloji | Sürüm |
|---------|-----------|-------|
| Frontend | React | 18.2.0 |
| Build tool | Vite | 5.0.8 |
| Styling | CSS (CSS Variables / design tokens) | — |
| Chart | Recharts | 2.10.3 |
| Backend | Express | 5.2.1 |
| HTTP client | Axios | 1.6.0 |
| Masaüstü | Electron | 45.2.2 |
| Test | node:test | — |
| Paketleyici | npm | — |

---

## 3. Klasör Yapısı (Sadeleştirilmiş)

```
MainDasboard1/
├── index.html                    # Uygulama giriş noktası
├── vite.config.js                # Vite yapılandırması
├── package.json                  # Bağımlılıklar ve komutlar
├── package-lock.json             # npm kilit dosyası (tek kilit dosyası)
├── .env.example                  # Örnek ortam değişkenleri
├── .env                          # Yerel ortam değişkenleri (commit edilmez)
├── .gitignore
├── opencode.json
├── build/                        # electron-builder kaynakları (SİLMEYİN)
│   └── icon.png                  # Uygulama ikonu — package.json > build.win.icon referansı
├── README.md                     # Proje okuma dosyası
├── electron/                     # Electron masaüstü wrapper
│   ├── main.mjs                  # Ana işlem (sunucu + pencere)
│   ├── preload.cjs               # Ön komut dosyası (izole API)
│   └── auth-store.mjs            # Kimlik deposu (Electron safeStorage)
├── server/                       # Express API sunucusu
│   ├── index.js                  # Sunucu giriş noktası
│   ├── start.js                  # HTTP sunucu başlatıcı
│   ├── app.js                    # Express uygulaması (route'lar + middleware)
│   ├── apiSecurity.js            # Güvenlik middleware'leri
│   ├── appPaths.js               # Dosya yolu yardımcıları
│   ├── credentialEncryption.js   # AES-256-GCM şifreleme
│   ├── credentialStore.js        # Kimlik bilgisi depolama
│   └── dashboardData.js          # Dashboard payload oluşturucu
├── src/                          # React frontend kaynağı
│   ├── main.jsx                  # React kök render
│   ├── App.jsx                   # Ana uygulama bileşeni
│   ├── App.css                   # Genel stiller
│   ├── Dashboard.css             # Dashboard stilleri
│   ├── design-tokens.css         # Tasarım tokenları (renk, yazı, aralık)
│   ├── components/               # React bileşenleri
│   │   ├── Dashboard.jsx         # Özet sekmesi
│   │   ├── FitnessChart.jsx      # Fitness eğilim grafiği
│   │   ├── MetricsCard.jsx       # Tekil metrik kartı
│   │   ├── SettingsDialog.jsx    # Bağlantı ayarları
│   │   ├── ConnectionScreen.jsx  # Kurulum ekranı
│   │   ├── CredentialsForm.jsx   # API anahtarı formu
│   │   ├── RecordTable.jsx       # Kayıt tablosu
│   │   ├── ActivityCoachDetails.jsx
│   │   ├── WellnessMetricsDetails.jsx
│   │   ├── ReadinessOverview.jsx
│   │   ├── WatchDashboard.jsx
│   │   ├── RaceCalendar.jsx
│   │   ├── RaceReadiness.jsx
│   │   ├── ProviderBadge.jsx
│   │   ├── ProviderDropdown.jsx
│   │   ├── ProviderManager.jsx
│   │   ├── SyncButton.jsx
│   │   └── LoginScreen.jsx
│   ├── utils/                    # İş mantığı yardımcıları
│   │   ├── trainingAnalysis.js   # Fitness/wellness analizi
│   │   ├── dashboardView.js      # Özet içgörüleri (trend, haftalık)
│   │   ├── offlineSnapshot.js    # Paylaşılabilir HTML üretici
│   │   ├── loadModel.js          # Yük modeli
│   │   ├── hrvModel.js           # HRV baz modeli
│   │   ├── sleepModel.js         # Uyku modeli
│   │   ├── readinessModel.js     # Toparlanma özeti
│   │   ├── dataQuality.js        # Veri kalitesi denetimi
│   │   ├── activityAnalysis.js   # Etkinlik analizi
│   │   ├── activityIntervals.js  # Etkinlik turları
│   │   ├── activityTags.js       # Etkinlik etiketleri
│   │   ├── raceCalendar.js       # Yarış takvimi
│   │   └── watchModel.js         # Akıllı saat modeli
│   ├── services/                 # Harici servisler
│   │   └── intervalsApi.js       # Intervals.icu API istemcisi
│   ├── data/                     # Statik veri
│   │   └── turkeyRaces.js        # Türkiye yarışları
│   ├── lab/                      # Deneysel `/lab` ekranı
│   │   ├── LabApp.jsx
│   │   └── lab.css
│   ├── activities/               # Etkinlik işleme
│   │   ├── merge.js
│   │   ├── normalize.js
│   │   └── adapter/
│   ├── auth/                     # Kimlik doğrulama
│   │   ├── index.js
│   │   ├── store.js
│   │   └── providers/
│   └── wellness/                 # Wellness işleme
│       └── adapter/
├── tests/                        # Test dosyaları (24 adet)
│   ├── serverSecurity.test.js    # API güvenlik testleri
│   ├── credentialStore.test.js   # Kimlik şifreleme testleri
│   ├── dashboardData.test.js
│   ├── trainingAnalysis.test.js
│   ├── activityAnalysis.test.js
│   ├── offlineSnapshot.test.js
│   ├── shareableApi.test.js
│   ├── shareableBuild.test.js
│   ├── activityAnalysisPowerRemoved.test.js
│   ├── labAnalysis.test.js
│   ├── managementPanel.test.js
│   ├── dashboardHeader.test.js
│   ├── desktopServer.test.js
│   ├── electronSmoke.test.js
│   ├── packaging.test.js
│   ├── intervalsProvider.test.js
│   ├── intervalsApiMultiProvider.test.js
│   ├── stravaProvider.test.js
│   ├── trainingpeaksProvider.test.js
│   ├── authIndex.test.js
│   ├── authStore.test.js
│   └── activityMerge.test.js
├── management/                   # Yönetim paneli (ayrı tek dosya)
│   └── yonetim.html
├── scripts/                      # Derleme ve yayın betikleri
│   ├── build-shareable.mjs
│   ├── build-guide-pdf.mjs
│   ├── gen-shareable.mjs
│   └── prepare-release.mjs
├── docs/                         # Dokümantasyon
│   ├── TECHNICAL-DOCUMENTATION.md # Bu dosya
│   ├── SECURITY-DEVELOPER.md      # Güvenlik geliştirici kılavuzu
│   ├── design-preview.html        # Tasarım ön izleme
│   ├── kosu-bilimsel-makale-taramasi.md
│   └── plans/                     # Uygulama planları
│       ├── 2026-11-16-*.md
│       └── IMPLEMENTATION_PLAN.md
└── dist/                         # Üretim derleme çıktısı (git dışı)
    ├── index.html
    └── assets/
```

> **Not:** `node_modules/`, `dist/`, `release-build/`, `.local/` klasörleri derleme çıktısı ve bağımlılıklardır; versiyon kontrolüne dahil edilmez. `build/` klasörü derleme çıktısı değildir; electron-builder ikon kaynağıdır ve versiyon kontrolüne dahil edilir.

---

## 4. API Uç Noktaları

Tüm API'ler `http://127.0.0.1:8787/api/` altındadır. Yalnızca yerel erişime açıktır.

| Yöntem | Yol | Açıklama | Kimlik Gerekli |
|--------|-----|----------|----------------|
| GET | `/api/health` | Sunucu durumu ve kimlik yapılandırması | Hayır |
| GET | `/api/settings` | Kimlik bilgisi özetini döndürür | Hayır |
| POST | `/api/settings` | API anahtarı ve sporcu ID kaydeder | Hayır (CSRF) |
| DELETE | `/api/settings` | Kimlik bilgilerini siler | Hayır (CSRF) |
| GET | `/api/dashboard` | Dashboard verileri (atlete, etkinlik, wellness) | Evet |
| GET | `/api/news` | Son 7 günün yol/patika haber başlıkları; `?refresh=1` günlük önbelleği elle yeniler | Hayır |
| GET | `/api/weather` | Open-Meteo 5 günlük tahmin; `latitude`/`longitude` isteğe bağlı (verilmezse `.env` varsayılanı), `?refresh=1` 30 dakikalık önbelleği yeniler | Hayır |
| GET | `/api/activities/:id/intervals` | Etkinlik tur verileri | Evet |
| GET | `/api/activities/:id/analysis` | Etkinlik analizi (nabız, split, zirve) | Evet |

Haber uç noktası kullanıcı antrenman verisini kullanmaz. Kaynaklar sabit Google Haberler RSS sorgularıdır; sonuçlar bellekte 24 saat tutulur ve yalnızca başlık, yayıncı, yayın zamanı ve makale bağlantısı döndürülür. RSS koşulları kişisel, ticari olmayan feed okuyucu kullanımını sınırlar.

Hava durumu uç noktası da kullanıcı antrenman verisini kullanmaz; Open-Meteo'nun anahtarsız `forecast` API'sine sunucudan erişir. Koordinatlar tarayıcı geolocation API'sinden alınır; izin verilmezse veya tarayıcı desteklemezse `WEATHER_DEFAULT_LATITUDE`/`WEATHER_DEFAULT_LONGITUDE` (varsayılan: İstanbul) kullanılır. Koordinatlar sunucuda sınırlandırılır, upstream adresi sabittir (SSRF yok), yanıt yalnızca tarih, hava kodu/açıklaması, sıcaklık, yağış olasılığı ve rüzgâr alanlarına indirgenir ve 30 dakika bellekte tutulur. API anahtarı istemciye gönderilmez (zaten gerekmez).

### Güvenlik Katmanları

- **Host başlığı izin listesi:** Yalnızca `localhost`, `127.0.0.1`, `[::1]`
- **Origin / CORS:** İzin verilen tarayıcı kaynakları (`CLIENT_ORIGIN`)
- **CSRF:** Durum değiştiren istekler için `X-Requested-With: XMLHttpRequest` başlığı zorunlu
- **Hız sınırı:** IP bazlı, varsayılan 60 saniyede 240 istek
- **Güvenlik başlıkları:** `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `Cache-Control: no-store`
- **İstek boyutu sınırı:** 32 KB
- **Hata temizleme:** Upstream hata ayrıntıları istemciye sızdırılmaz

---

## 5. Kimlik Bilgileri ve Şifreleme

API anahtarı ve sporcu ID'si şifrelenerek diske kaydedilir.

| Öğe | Dosya | Konum |
|-----|-------|-------|
| Şifreli kimlik | `credentials.json` | `%APPDATA%\fitness-dashboard\` |
| Şifreleme anahtarı | `credential.key` | Aynı dizin |
| Eski düz metin | `.local/credentials.json` | Proje kökü (geçiş sonrası silinir) |

### Şifreleme Modeli

- Algoritma: **AES-256-GCM**
- Anahtar: 32 bayt (64 haneli hex veya 32 bayt base64)
- Anahtar kaynağı: `CREDENTIAL_ENCRYPTION_KEY` ortam değişkeni; yoksa yerel dosya üretilir
- Dosya izni: `0o600` (sadece sahibi okuyabilir/yazabilir)
- Format: `v1.iv.tag.ciphertext` (base64 parça separated by `.`)

> **Uyarı:** Şifreleme anahtarı kaybolursa şifreli kimlik dosyası açılamaz. Anahtarı güvenli bir yerde yedekleyin.

---

## 6. Veri Akışı

```
Kullanıcı API anahtarını girer
        ↓
sunucu Intervals.icu'ya doğrulama yapar
        ↓
kimlikler şifrelenerek diske kaydedilir
        ↓
frontend /api/dashboard çağırır
        ↓
sunucu athlete + activities + wellness çeker
        ↓
veriler normalize edilir ve frontend'e döner
        ↓
React bileşenleri verileri görüntüler
```

### Veri Kaynağı

- **Intervals.icu:** Athlete profili, etkinlikler, wellness kayıtları (2000-01-01'den bugüne)
- **Yerel:** CSS design tokenları, activity etiketleri (localStorage)
- **Harici AI yok:** Koç yorumları yerel kurallarla üretilir, harici servise gönderilmez

---

## 7. Komutlar

| Komut | Açıklama |
|-------|----------|
| `npm run dev` | Yalnızca arayüz dev sunucusu (`:3000`) |
| `npm run dev:api` | Yalnızca API sunucusu (`:8787`) |
| `npm run dev:all` | Arayüz + API sunucusu (eş zamanlı) |
| `npm run desktop` | Electron masaüstü uygulamasını başlatır |
| `npm run build` | Üretim derlemesi (`dist/`) |
| `npm run preview` | Üretim derlemesini ön izler |
| `npm run test:security` | API güvenliği + kimlik şifreleme testleri |
| `npm run test:analysis` | Analiz ve veri testleri |
| `npm run test:all` | Tüm testleri çalıştırır |
| `npm run test:desktop` | Masaüstü testleri |
| `npm run test:packaging` | Paketleme testleri |
| `npm audit` | Bağımlılık güvenlik denetimi |

---

## 8. Ortam Değişkenleri (`.env`)

| Değişken | Açıklama | Varsayılan |
|----------|----------|------------|
| `INTERVALS_API_KEY` | Intervals.icu API anahtarı | — |
| `INTERVALS_ATHLETE_ID` | Sporcu ID'si (ör. i598900) | — |
| `PORT` | API sunucu portu | `8787` |
| `CREDENTIAL_ENCRYPTION_KEY` | AES-256-GCM anahtarı (64-hex / 32-byte base64) | Yerel dosya üretilir |
| `FITNESS_DASHBOARD_DATA_DIR` | Kimlik dosyası dizini (test için) | `%APPDATA%\fitness-dashboard\` |
| `INTERVALS_API_BASE_URL` | Intervals.icu API kökü | `https://intervals.icu/api/v1` |
| `CLIENT_ORIGIN` | İzin verilen tarayıcı kaynakları (virgülle ayrılmış) | `localhost` / `127.0.0.1` üzerinde `3000`-`3002` ve `4173` |
| `VITE_LAB_MODE` | `/lab` deneysel ekranı | `true` |
| `RATE_LIMIT_WINDOW_MS` | Hız sınırı penceresi (ms) | `60000` |
| `RATE_LIMIT_MAX` | Hız sınırı maksimum istek | `240` |

---

## 9. Güvenlik Modeli

### API Sunucusu

- Yalnızca `127.0.0.1` üzerinde dinler; **aşka ağ arayüzüne açılmaz**
- Kullanıcı kimlik doğrulaması yok (tek kullanıcı, yerel erişim)
- Upstream hata mesajları günlüğe kaydedilir ancak istemciye genel mesaj döner
- `X-Powered-By` devre dışı

### Kimlik Bilgileri

- API anahtarı istemciye asla gönderilmez; sunucuda kalır
- Şifreli olarak diske yazılır (`0o600`)
- Eski düz metin dosyası şifrelenerek taşınır, yeni dosya doğrulanmadan eski silinmez

### Electron

- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`
- `safeStorage` ile kimlik şifreleme
- Yeni pencereler ve gezinme sınırlı; dış URL'ler `shell.openExternal` ile açılır
- Kimlik tokenı yanıtlara sızdırılmaz

---

## 10. Geliştirici İş Akışı

### Yeni Bir Özellik Eklemek

1. `src/components/` veya `src/utils/` altına dosya ekleyin
2. `src/App.jsx` veya ilgili bileşende entegre edin
3. `tests/` altına test yazın
4. `npm run test:security` ve `npm run test:all` çalıştırın
5. `npm audit` ile bağımlılık denetimi yapın

### Tasarım Değişikliği

1. `src/design-tokens.css` dosyasını güncelleyin (renk, yazı tipi, aralık tokenları)
2. `src/App.css` ve `src/Dashboard.css` tokenlara uygun şekilde düzenleyin
3. `src/utils/offlineSnapshot.js` içindeki paylaşılabilir dashboard tokenlarını senkronize edin

### Yayın Hazırlığı

1. `npm run test:all` — tüm testler geçmeli
2. `npm audit` — yeni güvenlik açığı olmamalı
3. `npm run build` — üretim derlemesi
4. `npm run release:build` — tam yayın akışı (derleme + paylaşılabilir + kılavuz + hazırlama)

---

## 11. Bilinen Sınırlamalar

- Son denetimde `npm audit`, geliştirme/derleme bağımlılıklarında 11 bulgu (10 moderate, 1 high) bildirdi; `npm audit --omit=dev` üretim bağımlılıklarında bulgu bildirmedi. Bulgular Vite, esbuild, vite-plugin-pwa/workbox ve electron-builder araç zincirini ve geçişli bağımlılıklarını etkiliyor. `npm audit fix --force` kırıcı sürüm yükseltmeleri önerdiğinden uyumluluk ayrı bir dalda test edilmelidir.
- API yalnızca tek kullanıcıdır; çoklu kullanıcı desteği yok.
- `/lab` ekranı deneşeldir; `VITE_LAB_MODE=false` ile kapatılabilir.
- Yönetim paneli (`management/yonetim.html`) dashboard'dan bağımsızdır; ayrı olarak açılır.

---

## 12. Dosya Sorumluluk Haritası

| Dosya / Dizin | Sorumluluk |
|---------------|------------|
| `server/apiSecurity.js` | Host izin listesi, Origin/CORS, CSRF, hız sınırı, API anahtarı doğrulama |
| `server/app.js` | Express uygulaması, güvenlik başlıkları, CORS, API route'ları, hata yönetimi |
| `server/credentialEncryption.js` | AES-256-GCM şifreleme/şifre çözme, anahtar yönetimi |
| `server/credentialStore.js` | Kimlik dosyası okuma/yazma/temizleme, eski dosya geçişi |
| `server/dashboardData.js` | Dashboard ve etkinlik payload oluşturma |
| `src/App.jsx` | Ana React bileşeni, veri akışı koordinasyonu |
| `src/components/Dashboard.jsx` | Özet sekmesi ve metrik kartları |
| `src/components/FitnessChart.jsx` | CTL/ATL/TSB/VO₂max grafikleri |
| `src/utils/dashboardView.js` | Fitness trend içgörüleri ve haftalık etkinlik özeti |
| `src/utils/trainingAnalysis.js` | Fitness/wellness normalize etme ve formatlama |
| `src/services/intervalsApi.js` | Intervals.icu API istemcisi (tarayıcı ve sunucu) |
| `src/utils/offlineSnapshot.js` | Paylaşılabilir tek HTML dosyası üretici |
| `electron/main.mjs` | Electron ana işlem, yerel sunucu, pencere yönetimi |
| `tests/serverSecurity.test.js` | API güvenlik testleri (24 test) |
| `tests/credentialStore.test.js` | Kimlik şifreleme ve depolama testleri |
| `docs/SECURITY-DEVELOPER.md` | Güvenlik geliştirici kılavuzu (Türkçe) |
| `docs/TECHNICAL-DOCUMENTATION.md` | Bu teknik doküman |

---

## 13. Sürüm Geçmişi

| Sürüm | Tarih | Değişiklik |
|-------|-------|------------|
| 1.2.1 | 2026-11-30 | Bağlantı ekranı ve ayarlar akışı iyileştirildi; yerel Origin izinleri güncellendi; yükleme ekranları ortalandı; dashboard sekmeleri responsive gruplara ayrıldı. |
| 1.2.0 | 2026 | Mevcut stabil sürüm |
| — | — | Güvenlik testleri eklendi (`test:security`) |
| — | — | Tasarım tokenları eklendi (`design-tokens.css`) |
| — | — | Özet ekranı iyileştirildi (fitness trend verdict) |

---

> Bu doküman projeye yeni başlayan geliştiriciler için teknik rehber nitelindedir. Güncellemeler yaptıkça bu dosya gözden geçirilmeli ve sürümle senkronize tutulmalıdır.
