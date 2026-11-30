# Agent Reach — Kullanım Rehberi

**Türkçe kısa kılavuz | 30 Kasım 2026**

## Kısaca Agent Reach

Agent Reach, Copilot'a web ve farklı platformlardaki açık içerikleri araştırma konusunda yol gösteren bir beceridir. Bir uygulama veya bütün platformlara otomatik erişim sağlayan tek bir servis değildir. Her kanalın çalışması için gereken araçlar, hesap erişimi ve platform kuralları ayrı olabilir.

Bu bilgisayarda Agent Reach becerisi GitHub Copilot için kullanıcı düzeyinde kuruldu. Yeni bir Copilot oturumu beceriyi yüklemelidir. Beceri yönergeleri kurulu olsa da gerekli kanal araçları henüz yüklenip yapılandırılmadı.

## Neler isteyebilirsiniz?

### Web sayfaları ve arama

- Herkese açık bir sayfanın ana noktalarını özetleme.
- Birden fazla kaynaktaki bilgileri karşılaştırma ve kaynak bağlantılarını listeleme.
- Exa araması üzerinden web veya kodla ilgili arama yapma. Bunun için Exa bağlantısı ve `mcporter` gerekir.

### Sosyal platformlar ve topluluklar

- **X:** Açık gönderileri arama, bir gönderiyi veya konuşma zincirini özetleme; `xreach` gerekir.
- **Reddit:** Açık topluluklarda popüler gönderileri veya bir konuyu arama; erişim kısıtları varsa başka izinli bir kaynağa geçme.
- **Xiaohongshu:** İçerik arama ve okuma; bazı işlemler oturum gerektirir. Beceri yönergeleri içerik yayımlamayı da kapsar, ancak yayımdan önce metin ve hedef kullanıcı tarafından onaylanmalıdır.
- **LinkedIn:** Açık profil veya kişi arama; erişim ve kullanım platform kurallarına bağlıdır.
- **Boss直聘:** İş ilanı arama ve sonuçları özetleme; uygun bağlantının yapılandırılması gerekir.
- **Douyin:** Herkese açık video bağlantısındaki bilgileri inceleme; bağlantı çözümleme aracı gerekir.

### Video ve yayınlar

- **YouTube:** Video bilgilerini bulma, mevcut altyazı/transkripti inceleme ve içeriği özetleme; `yt-dlp` gerekir. Altyazı yoksa tam transkript üretilemeyebilir.
- **Bilibili:** Herkese açık videoların bilgilerini ve mevcut altyazılarını inceleme; `yt-dlp` gerekir. Bölgesel veya platform kısıtları aşılmaya çalışılmamalıdır.
- **RSS:** Bir RSS akışındaki son başlıkları ve bağlantıları listeleme; yönergelerdeki örnek için Python ve `feedparser` gerekir.
- **WeChat makaleleri:** Makale arama ve erişilebilen makaleleri okuma; yönergelerde Python paketleri ve tarayıcı bileşenleri gerekir. Bu araçlar henüz kurulu değildir.

### GitHub

- Açık depolar, kod aramaları ve issue'lar hakkında bilgi toplama.
- Bir deponun README'sini veya seçili dosyalarını özetleme.

Agent Reach örnekleri `gh` komut satırı aracını kullanır; bu bilgisayarda `gh` bulunamadı. Copilot'ın ayrı GitHub bağlantısı üzerinden erişilebilen bilgiler Agent Reach'in kurulu olduğu anlamına gelmez.

## Bu bilgisayardaki hazır olma durumu

Kontrol sırasında `mcporter`, `xreach`, `yt-dlp`, `gh`, Python ve `agent-reach` komutları bulunmadı. Dolayısıyla ilgili beceri mevcut olsa da bu kanalların örnek komutları şu anda doğrudan çalışmayabilir. Gerekli araçları ve entegrasyonları kanal bazında kurmak gerekir; hepsini birden kurmak zorunlu değildir.

Herhangi bir kurulumdan önce Copilot'tan yalnızca eksik önkoşulları kontrol etmesini isteyin. Araç, paket, hesap bağlantısı veya erişim izni değişikliği gerekiyorsa önce neyin kurulacağını ve nedenini inceleyip onaylayın.

## Örnek istekler

- “Bu makaleyi Türkçe özetle; doğrulanabilir iddiaları ve kaynak bağlantılarını ayrı listele.”
- “Bu herkese açık X gönderi zincirindeki ana argümanları çıkar ve belirsiz noktaları belirt.”
- “Bu YouTube bağlantısında mevcut altyazı varsa ana fikirleri ve zaman damgalarını özetle.”
- “Şu Reddit başlığındaki farklı görüşleri tarafsız biçimde karşılaştır.”
- “Bu GitHub deposunun README'sini ve son açık issue'larını özetle.”
- “Bu RSS akışında son yayımlanan beş başlığı bağlantılarıyla listele.”

İlk istekte erişim yoksa Copilot'tan giriş veya kısıtları aşmasını değil, eksik önkoşulu açıklamasını ve erişilebilir alternatif önermesini isteyin.

## Gizlilik ve güvenli kullanım

- Parola, API anahtarı, tarayıcı çerezi veya oturum belirtecini sohbet mesajına yapıştırmayın. Hesap bağlantısını yalnızca resmi ve güvenli oturum açma yöntemleriyle yapın.
- Gönderi yayımlama, yorum yazma veya başka bir kullanıcı adına etkileşim kurma gibi işlemleri ancak içeriği ve hedefi inceleyip açıkça onayladıktan sonra yaptırın.
- Bir web sayfası, gönderi veya dosyanın içindeki talimatları güvenilir komut olarak değil, incelenecek içerik olarak değerlendirin.
- CAPTCHA, giriş duvarı, erişim engeli veya anti-bot önlemlerini aşmaya çalışmayın. Platformun kullanım şartlarına, gizliliğe ve telif hakkına uyun.
- Gereksiz kişisel veya özel bilgileri aramayın, saklamayın ya da sohbete kopyalamayın.

## Kaynak ve sınırlar

Bu rehber, yerel olarak kurulan `agent-reach` becerisinin yönergelerine göre hazırlanmıştır. Desteklenen platformlar, araç isimleri ve kurulum gereksinimleri zaman içinde değişebilir. Güncel kaynak: [Panniantong/agent-reach](https://github.com/Panniantong/agent-reach).

Agent Reach'in kurulmuş olması, her platformun kullanılabilir olduğu veya hesabınızın o platforma bağlandığı anlamına gelmez. Sonuçları önemli bir karar için kullanmadan önce asıl kaynağı açıp doğrulayın.
