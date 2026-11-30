# Fitness Dashboard — Proje Kılavusu (AI Ajanlar İçin)

Bu dosya, Fitness Dashboard (Antrenman Paneli) projesinin klasör yapısını, mimarisini ve geliştirme kurallarını özetler. AI ajanı olarak bu projeyle çalışırken bu kılavuğu takip edin.

---

## 1. Klasör Yapısı (Sadeleştirilmiş Hedef)

```
MainDasboard1/
├── index.html                    # Uygulama giriş noktası
├── vite.config.js                # Vite yapılandırması
├── package.json                  # Bağımlılıklar ve komutlar (npm; kilit dosyası: package-lock.json)
├── .env.example                  # Örnek ortam değişkenleri
├── .gitignore
├── README.md                     # Proje okuma dosyası
├── AGENTS.md                     # Bu dosya
├── build/                        # electron-builder kaynakları (SİLMEYİN)
│   └── icon.png                  # Uygulama ikonu — package.json > build.win.icon referansı
├── public/                       # Vite statik varlıkları
├── electron/                     # Electron masaüstü wrapper
│   ├── main.mjs                  # Ana işlem (sunucu + pencere)
│   ├── preload.cjs               # Ön komut dosyası
│   └── auth-store.mjs            # Kimlik deposu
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
│   ├── sw.ts                     # Service worker kaynağı
│   ├── components/               # React bileşenleri
│   ├── utils/                    # İş mantığı yardımcıları
│   ├── services/                 # Harici servisler (intervalsApi.js)
│   ├── data/                     # Statik veri (turkeyRaces.js)
│   ├── lab/                      # Deneysel /lab ekranı
│   ├── activities/               # Etkinlik işleme
│   ├── auth/                     # Kimlik doğrulama
│   └── wellness/                 # Wellness işleme
├── tests/                        # Test dosyaları (24 adet)
├── management/                   # Yönetim paneli (ayrı tek dosya)
│   └── yonetim.html
├── scripts/                      # Derleme/yayın betikleri (+ tek kullanımlık betikler)
│   └── maintenance/               # Geçici düzeltme ve inceleme betiklerinin arşivi
├── docs/                         # Dokümantasyon
│   ├── TECHNICAL-DOCUMENTATION.md # Teknik doküman (bu proje)
│   ├── SECURITY-DEVELOPER.md      # Güvenlik geliştirici kılavuzu
│   ├── design-preview.html        # Tasarım ön izleme
│   ├── kosu-bilimsel-makale-taramasi.md
│   ├── plans/                     # Uygulama planları (IMPLEMENTATION_PLAN.md dahil)
│   └── test-results/              # Geçmiş test çıktıları
├── dist/                         # Üretim derleme çıktısı (git dışı)
├── release-build/                # electron-builder çıktısı (git dışı)
└── Antrenman-Paneli-Son-Surumler/ # Dağıtıma hazır kurulum paketleri (git dışı)
```

### Kökte Duran Üretilmiş Dosyalar (Klasörlere Taşınmayın)

Aşağıdaki dosyaların yolları `scripts/` betiklerine gömülüdür; proje kökünde kalmalıdır:

| Dosya | Açıklama |
|-------|----------|
| `Antrenman-Paneli-Paylasilabilir.html` | `npm run build:shareable` çıktısı (`scripts/build-shareable.mjs`, git dışı) |
| `KULLANIM-KILAVUZU.md` | Kullanıcı kılavuzu kaynağı — `scripts/build-guide-pdf.mjs` girdisi |
| `KULLANIM-KILAVUZU.pdf` | `npm run build:guide-pdf` çıktısı (git dışı) |

### Kök Klasörde Bulunan (Projeye Ait Olmayan) Klasörler

Aşağıdaki klasör proje kökünde görünüyor ancak **Fitness Dashboard'a ait değil**; ayrı depolar olarak taşınmalı veya silinmelidir:

| Klasör | Açıklama | Durum |
|--------|-----------|-------|
| `repos/` | GoldenCheetah, FitTrackee, superpowers-main, ui-ux-pro-max vb. 3. parti repo kopyaları | Ayrı depolar |

> Bu klasörü silmeden önce gerekliyse yedekleyin.

### 2026-11-18 Klasör Temizliği (Tamamlandı)

- `Dasboard1/` (eski/duplicate proje kopyası), `eski-surumler-yedek/` (1.2.0 kurulum yedekleri), `dev/` (yanlış yönlendirme sonucu oluşan çöp) ve `pnpm-lock.yaml` (eski kilit dosyası; paket yöneticisi npm) silindi.
- `move-old-versions.mjs` → `scripts/`, `IMPLEMENTATION_PLAN.md` → `docs/plans/` taşındı.
- `build/` klasörü **projeye aittir ve silinmemelidir**: `build/icon.png` electron-builder uygulama ikonudur.
- `release-build/` ve `dist/` derleme çıktılarıdır; git dışıdır, derleme yeniden üretir.

---

## 2. Komutlar

| Komut | Açıklama |
|-------|----------|
| `npm run dev` | Arayüz dev sunucusu (`:3000`) |
| `npm run dev:api` | API sunucusu (`:8787`) |
| `npm run dev:all` | Arayüz + API (eş zamanlı) |
| `npm run desktop` | Electron masaüstü uygulaması |
| `npm run build` | Üretim derlemesi (`dist/`) |
| `npm run preview` | Üretim derlemesini ön izle |
| `npm run test:security` | API güvenliği + kimlik şifreleme testleri |
| `npm run test:analysis` | Analiz ve veri testleri |
| `npm run test:all` | Tüm testleri çalıştır |
| `npm run test:desktop` | Masaüstü testleri |
| `npm run test:packaging` | Paketleme testleri |
| `npm audit` | Bağımlılık güvenlik denetimi |

---

## 3. Geliştirme Kuralları

### Yeni Dosya Eklerken

- React bileşenleri → `src/components/`
- İş mantığı → `src/utils/`
- Harici servis → `src/services/`
- Statik veri → `src/data/`
- Test dosyası → `tests/` (`.test.js` uzantısı)

### Stilizasyon

- Tüm renk/yazı/aralık değerleri `src/design-tokens.css` üzerinden tokenlara bağlanmalı
- Sabit renk kodu (hex) doğrudan bileşenlerde kullanılmamalı
- Dark/light tema `prefers-color-scheme` media query ile yönetilir

### Güvenlik

- API anahtarı istemciye asla gönderilmez
- Upstream hata ayrıntıları istemciye sızdırılmaz
- Yeni API endpointi eklenirse CSRF kontrolü zaten global middleware'de uygulanır
- `npm run test:security` her zaman geçmeli

---

## 4. Dosya Sorumlulukları (Özet)

| Dosya | Sorumluluk |
|-------|------------|
| `server/app.js` | Express uygulaması, güvenlik, route'lar |
| `server/apiSecurity.js` | Güvenlik middleware'leri |
| `server/credentialEncryption.js` | AES-256-GCM şifreleme |
| `server/credentialStore.js` | Kimlik depolama |
| `src/App.jsx` | Ana React bileşeni |
| `src/components/Dashboard.jsx` | Özet sekmesi |
| `src/components/FitnessChart.jsx` | Fitness grafiği |
| `src/utils/dashboardView.js` | Trend içgörüleri |
| `src/utils/trainingAnalysis.js` | Fitness/wellness analizi |
| `src/services/intervalsApi.js` | Intervals.icu API istemcisi |
| `electron/main.mjs` | Electron ana işlem |

---

## 5. Teknik Doküman

Kapsamlı teknik doküman: `docs/TECHNICAL-DOCUMENTATION.md`

Bu dosya mimari, API uç noktaları, kimlik modeli, veri akışı, komutlar, ortam değişkenleri, güvenlik modeli ve dosya sorumluluk haritasını içerir.

---

## 6. Hızlı Başlangıç

```bash
# 1. Bağımlılıkları yükle
npm install

# 2. Ortam değişkenlerini hazırla
cp .env.example .env
# .env'ye INTERVALS_API_KEY ve INTERVALS_ATHLETE_ID gir

# 3. Geliştirme sunucularını başlat
npm run dev:all

# 4. Arayüz: http://localhost:3000
#    API: http://localhost:8787

# 5. Testleri çalıştır
npm run test:security
npm run test:all
```
