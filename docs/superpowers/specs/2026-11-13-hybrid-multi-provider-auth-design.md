# Hibrit Çoklu Provider Kimlik Doğrulama ve Veri Birleştirme — Tasarım

## Amaç

Kullanıcıların **Strava OAuth** ile tek tıkla giriş yaparak aktivite verilerini çekmesini sağlamak; **TrainingPeaks OAuth** ve **intervals.icu (API key)** alternatif giriş yolları olarak sunmak; aynı aktivitenin birden fazla kaynaktan gelmesi durumunda **mükerrer kayıtları birleştirmek (deduplication)**; mevcut **wellness/fitness metriklerini (CTL, ATL, TSB, VO₂max, HRV, uyku, readiness)** yerel hesaplama pipeline'ıyla korumak.

Bu, mevcut "intervals.icu API key + athlete ID" tek giriş modelinden, **çoklu provider destekli, OAuth tabanlı, kullanıcı dostu** bir mimariye geçiştir.

## Hedefler

1. **Strava OAuth** — `read,activity:read_all` scope ile giriş; aktivite verisi doğrudan Strava'dan; yerel fitness hesaplaması
2. **TrainingPeaks OAuth** — TP API v2 ile giriş; workout/wellness verisi TP'den
3. **intervals.icu (mevcut)** — API key + athlete ID girişi korunur; wellness/fitness verisi intervals.icu'dan
4. **Deduplication** — Aynı aktivite birden fazla provider'dan gelirse: external ID → tarih+mesafe+isim → tarih+süre+tip kriterleriyle birleştir
5. **Mevcut pipeline korunur** — `loadModel`, `trainingAnalysis`, `buildLoadModel` değiştirilmez; adapter çıktısı bu pipeline'a beslenir
6. **Güvenli credential store** — `safeStorage` (DPAPI) ile çoklu provider token/key saklama; mevcut şifreleme modeli genellenir

## Hedef Olmayanlar

- intervals.icu OAuth desteği (intervals.icu OAuth sunmuyor)
- Strava/TP'den wellness verisi çekme (Strava'da yok, TP'de varsa adapter eklenebilir)
- Bulut senkronizasyonu / multi-device credential paylaşımı
- Kod imzalama / Windows Store yayını
- Gerçek zamanlı webhook tabanlı senkronizasyon (sadece kullanıcı tetikli çekme)

## Anti-Hedefler

- Mevcut `loadModel`/`trainingAnalysis` mantığının bozulması
- Aktivite mükerrer kayıtlarının panelde görünmesi
- Credential'ların düz metin veya güvensiz saklanması
- Kullanıcının hangi provider'dan giriş yaptığını bilememesi / karışması

## Kısıtlar

- Strava `activity:read_all` scope'u **özellikli uygulama (featured app)** onayı gerektirebilir; başlangıçta `read` + `activity:read` ile test, üretimde `activity:read_all` başvurusu
- TrainingPeaks API v2 erişimi geliştirici kaydı ve onay süreci gerektirir
- intervals.icu OAuth sunmuyor; API key/ID girişi kalmalı
- `safeStorage` Windows'ta DPAPI kullanır; Linux/macOS'ta fallback (düz metin uyarısı) mevcut
- Mevcut kullanıcılar migration: intervals.icu credentials → yeni multi-provider store'a taşınır

## Yaklaşımlar

### 1. Hibrit: Strava Primary + TP/intervals.icu Alternatif (Seçilen)
- **Strava OAuth** primery giriş; aktivite verisi Strava'dan; fitness yerel hesaplanır
- **TP OAuth** alternatif; workout/wellness TP'den
- **intervals.icu** mevcut API key/ID ile kalır; wellness/fitness intervals.icu'dan
- **Adapter pattern** ile provider normalize edilir; deduplication merkezi modül
- **Mevcut pipeline** (`loadModel`, `trainingAnalysis`) dokunulmaz; adapter çıkışı pipeline'a beslenir

**Ticaret:** En düşük risk; mevcut wellness/fitness metrikleri korunur; yeni kod minimal adapter katmanı

### 2. Tam Yerel: Sadece Strava OAuth, Her Şey Yerel Hesaplanır
- Sadece Strava OAuth; TP/intervals.icu girişi kaldırılır
- Wellness verisi kullanıcıdan manuel alınır veya Strava'da yok denir
- Fitness metrikleri tamamen yerel hesaplanır

**Ticaret:** Basit mimari; ama wellness (HRV, uyku, readiness) verisi kaybolur; intervals.icu kullanıcıları yarım kalır

### 3. intervals.icu Proxy: Strava OAuth → intervals.icu Senkron → intervals.icu API
- Strava token alınır → intervals.icu'ya POST /activities ile senkronize edilir → mevcut intervals.icu API kullanılır
- Mevcut panel kodu **değişmez**; sadece auth değişir

**Ticaret:** En az kod değişikliği; ama intervals.icu API key yine gerekir, senkron gecikmesi, rate limit, intervals.icu bağımlılığı artar

## Seçilen Yaklaşım: Hibrit (1)

**Gerekçe:**
- Mevcut wellness/fitness metrikleri (CTL, ATL, TSB, VO₂max, HRV, uyku, readiness) **korunur**
- Kullanıcı **tercihine göre** provider seçer; kilitlenmez
- intervals.icu kullanıcıları **mevcut akışını korur** (migration zorunlu değil)
- Adapter pattern ile **yeni provider ekleme** gelecekte kolay
- Mevcut `loadModel`/`trainingAnalysis` **dokunulmaz** — regression riski sıfır

## Veri Modeli

### Credential Store (Genişletilmiş)
```js
{
  version: 2,
  providers: {
    strava: {
      accessToken: 'enc(...)',
      refreshToken: 'enc(...)',
      expiresAt: 1234567890000,
      athleteId: '123456',
      connectedAt: '2026-11-13T10:00:00Z'
    },
    trainingpeaks: {
      accessToken: 'enc(...)',
      refreshToken: 'enc(...)',
      expiresAt: 1234567890000,
      athleteId: 'tp_789',
      connectedAt: '2026-11-13T10:05:00Z'
    },
    intervals: {
      apiKey: 'enc(...)',
      athleteId: 'i123456',
      source: 'file', // veya 'env'
      connectedAt: '2026-11-13T09:00:00Z'
    }
  },
  activeProvider: 'strava', // UI'da hangi provider verisi gösteriliyor
  lastSync: {
    strava: '2026-11-13T10:15:00Z',
    trainingpeaks: null,
    intervals: '2026-11-13T09:30:00Z'
  }
}
```

### Normalize Edilmiş Aktivite Formatı (Provider-Agnostic)
```js
{
  id: 'strava_1234567890',           // provider_id + external ID
  externalId: '1234567890',           // provider kendi ID'si
  provider: 'strava',                 // 'strava' | 'trainingpeaks' | 'intervals'
  name: 'Sabah Koşusu',
  type: 'Run',                        // Run, Ride, Swim, ...
  startDateLocal: '2026-11-13T07:00:00+03:00',
  distance: 10000,                    // metre
  movingTime: 3600,                   // saniye
  elapsedTime: 3660,
  averageHeartrate: 145,
  maxHeartrate: 165,
  averageSpeed: 2.78,                 // m/s
  averageWatts: null,                 // güç varsa
  elevationGain: 120,
  // Strava özel alanları (opsiyonel, merge için)
  _strava: { id: 1234567890, ... },
  _trainingpeaks: null,
  _intervals: null
}
```

### Deduplication Kuralları (Öncelik Sırası)
1. **External ID eşleşmesi** — `provider_id` hariç aynı `externalId` varsa aynı aktivite
2. **Tarih + Mesafe + İsim** — `startDateLocal` (gün hassasiyeti) + `distance` (±50m) + `name` (case-insensitive)
3. **Tarih + Süre + Tip** — `startDateLocal` + `movingTime` (±10s) + `type`
4. **Provider önceliği** (merge'de veri kaynağı seçimi): `strava` > `trainingpeaks` > `intervals` (Strava en zengin veri)

Merge sonucu: En zengin veri seti (güç, HR, kadans, denivlasyon) birleşir; mükerrer tek kayıta indirgenir.

## Mimari Katmanlar

```
src/
├── auth/
│   ├── providers/
│   │   ├── strava.js           # OAuth PKCE, token refresh, activity fetch
│   │   ├── trainingpeaks.js    # OAuth, token refresh, workout/wellness fetch
│   │   └── intervals.js        # Mevcut API key/ID adapter
│   ├── store.js                # safeStorage multi-provider credential store
│   └── index.js                # Provider seçimi, login/logout, token mgmt
├── activities/
│   ├── normalize.js            # Provider-agnostic activity formatı
│   ├── merge.js                # Deduplication (merkezi)
│   └── adapter/
│       ├── strava.js           # Strava API → normalize format
│       ├── trainingpeaks.js    # TP API → normalize format
│       └── intervals.js        # intervals.icu → normalize format
├── wellness/
│   └── adapter/
│       ├── intervals.js        # intervals.icu wellness → normalize
│       └── trainingpeaks.js    # TP wellness → normalize (varsa)
├── fitness/
│   └── compute.js              # Mevcut loadModel/trainingAnalysis wrapper
└── services/
    └── providerApi.js          # UI katmanı: fetchActivities(provider?), fetchWellness(provider?)
```

## UI/UX Akışı

1. **İlk açılış / Credentials yok:**
   - "Hesap Bağla" ekranı: 3 buton
     - 🟠 **Strava ile Bağlan** (OAuth, primery)
     - 🔵 **TrainingPeaks ile Bağlan** (OAuth, alternatif)
     - 🟢 **intervals.icu API Key ile Bağlan** (mevcut, alternatif)
   - Her buton provider-specific OAuth flow / form açar

2. **Bağlı hesap(lar) varsa:**
   - Header'da aktif provider badge'i: "Strava ●" / "TrainingPeaks ●" / "intervals.icu ●"
   - "Veri Kaynağı Değiştir" dropdown: bağlı provider'lar arası geçiş
   - "Senkronize Et" butonu: aktif provider için veri çekme
   - "Hesap Yönet" modal: bağlı hesapları gör, bağlantıyı kaldır, yeniden yetkilendir

3. **Veri Görünümü:**
   - Aktiviteler, fitness, wellness panelleri **aktif provider**'ın verisini gösterir
   - Deduplication arka planda çalışır; kullanıcı "mükerrer" görmez
   - Wellness verisi sadece intervals.icu/TP bağlıysa görünür; Strava-only'da "Wellness verisi için intervals.icu veya TrainingPeaks bağlayın" mesajı

## Migration (Mevcut Kullanıcılar)

1. Uygulama başlangıçta `credentialStore.info()` ile v1 format kontrol eder
2. v1 format (`{apiKey, athleteId, encrypted, source}`) varsa:
   - Yeni v2 formatta `providers.intervals` oluşturur
   - `activeProvider: 'intervals'` ayarlar
   - Eski `credentials.json` v2 formatta yeniden yazılır
   - Kullanıcıya "Hesabınız güncellendi, Strava/TrainingPeaks de bağlayabilirsiniz" toast gösterir

## Güvenlik

- **Token şifreleme:** `safeStorage` (Windows DPAPI) — mevcut model korunur, çoklu provider'a genellenir
- **OAuth PKCE:** Strava/TP için `code_verifier` / `code_challenge` (S256) zorunlu
- **Token refresh:** Access token süresi dolmadan 5 dk önce otomatik refresh; hata durumunda kullanıcıya "Yeniden bağla" uyarısı
- **Credential migration:** v1→v2 migration sadece bir kez çalışır; hata durumunda eski dosya korunur
- **Rate limit:** Strava (100/15dk, 1000/gün), TP (dokümantasyona göre), intervals.icu (mevcut limitler) — UI'da "Senkronize Et" butonu rate limit'te devre dışı, `Retry-After` gösterilir

## Test Stratejisi

1. **Unit testler:**
   - `normalize.js` — her provider adapter çıktısı aynı formatta mı?
   - `merge.js` — deduplication kuralları (external ID, tarih+mesafe+isim, tarih+süre+tip)
   - `store.js` — multi-provider encrypt/decrypt, migration v1→v2
   - `adapter/*.js` — her provider response → normalize format dönüşümü

2. **Integration testler:**
   - Mock Strava/TP/intervals.ucu response → merge → fitness pipeline (loadModel) → CTL/ATL/TSB çıktısı
   - Token refresh senaryoları (expired, revoked, network error)

3. **E2E (manual/smoke):**
   - Strava OAuth flow → aktivite çek → panelde görünüm
   - Çoklu provider bağlıyken "Veri Kaynağı Değiştir" → panel yenilenir
   - Mükerrer aktivite (Strava + intervals.icu aynı koşu) → tek kayıt görünür

## Performans

- **İlk senkron:** Strava ~1000 aktivite → ~2-3 sn (rate limit 100/15dk, sayfalama)
- **Artırımlı senkron:** Son 30 gün → ~1-2 sn
- **Deduplication:** O(n log n) — 5000 aktivite < 50ms
- **Fitness pipeline:** Mevcut `loadModel` performansı korunur (memoized)

## Kalan Riskler ve Açık Noktalar

1. **Strava `activity:read_all` onayı** — üretimde featured app başvurusu gerekebilir; başlangıçta `read,activity:read` ile test
2. **TP API v2 onayı** — geliştirici kaydı ve onay süresi (haftalar) alabilir; MVP'de Strava + intervals.icu ile çıkılabilir, TP sonradan eklenir
3. **intervals.icu wellness** — TP wellness adapter'ı TP API dokümantasyonuna bağlı; yoksa sadece intervals.icu wellness
4. **Token revocation** — Kullanıcı Strava/TP ayarlarından uygulamayı silerse → 401 alırız → UI "Yeniden bağla" gösterir
5. **Zaman dilimi** — Strava UTC döner, `start_date_local` IANA tz string içerir; `date-fns-tz` veya `Intl` ile yerel zaman dönüşümü
6. **Büyük aktivite sayısı** — 10k+ aktiviteli sporcularda sayfalama ve chunk'lı işleme; UI progress bar

## Yapıcıya Bırakılanlar

- Strava/TP OAuth `client_id` / `client_secret` konfigürasyonu (`.env` / build-time)
- `strava.js` / `trainingpeaks.js` adapter'larının tam API response mapping'i (dokümantasyona göre)
- TP wellness endpoint'i ve response formatı (TP API dokümantasyonunda netleşene kadar opsiyonel)
- UI tasarımı: "Hesap Bağla" ekranı, provider badge, dropdown, modal — mevcut `Dashboard.css` / `Dashboard.jsx` stiline uygun
- `activity:read_all` onayı alınıncaya kadar `read,activity:read` ile MVP; onay sonrası scope genişletme