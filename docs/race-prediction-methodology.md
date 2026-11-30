# Yarış tahminlerinin dayanağı

## Yol koşusu

Yol tahmini Jack Daniels'ın VDOT yaklaşımını kullanır. Önce koşu hızından oksijen gereksinimi hesaplanır:

`VO2 = -4.60 + 0.182258v + 0.000104v²` (`v`: metre/dakika).

VDOT, bu gereksinimin yarış süresine bağlı VO2max kullanım oranına bölünmesiyle bulunur:

`VDOT = VO2 / (0.8 + 0.1894393e^(-0.012778t) + 0.2989558e^(-0.1932605t))` (`t`: dakika).

Önceki uygulama yalnızca ilk polinomu kullanıyordu; bu, performansı özellikle farklı yarış sürelerinde aynı ölçekte değerlendirmiyor ve VDOT'u sistematik olarak düşük hesaplayabiliyordu. Hedef süre, aynı denklemde sayısal çözümle bulunur. Bu bir eşdeğer performans modelidir; yarış garantisi değildir.

Yalnızca kullanıcı tarafından **Yol yarışı** olarak işaretlenen koşular modele girer. Normal antrenmanlar, patika yarışları ve yeterli mesafe/süre bilgisi olmayan kayıtlar dışarıda kalır. Tahminin kaynağı ve son yarış verisinin güncelliği gösterilir. İki veya daha fazla yakın dönem yarış kaydı olmadığında güven düzeyi yüksek gösterilmez.

## Patika koşusu

Patika süresi yol VDOT'undan türetilmez. Mesafe tek başına yeterli değildir: toplam tırmanış, inişlerin teknikliği, zemin ve hava koşulları sonucu değiştirebilir. Karşılaştırılabilir parkur verisi olmadan süre üretmek sahte kesinlik olacağından, işaretlenmiş patika yarışları ayrı bir referans listesinde gösterilir; bu sürüm genel bir patika süre tahmini üretmez.

Bu temkinlilik, Fornasiero ve arkadaşlarının 23 amatör patika koşucusunu izlediği, 4.000 m toplam tırmanış içeren 65 km dağ ultramaratonu çalışmasıyla uyumludur: laboratuvar değişkenleri yarış süresi varyansının %59'unu açıklamıştır (Journal of Sports Sciences, 2018; 36(11):1287–1295; [DOI](https://doi.org/10.1080/02640414.2017.1374707)). Bu tek yarış bağlamıdır; tüm parkurlara genellenmez.

## Kaynaklar ve sınırlar

- Jack Daniels, *Daniels' Running Formula*, 4. baskı, Human Kinetics, 2022; [yayıncı kaydı](https://doi.org/10.5040/9781718219113).
- V.O2, [VDOT hesaplayıcısı ve eşdeğer yarış performansları](https://vdoto2.com/calculator/): güncel veya tahmini yarış sonucundan VDOT ve eşdeğer performans üretimini açıklar.
- Fornasiero et al., [Physiological intensity profile, exercise load and performance predictors of a 65-km mountain ultra-marathon](https://pubmed.ncbi.nlm.nih.gov/28869746/).

Uygulamaya ait sonuç geçmişiyle geriye dönük hata ölçümü henüz yapılmadı; bu nedenle model doğruluğu kişiye özel olarak kalibre edilmiş gibi sunulmaz. Haberler akışıysa yalnızca son yedi günün başlık, yayıncı ve bağlantı bilgisini gösterir. Google Haberler RSS koşulları bu feed'i kişisel, ticari olmayan bir feed okuyucu kullanımıyla sınırlar.
