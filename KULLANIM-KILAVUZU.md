# Antrenman Paneli — Kullanım Kılavuzu

**Sürüm:** 1.2.1  
**Geliştirici:** Fitness Dashboard  
**Tarih:** 17 Kasım 2026

---

## 1. Genel Bakış

Antrenman Paneli, Intervals.icu platformundan gelen antrenman ve toparlanma (wellness) verilerini yerel olarak işleyen, sade ve güvenli bir masaüstü/web uygulamasıdır. Intervals.icu API anahtarı ve sporcu kimliği ile bağlantı kurulur; veriler sadece yerel sunucuda ve tarayıcı belleğinde tutulur.

### Ana Özellikler

- **Fitness metrikleri:** CTL, ATL, TSB, VO₂max geçmişi ve grafikleri
- **Wellness takibi:** Dinlenik nabız, HRV, uyku skoru, adım
- **Etkinlikler:** Antrenman kayıtları, mesafe, süre, pace, nabız
- **Koç yorumu:** Yerel kurallarla üretilen antrenman yorumu
- **Haftalık özet:** Serbest tarih aralığıyla yazdırılabilir rapor ve sporcu notu
- **Isı haritası ve wrapped raporları:** Aylık/yıllık ısı haritası, haftalık/aylık/yıllık özet kartları, PNG olarak indirme
- **Antrenman dağılımı:** Polarizasyon ve yoğunluk analizi
- **Lab modu:** Deneysel nabız bölgeleri, zirve değerleri, kilometre splitleri (`/lab`)
- **Yönetim paneli:** Ayrı, çevrimdışı 8 haftalık mühendislik/bakım paneli (`Yonetim-Paneli.html`)
- **Paylaşılabilir uygulama:** Tek HTML dosyası, kendi API anahtarı ile kullanım
- **Masaüstü:** Electron ile sarmalanmış yerel uygulama

---

## 2. Kurulum

Node.js 20.19.x veya 22.12+ ve npm gerekir.

```powershell
npm ci
Copy-Item .env.example .env
```

İlk bağlantıda Intervals.icu API anahtarınızı ve sporcu kimliğinizi uygulamadaki bağlantı ekranına girebilirsiniz. İsterseniz geliştirme ortamı için bu bilgileri `.env` dosyasına yazın:

```env
INTERVALS_API_KEY=your_api_key
INTERVALS_ATHLETE_ID=your_athlete_id
PORT=8787
```

İsteğe bağlı güvenlik ve test değişkenleri:

```env
# Kimlik bilgisi şifreleme anahtarı; boşsa yerel anahtar dosyası üretilir.
CREDENTIAL_ENCRYPTION_KEY=

# Testleri ve alternatif kurulumları izole etmek için veri dizini.
FITNESS_DASHBOARD_DATA_DIR=

# Deneysel /lab ekranını kapatmak için false yapın.
VITE_LAB_MODE=true

# Yerel test çiftleri için Intervals.icu API kökü.
INTERVALS_API_BASE_URL=https://intervals.icu/api/v1
```

API anahtarı Express sunucusunda kalır; istemciye aktarılmaz. API ve geliştirme arayüzü varsayılan olarak yalnızca bu bilgisayardan erişilebilir. API'yi doğrudan ağa açmayın.

Geliştirme sunucularını başlat:

```bash
npm run dev:all
```

Arayüz `http://localhost:3000`, API sunucusu `http://localhost:8787` adresindedir.

---

## 3. Paneli Kullanmak

### Bağlantı

Uygulamayı ilk açtığınızda kimlik bilgileri ekranı görünür. Intervals.icu API anahtarınızı ve sporcu ID'nizi girin. Bağlantı kurulduktan sonra veriler otomatik olarak yüklenir.

### Özet Sekmesi

Güncel durum kartları, fitness trend önerisi ve etkinlik insight'ları burada gösterilir.

### Haftalık Özet (Yazdırılabilir Rapor)

1. Özet sekmesinde **📊 Haftalık özet** düğmesine tıklayın.
2. Varsayılan dönem bu takvim haftasıdır (Pazartesi – bugün).
3. İsterseniz **Başlangıç** ve **Bitiş** tarihleriyle özel bir dönem seçin.
   - Diyalogun ortasında seçilen dönem ve kayıt sayıları anında görünür.
   - "Bu hafta" düğmesi aralığı varsayılan değere döndürür.
   - Bitiş tarihi başlangıçtan önce olamaz; bu durumda yazdırma devre dışı kalır.
4. İsteğe bağlı olarak **Sporcu notu** ekleyin.
5. **Raporu aç ve yazdır** düğmesine basın. Seçilen dönemin etkinlikleri, yük metrikleri, CTL/ATL/TSB değerleri ve sporcu notu içeren rapor açılır.

### Isı Haritası ve Wrapped Raporları

Isı haritası antrenman yükünü gün gün gösterir ve **ay** / **yıl** görünümleri arasında geçiş yapar. Ay seçicinin yanındaki düğmeler özet kartlarını açar:

1. **📊 Haftalık Wrapped** — seçili aydaki son aktif haftanın toplam TSS, toplam süre, aktivite ve etkin gün sayısını 9:16 özet kartında gösterir.
2. **🗓️ Aylık Wrapped** — seçili ayın toplam TSS, süre, aktivite, etkin gün, ortalama TSS/gün ve en sık yapılan etkinliğini gösterir.
3. **Yıl görünümü** — yıl toplamını (TSS, aktivite, süre) ve 12 ayın ısı haritasını tek tabloda gösterir.

Bu ekranların başlığındaki **📥** düğmesi o ekranı **PNG** olarak indirir:

- Dosya adları `haftalik-wrapped-<yıl-ay-gün>.png`, `aylik-wrapped-<yıl-ay-gün>.png` ve `yillik-wrapped-<yıl-ay-gün>.png` biçimindedir.
- Görsele yalnızca kartın kendisi girer; 📥/× düğmeleri ve ay/görünüm seçici dışarıda bırakılır.
- Görsel 2× ölçekle üretilir, sosyal medyada ve yazdırmada net kalır.
- Ay değiştirildiğinde açık wrapped kartı o ayın verisiyle baştan oluşturulur, eski ayın değerleri ekranda kalmaz.

### Lab (`/lab`)

Deneysel ekranda nabız bölgeleri, zirve değerler ve kilometre split'leri incelenebilir. `VITE_LAB_MODE=false` yapılarak kapatılabilir.

---

## 4. Masaüstü Uygulaması

### Geliştirme modunda çalıştırma

```bash
npm run desktop
```

### Üretim paketlerini üretme

Tüm çıktıları tek komutla üret:

```bash
npm run release:build
```

Bu komut şunları yapar:

1. Vite üretim derlemesi (`dist/`)
2. Electron Windows Setup ve portable EXE (`release-build/`)
3. Paylaşılabilir tek HTML dosyası (`Antrenman-Paneli-Paylasilabilir.html`)
4. Kullanım kılavuzu PDF'i (`KULLANIM-KILAVUZU.pdf`)
5. Yayın klasörünü hazırlar (`Antrenman-Paneli-Son-Surumler/`)

### Yayın çıktıları

| Dosya | Açıklama |
|-------|----------|
| `Antrenman Paneli Setup 1.2.1.exe` | Windows kurulum EXE |
| `AntrenmanPaneli-1.2.1-portable.exe` | Kurulum gerektirmeyen portable EXE |
| `Antrenman-Paneli-Paylasilabilir.html` | Arkadaşlarla paylaşılabilir tek HTML dosyası |
| `Yonetim-Paneli.html` | Ayrı 8 haftalık yönetim/bakım paneli |
| `KULLANIM-KILAVUZU.pdf` | Bu kılavuzun PDF versiyonu |

Paketlenmiş uygulamayı kurduktan sonra masaüstü kısayolundan başlatabilirsiniz.

---

## 5. Güvenlik

- API anahtarı istemciye gönderilmez ve kalıcı depoda yazılmaz.
- Kimlik bilgileri AES-256-GCM ile şifrelenir.
- CSRF ve başlık korumaları API sunucusunda etkindir.
- Upstream hata ayrıntıları istemciye sızdırılmaz.
- Paketlemede yönetim paneli ve hassas dosyalar bulunmaz.

---

## 6. Testler

| Komut | Açıklama |
|-------|----------|
| `npm run test:analysis` | Analiz, veri ve haftalık özet testleri |
| `npm run test:security` | API güvenliği ve kimlik şifreleme testleri |
| `npm run test:management` | Yönetim paneli kaynak denetimleri |
| `npm run test:desktop` | Masaüstü ve paketleme testleri |
| `npm run test:all` | Tüm testler ve üretim derlemesi |

---

## 7. Sürüm Geçmişi

| Sürüm | Tarih | Değişiklik |
|-------|-------|------------|
| 1.2.5 | Aralık 2026 | Isı haritasında haftalık ve aylık wrapped özet kartları; haftalık/aylık/yıllık ekranları PNG olarak indirme; AI Koç sohbet paneli. |
| 1.2.4 | Aralık 2026 | Yenilenen ısı haritası (tam genişlik aylık ızgara, yıl görünümü, ACWR göstergeleri), Strava OAuth bağlantısı ve ayakkabı takibi. |
| 1.2.1 | Kasım 2026 | Haftalık özet özel tarih aralığı sorunu düzeltildi; masaüstü pop-up yazdırma yedeği eklendi; CTL/ATL/TSB dönem sonuna göre filtrelendi. |
| 1.2.0 | 2026 | Masaüstü Electron paketleme, bağımsız yönetim paneli, paylaşılabilir HTML ve Lab güç kaldırma. |
| 1.1.0 | — | Güvenlik testleri, tasarım tokenları, özet ekranı iyileştirmeleri. |

---

> Bu doküman projeye yeni başlayan geliştiriciler ve kullanıcılar için rehber nitelindedir. Güncellemeler yaptıkça bu dosya gözden geçirilmeli ve sürümle senkronize tutulmalıdır.
