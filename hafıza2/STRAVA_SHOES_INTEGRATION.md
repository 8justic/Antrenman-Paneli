# Strava ayakkabı entegrasyonu

**Tarih:** 2026-12-08  
**Proje:** `Main/Canlı`

## Kullanım

Ana paneldeki **Ayakkabılar** sekmesi, Strava'ya atanmış koşu, patika koşusu, sanal koşu, yürüyüş ve doğa yürüyüşü ekipmanlarını gösterir. Her ayakkabının adı ve Strava'daki toplam mesafesi listelenir. Veri sekme açılışında ve **Strava'dan yenile** düğmesiyle tekrar alınır; arka planda gerçek zamanlı senkronizasyon yapılmaz.

## Veri akışı

1. Kullanıcı Strava OAuth ile bağlanır. `read,activity:read` kapsamları kullanılır; profilin tamamına erişim istenmez.
2. Strava `/athlete/activities` yanıtlarındaki koşu/yürüyüş kayıtlarından yinelenmeyen `gear_id` değerleri toplanır.
3. Her ekipman için `/gear/{id}` çağrılır ve yalnızca ekipman kimliği, adı ve metre cinsinden toplam mesafe arayüze döndürülür.
4. Erişim belirteci süresi dolmak üzereyse yenilenir ve güncel belirteç mevcut şifreli çoklu sağlayıcı deposuna kaydedilir.

Yalnızca `activity:read` ile erişilebilen aktiviteler değerlendirilir; Strava'da yalnızca kullanıcıya özel (Only You) aktivitelerden atanmış ayakkabılar görünmeyebilir. Bir ayakkabı hiçbir erişilebilir koşu/yürüyüş aktivitesine atanmamışsa listelenmez.

## OAuth ve yapılandırma

- `.env` içine `STRAVA_CLIENT_ID` ve `STRAVA_CLIENT_SECRET` ekleyin. Değerleri Markdown notlarına veya kaynak koda koymayın.
- Strava uygulama ayarlarında **Authorization Callback Domain** değerini `127.0.0.1` yapın.
- Masaüstü uygulaması kendi yerel callback adresini başlatırken üretir; masaüstü kullanımı için `STRAVA_REDIRECT_URI` ayarlamayın.
- İlk bağlantı için kullanıcı Strava izin ekranını onaylamalıdır. Bağlantı tamamlandıktan sonra masaüstü uygulamasındaki Ayakkabılar sekmesine dönüp yenileyin.
- Kimlik bilgileri bu çalışma alanında henüz tanımlı değildir; yapılandırılana kadar bağlantı düğmesi eksik ayar mesajı verir.

## İlgili uygulama kodu

- `src/auth/providers/strava.js`: PKCE/state, aktivite ve Gear API çağrıları
- `src/auth/index.js`: token yenileme ve ayakkabı sorgusu
- `electron/auth-store.mjs`, `electron/preload.cjs`, `electron/main.mjs`: IPC ve masaüstü callback köprüsü
- `server/app.js`, `server/start.js`: yerel OAuth callback endpoint'i
- `src/components/ShoesView.jsx`, `src/components/Dashboard.jsx`: Ayakkabılar arayüzü ve sekmesi
- `.env.example`, `.env.production.example`: yapılandırma notları

## Doğrulama

`node --test tests/stravaProvider.test.js tests/authIndex.test.js tests/stravaOAuthCallback.test.js tests/dashboardProviderUI.test.js` 20/20 test geçti. Örnek Strava yanıtıyla ekran tarayıcıda kontrol edildi; 390 px genişlikte yatay taşma görülmedi. Impeccable detector bulgu döndürmedi.

`npm run build` dosyaları dönüştürdü, ancak Windows ortamında esbuild geçici klasörünü silerken `Erişim engellendi` hatası verdi; alternatif minify kapalı build de aynı noktada durdu.
