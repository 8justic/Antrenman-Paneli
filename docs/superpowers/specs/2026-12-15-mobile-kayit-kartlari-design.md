# Mobil Kayıt Kartları + Başlık/Sekme Sıkıştırma — Tasarım Notu

Tarih: 2026-12-15 · Kapsam: Antrenman Paneli arayüzü (mobil ≤640px)
Boyut: küçük değişiklik · Yaklaşım: (b) kart düzeni (kullanıcının seçimi)

## Niyet ve neden

Paneli telefondan kullanırken bazı bölümler ya ekrandan taşıyor ya da içerik
iki ekran aşağıda başlıyor. Ayakkabılar sekmesi mobilde düzgün çalışıyor;
kullanıcı "diğer kısımları da" aynı seviyeye getirmeyi istiyor.

Ölçülmüş mevcut durum (Playwright, 390×844, 14 sekmenin tamamı):

| Sekme | Durum |
|-------|-------|
| Etkinlikler | tablo 746px → belge 783px. Ekrana 2 katı geniş. |
| Fitness | tablo 582px → belge 619px. |
| Wellness | tablo 534px → belge 571px. |
| Akıllı Saat | `p.watch-signal-note` 3px taşıyor. |
| Kalan 9 sekme | yatay taşma yok, ama başlık + 3 gruplu sekme çubuğu ~500px yiyor. |
| 820px (tablet) | tüm sekmeler temiz; sadece `dd` +53px, ısı haritası hafta etiketi +6px kırpılıyor. |

Kök sebep: `RecordTable.jsx:40` sarmalayıcıyı basıyor ama `.record-table`,
`.record-table-scroll`, `.record-search`, `.record-pagination`,
`.record-details` için **hiçbir CSS dosyasında kural yok**. Üç sekme
stillendirilmemiş ham tablo basıyor.

## Hedefler

- 390px ve 820px'te hiçbir sekmede belgede yatay taşma olmaması.
- Etkinlikler / Fitness / Wellness satırlarının telefonda kart olarak okunması.
- Telefonun ilk ekranında sekme çubuğu yerine içeriğin başlaması.
- Masaüstü (≥640px) görünümünün birebir aynı kalması.

## Hedef olmayanlar

- Sekme sisteminin masaüstü tasarımının değişmesi; alt navigasyon; PWA çalışması;
  tablo verisinin azaltılması veya sütun silinmesi.

## Anti-hedefler

- Veri saklayarak "düzeltmek" (taşmayı `overflow:hidden` ile kesmek).
- Masaüstünde tablonun bozulması veya aynı satırın iki kere render edilmesi.

## Kısıtlar

- Renk/boyut/yazı değerleri `design-tokens.css` tokenlarından gelir (AGENTS.md).
- Değişiklik üç ortama da uygulanır: `Main/Canlı`, `Demo`, `Dev`.
- `RecordTable` üç sekme tarafından paylaşılıyor; ayrık bir yol izlenmez.

## Yaklaşımlar

- **(a) Yan yatay kaydırma + yapışık tarih sütunu.** İşaretleme değişmez, tek
  CSS. Takas: 5–6 sütunu parmakla kaydırarak okumak zor; hücreler birbirinden
  kopuk görünür. → **Kabul edilmedi.**
- **(b) Kart düzeni (seçilen).** `RecordTable` mobilde `<table>` yerine kart
  listesi basar. Takas: iki satırı yan yana karşılaştırmak mümkün değil; mobilde
  zaten gereksiz. Ek bir React render yolu gerekir.
- (c) Sütun sayısını mobilde azaltmak. → Elenir: veri kaybı, anti-hedef.

## Karar verilen "nasıl"

1. **Kart içeriği (benim kararım, sekme başına yapılandırma yok):** kartın
   başlığı `columns[0]`ın değeri (üç sekmede de tarih), alt etiketi
   `columns[1]`in değeri varsa; kalan sütunlar `etiket: değer` çiftleri olarak
   alt alta. Böylece Etkinlikler / Fitness / Wellness aynı kodu kullanır.
2. **Ayrıntı bloğu:** `<details>` ("Alanları gör") kartın altında durur;
   `detailsFullWidth` davranışı kartta anlamsız olduğu için mobilde tek yol.
3. **Kırılma noktası (benim kararım):** `matchMedia('(max-width: 639px)')`.
   Mevcut `useResponsiveBreakpoint` hook'u `resize` dinliyor ve export edilmiyor;
   `RecordTable` içine küçük bir `useCompactLayout()` eklenir — tek tabloya
   piksel piksel re-render yüklememek için. Masaüstünde tablo, mobilde kart;
   asla ikisi birlikte.
4. **Arama + sayfalama:** kart modunda da aynı yerlerinde kalır.
5. **Kart stili:** `--color-bg-surface` zemin, `--color-border-subtle` kenarlık,
   `--radius-md`, `--space-3` iç boşluk; mevcut `.shoe-row` ritmiyle aynı aile.
6. **Sekme çubuğu mobilde:** `.tab-group-items` satır olur, `flex-wrap` kapanır
   ve `overflow-x: auto` + `scroll-snap-type: x proximity` ile tek satırda kayar;
   grup etiketleri kalır. Üç sarılan satır → üç kaydırılabilir satır.
7. **Başlık eylemleri mobilde:** butonlar saklanmaz; `.header-actions` tek
   satırda yatay kayar. "Paylaşılabilir uygulamayı indir" uzun etiketi
   `--font-size-sm` ile tek satıra sığmazsa kısaltma yapılmaz, kaydırma yeter.
8. **Küçük taşmalar:** `.watch-signal-note`, `dd`, `span.heatmap-week-date-range`
   için `overflow-wrap: anywhere` / `min-width: 0`; `.record-table-scroll`
   masaüstü için `overflow-x: auto` (güvenlik ağı).

## Testler (önce kırmızı)

`tests/ui-e2e/responsive.test.mjs` genişletilir:
- 390px'te Etkinlikler/Fitness/Wellness: belge taşmaz, `.record-card` var,
  `.record-table table` yok.
- 1440px'te tam tersi: tablo var, kart yok.
- Mevcut sekme listesi 14 sekmenin tamamını kapsayacak şekilde güncellenir.

## Yapımcıya kalan

Kart içi tipografi boyutları, `scroll-snap` ayarı ve kartlar arası boşluk;
tokenlar içinde kalmak kaydıyla.
