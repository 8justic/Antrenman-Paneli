# Antrenman Paneli: Koşu ve Fitness Dashboard

Intervals.icu hesabınızdaki koşu antrenmanı, fitness ve wellness geçmişini sade bir panelde inceleyin; gerçek yarış kayıtlarıyla model tahminlerini birbirinden ayırın.

## Windows indirme

- [Windows kurulum ve portable `.exe` dosyaları — GitHub Releases](https://github.com/8justic/Antrenman-Paneli/releases/latest)
- [Paylaşılabilir HTML sürümü — GitHub Releases](https://github.com/8justic/Antrenman-Paneli/releases/latest)

> GitHub'daki **Code → Download ZIP** seçeneği kaynak kodu indirir; kurulum veya portable `.exe` içermez. Hazır Windows dosyaları **Releases** bölümünde ayrı yayımlanır.

## Özellikler

- CTL, ATL, TSB, VO₂max, HRV ve dinlenik nabız özeti
- Fitness ve VO₂max geçmiş grafikleri
- Özet, Etkinlikler, Fitness ve Wellness görünümleri
- Tüm kullanılabilir geçmişi arama, sayfalama ve kayıt ayrıntılarıyla inceleme
- Mevcut verilerden hesaplanan kısa haftalık etkinlik ve CTL değişimleri
- Etkinlik ayrıntılarında antrenman türü ve aynı günün toparlanma ölçülerine dayalı yerel koç yorumu
- Yol tahminleri son 12 aydaki işaretli yarışları önceliklendirir; yarış yoksa uygun yol koşularından sınırlı güvenli yaklaşık tahmin üretir. 5/10/21/42 km grafiğinde tahminler ve veri girdileri ayrılır. Patika kayıtları ayrı gösterilir.
- Haberler sekmesinde son 7 günün Türkiye ve uluslararası yol/patika başlıkları, günlük önbellek ve elle yenileme
- Wellness geçmişinde yalnızca seçilmiş toparlanma ölçüleri
- `/lab` deneysel ekranında nabız bölgeleri, zirve değerler ve kilometre split'leri
- Yönetim paneli (`management/yonetim.html`) bağımsız, çevrimdışı 8 haftalık mühendislik/bakım paneli; dashboard'a dahil değil
- Kimlik bilgileri için AES-256-GCM şifreleme ve OneDrive dışı veri dizini

## Kurulum

Node.js 20.19.x veya 22.12+ ve npm gerekir (`package.json` içinde `^20.19.0 || >=22.12.0`).

```powershell
npm ci
Copy-Item .env.example .env
```

İlk bağlantıda API anahtarınızı ve sporcu ID'nizi uygulamadaki bağlantı ekranına girebilirsiniz. İsterseniz geliştirme ortamında bunları `.env` dosyasındaki `INTERVALS_API_KEY` ve `INTERVALS_ATHLETE_ID` değerlerine de yazabilirsiniz. `.env` dosyasını depoya göndermeyin.

```env
INTERVALS_API_KEY=your_api_key
INTERVALS_ATHLETE_ID=your_athlete_id
PORT=8787
```

İsteğe bağlı güvenlik ve test değişkenleri:

```env
# 64 haneli hex veya 32 bayt base64; boşsa yerel anahtar dosyası üretilir.
CREDENTIAL_ENCRYPTION_KEY=
# Testleri ve alternatif kurulumları izole etmek için veri dizini.
FITNESS_DASHBOARD_DATA_DIR=
# Deneysel /lab ekranını kapatmak için false yapın.
VITE_LAB_MODE=true
# Yerel test çiftleri için Intervals.icu API kökü.
INTERVALS_API_BASE_URL=https://intervals.icu/api/v1
```

API anahtarı Express sunucusunda kalır; istemciye aktarılmaz. API ve geliştirme arayüzü varsayılan olarak yalnızca bu bilgisayardan erişilebilir. API, `localhost` ve `127.0.0.1` üzerindeki `3000`-`3002` geliştirme portları ile `4173` önizleme portuna izin verir; farklı bir yerel arayüz adresi kullanıyorsanız `.env` içinde `CLIENT_ORIGIN` değerini virgülle ayrılmış tam origin listesi olarak ayarlayın. API'yi bir ağ arayüzüne, tünele veya ters vekile açmayın; API uç noktalarında kullanıcı kimlik doğrulaması yoktur. Geliştirme sırasında arayüz ve API sunucusunu başlat:

```bash
npm run dev:all
```

Arayüz `http://localhost:3000`, API sunucusu `http://localhost:8787` adresindedir.

Kaynak koddan çalıştırmak için yukarıdaki Node.js ve npm adımları gerekir; Windows masaüstü paketlerini üretmek için `npm run release:build` kullanın.

Arayüz masaüstü ve mobil tarayıcı ekranlarına uyumludur. Geliştirme sunucusu güvenlik nedeniyle yalnızca bu bilgisayarda erişilebilir; telefondan veya internet üzerinden kullanmak için kimlik doğrulama ve HTTPS içeren güvenli bir dağıtım yapılandırın. API'yi doğrudan ağa açmayın.

Arkadaşlarla paylaşmak için üretim sürümünde **Paylaşılabilir uygulamayı indir** düğmesini kullanın. Tek HTML dosyası tam panel arayüzünü içerir ve kişisel verilerinizi veya API anahtarınızı içermez. Dosyayı alan kişiler kendi Intervals.icu API anahtarlarını ve sporcu ID'lerini girerek kendi hesaplarına bağlanır. Bu kullanım için internet bağlantısı gerekir; API anahtarı yalnızca açık sekmenin belleğinde tutulur ve doğrudan Intervals.icu'ya HTTPS üzerinden gönderilir, tarayıcı kalıcı deposuna yazılmaz. Paylaşılabilir dosya harita veya GPS izi içermez; üçüncü taraf harita hizmetine istek göndermez. Dosyayı yalnızca güvendiğiniz kişilerle paylaşın.

## Veri kapsamı

Sunucu sporcu profilinden yalnızca görünen adı, ayrıca etkinlik ve wellness kayıtlarını Intervals.icu'dan alır. Fitness geçmişi, wellness kayıtlarındaki CTL, ATL, TSB ve VO₂max değerlerinden oluşturulur. Etkinlik ve wellness sorguları `2000-01-01` tarihinden bugüne kadar olan geçmişi ister. Arayüzdeki tablolar 20 kayıtlık sayfalarla gösterilir; arama ve ayrıntı görünümü tüm alınan kayıtlara erişim sağlar. Etkinliklerdeki koç notları yerel kurallarla üretilir ve aynı tarihin seçilmiş wellness ölçülerini kullanır; bu veriler harici bir AI servisine gönderilmez. Antrenman türü kayıttan doğrulanamadığında tahminde bulunulmaz. Wellness ayrıntıları yalnızca seçilmiş toparlanma ölçülerini gösterir.

Etkinlik ayrıntıları tablonun tamamına yayılır ve koç yorumu yatay bir satırda gösterilir. Her etkinlik için tek bir antrenman etiketi seçilebilir; etiket koç yorumunda otomatik sınıflandırmanın yerine geçer. Yol/patika yarış sınıflandırması bundan bağımsızdır ve yalnızca bu tarayıcıda saklanır. VDOT yol tahminleri işaretli yarışları önceliklendirir; böyle bir yarış yoksa son 12 aydaki en yüksek VDOT'lu en fazla üç uygun koşudan sınırlı güvenli yaklaşık tahmin üretir. Bu koşular yarış eforu olmayabilir ve yarış sonucu olarak sunulmaz. Patika yarışları ayrı bir referans listesinde gösterilir, farklı parkurlar için süre tahmini oluşturulmaz. Bir etkinlik Interval olarak etiketlendiğinde, Intervals.icu'dan kaydedilmiş çalışma aralıkları istenir; bu kayıtlar yoksa hız akışındaki tekrarlı hızlanma/yavaşlamalardan temkinli bir tahmin yapılır. Her tekrarın mesafesi, süresi ve varsa ortalama nabzı gösterilir. Pace tahminleri kaydedilmiş tur olarak sunulmaz. Sayfa yeniden açıldığında “Tur sürelerini göster” seçeneğiyle tekrar verileri yüklenebilir.

Haberler sekmesi sabit Google Haberler RSS sorgularından son yedi günün başlık, kaynak ve özgün bağlantı bilgisini alır. Yerel API sonuçları bellekte 24 saat saklar; kullanıcı “Haberleri yenile” ile önbelleği yenileyebilir. Antrenman verisi bu isteklere dahil edilmez. RSS akışı kişisel ve ticari olmayan feed okuyucu kullanımı içindir. Paylaşılabilir çevrimdışı sürümde haber listesi yerine kaynak arama bağlantıları gösterilir.

## Deneysel Lab (`/lab`)

`/lab` ekranı seçili etkinlik için nabız bölgelerini, süreye göre zirve değerleri ve kilometre split'lerini gösterir. Analiz saf yerel kodla hesaplanır; sonuçlar sunucuda veya tarayıcıda kalıcı olarak saklanmaz. Bölge sınırları veya stream verisi yoksa ekran uydurma değer üretmez; hangi verinin eksik olduğunu açıkça yazar.

Lab varsayılan olarak açıktır. Kapatmak için `.env` içinde `VITE_LAB_MODE=false` ayarlayıp yeniden derleyin. Arayüzdeki **Lab** bağlantısı yalnızca lab etkinken görünür.

## Yönetim paneli (`management/yonetim.html`)

`management/yonetim.html` ana uygulamadan bağımsız, tek dosyalık bir mühendislik ve bakım panelidir. Güvenlik, test, CI, bağımlılık, erişilebilirlik, lab olgunlaştırma ve sürüm işlerini 8 haftalık görev listesi olarak sunar. İlerleme yalnızca tarayıcının `localStorage` alanında `fitness-dashboard-yonetim-v1` anahtarıyla tutulur; sunucuya veri göndermez. Harici CDN, font veya script kullanmaz, çevrimdışı açılır. **Yazdır** ve **Sıfırla** düğmeleriyle çıktı alabilir veya işaretleri temizleyebilirsiniz. Dashboard'a dahil değildir; ayrı dosya olarak açılır.

## Kimlik bilgileri ve güvenlik

Kimlik bilgileri varsayılan olarak `%APPDATA%\fitness-dashboard\` dizininde tutulur:

- `credentials.json`: API anahtarı ve sporcu ID'si; `encrypted: true` ve AES-256-GCM şifreli yük.
- `credential.key`: `CREDENTIAL_ENCRYPTION_KEY` verilmediyse üretilen 32 baytlık anahtar.

Eski düz metin `.local/credentials.json` dosyası sunucu ilk açılışta şifreli hedefe taşınır; yeni dosya geri okunarak doğrulanmadan eski dosya silinmez. `CREDENTIAL_ENCRYPTION_KEY` ortam değişkeni verilirse dosyadaki anahtar yerine bu değer kullanılır. Anahtar kaybolursa şifreli kimlik dosyası açılamaz; anahtarı güvenli bir yerde yedekleyin.

API tarafında Host allowlist, Origin kontrolü, `X-Requested-With` CSRF başlığı, istek hızı sınırı, güvenlik başlıkları ve JSON hata yanıtları uygulanır. Upstream hata ayrıntıları istemciye aktarılmaz. Arayüz ve API yalnızca `127.0.0.1` üzerinde çalışacak şekilde tasarlanmıştır; API'yi ağa açmayın.

## Bilinen bağımlılık bulguları

Son denetimde `npm audit`, geliştirme/derleme bağımlılıklarında 11 bulgu (10 moderate, 1 high) bildirdi; `npm audit --omit=dev` üretim bağımlılıklarında bulgu bildirmedi. Bulgular Vite, esbuild, vite-plugin-pwa/workbox ve electron-builder araç zincirini ve geçişli bağımlılıklarını etkiliyor. `npm audit fix --force` kırıcı sürüm yükseltmeleri önerdiğinden otomatik uygulanmamalı; uyumluluk ayrı bir dalda test edilmelidir. Vite yükseltme planı `/yonetim.html` panelindeki 4. haftada yer alır.

## Komutlar

```bash
npm run dev:all       # Arayüz ve API sunucusu
npm run dev            # Yalnızca arayüz
npm run dev:api        # Yalnızca API sunucusu
npm run test:analysis  # Analiz ve veri testleri
npm run test:security  # API güvenliği ve kimlik şifreleme testleri
npm run build          # Üretim derlemesi
npm run preview        # Üretim derlemesini önizleme
```

## Lisans

Bu proje [MIT Lisansı](LICENSE) altında sunulmaktadır.
