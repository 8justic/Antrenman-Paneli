# Product

<!-- impeccable:product-schema 1 -->

## Platform
web

## Users
Bireysel koşucular; her kullanıcı kendi desteklenen antrenman hesabındaki etkinlik ve toparlanma verilerini takip eder.

## Product Purpose
Antrenman, fitness ve wellness geçmişini tek bir panelde anlaşılır biçimde gösterip koşucunun kendi performansını ve yaklaşan yarışlarını değerlendirmesine yardımcı olmak.

## Positioning
Kişisel antrenman verisini yerel panelde işleyen; tahminleri gerçek kayıtlardan ayıran ve veri yetersizliğini açıkça gösteren bir yardımcı. Kişisel veriler harici AI servisine gönderilmez.

## Operating Context
Uygulama tarayıcıda veya Electron masaüstü sarmalayıcısında kullanılır. Kullanıcı kendi hesabını bağlar; uygulama yerel API üzerinden desteklenen servislerden veri alır. Haberler sekmesi Türkiye ve uluslararası koşu/patika koşusu haberlerini son yedi gün içinde gösterir; günlük önbellek ve elle yenileme kullanır.

## Capabilities and Constraints
- Mevcut uygulama etkinlik, fitness ve wellness verilerini, yerel analizleri ve yarış takvimini sunar.
- Kişisel API anahtarları istemciye aktarılmaz; kullanıcı verisi yerel uygulama akışında kalır.
- Haber başlıkları yalnızca kaynak ve özgün makale bağlantısıyla gösterilir; haber servisi kullanıcı antrenman verisine erişmez.
- Yol tahminleri yalnızca açıkça yarış olarak işaretlenmiş veya yarış olduğu doğrulanmış yol performanslarına dayanır.
- Patika tahminleri yol modelinden ayrı ve temkinli olmalıdır. Parkur mesafesi/yükselti bilgisi veya yeterli patika performansı yoksa süre tahmini uydurulmaz.
- Gerçek performans, model tahmini ve veri güveni arayüzde birbirinden ayırt edilir.

## Evidence on Hand
- `README.md`: uygulama amacı, veri akışı, yerel gizlilik ve platform bilgisi.
- `src/utils/racePrediction.js` ve `src/components/RacePredictions.jsx`: mevcut tahmin hesaplaması ve kullanıcı arayüzü.
- `src/data/turkeyRaces.js`: kaynak bağlantılı Türkiye yarış takvimi.
- `docs/kosu-bilimsel-makale-taramasi.md`: koşu performansı ve antrenman konusunda mevcut araştırma notları; tahmin formülleri için kaynaklar ayrıca doğrulanmalıdır.
- Mevcut yarış tahminlerinin doğruluğunu ölçen kişisel sonuç kümesi henüz tanımlı değildir.

## Product Principles
- Kullanıcının özel antrenman verisini harici haber kaynaklarına veya AI servisine gönderme.
- Ölçülen sonucu tahminden ayır; kaynak, tarih ve belirsizliği göster.
- Veri veya parkur girdileri yetersizse tahmin üretmek yerine bunu açıkça belirt.
- Dış haberleri kısa başlık ve kaynak bağlantısı olarak sun; yayıncının içeriğini kopyalama.

## Accessibility & Inclusion
Gezinme klavye ile kullanılabilir kalmalı; haber kartları ve tahmin açıklamaları küçük ekranlarda da okunabilir olmalıdır.
