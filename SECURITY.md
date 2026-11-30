# Güvenlik Politikası

## Desteklenen sürüm

Yalnızca `main` dalındaki güncel sürüm için güvenlik düzeltmesi yapılır.

## Güvenlik açığı bildirme

API anahtarı, kişisel antrenman verisi veya istismar ayrıntısı içeren bir konuyu **public issue** olarak açmayın.

GitHub deposunun **Security** sekmesindeki özel güvenlik bildirimi seçeneğini kullanın. Bu seçenek etkin değilse, önce genel bir issue açmadan depo sahibine başka bir güvenli kanaldan ulaşın. Bildirime yeniden üretim adımlarını, etkiyi ve varsa güvenli bir düzeltme önerisini ekleyin; gerçek anahtarları veya kullanıcı verilerini eklemeyin.

## Kullanıcı verileri ve anahtarlar

- Intervals.icu API anahtarını yalnızca yerel bağlantı ekranına veya yerel `.env` dosyanıza girin.
- `.env`, kimlik dosyaları, ekran görüntüleri, dışa aktarımlar ve gerçek etkinlik verileri Git'e eklenmemelidir.
- Uygulamanın API sunucusunu internetten erişilebilir hale getirmeyin; tasarım yalnızca yerel kullanım içindir.
- Bir anahtar yanlışlıkla yayımlandıysa derhal ilgili sağlayıcıdan iptal edin, sonra depodan ve Git geçmişinden kaldırın.
