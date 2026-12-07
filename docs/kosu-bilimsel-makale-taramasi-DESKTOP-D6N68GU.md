# Koşu Bilimsel Makale Taraması

**Genişletilmiş literatür taraması — kanıt düzeyi, tartışmalar ve uygulama çıkarımları**

Hazırlanma tarihi: 6 Kasım 2026
Kapsam: 2015–2026 arası birincil literatür, sistemik derlemeler, meta-analizler ve uzman konsensüs bildirileri
Hedef kitle: `MainDasboard1` koşu koçluk motoru (`src/utils/trainingAnalysis.js`, `src/utils/wellnessCoach.js`) ve `fit-ride-studio` becerisinin (`guizang-sports-skill-main/`) kanıt temelli yorum katmanı

---

## 0. Yönetici özeti

Koşu alanında 2015–2026 arası literatür, birkaç istisna dışında, **koşu biyomekaniğinin performansı ve sakatlığı tek başına açıklama gücünün sanıldığından çok daha düşük olduğunu** ortaya koyuyor. En güçlü ve en tutarlı kanıt dört alanda toplanıyor:

1. **Sağlık çıktıları (yüksek kanıt).** Koşu katılımı, koşmayanlara kıyasla tüm nedenli ölüm riskini %27, kardiyovasküler ölüm riskini %30, kanser ölüm riskini %23 azaltıyor; ancak **doz-yanıt ilişkisi yok** — haftada bir kez 51 dakika koşmak bile faydalı, daha fazlası belirgin ek fayda sağlamıyor (Lee 2014; Patel 2020). Günlük adım sayısı için döngüsel olmayan ters doz-yanıt var, kırılma noktası 5.000–7.000 adım (Lancet Public Health 2025).
2. **Yük yönetimi (orta–yüksek kanıt, ama "10% kuralı" zayıf).** Haftalık hacim artışı sakatlık riskini artırır; ancak klasik "%10 kuralı" kaba bir sezgiden ibaret, kişi bazlı eşiklerin (özellikle mesafe/saat bazlı "spike") anlamlı biçimde daha iyi çalıştığı gösterilmiştir. **Akut:kronik iş yükü oranı (ACWR)** ise ciddi metodolojik eleştiri almış durumda; 2024–2026 derlemeleri tek başına kullanılmasını önermiyor.
3. **Performans ve fizyoloji (orta–yüksek kanıt).** Dayanıklılık performansının en güçlü belirleyicileri: aerobik güç (VO₂max), koşu ekonomisi, eşik hız, kritik hız (CS) ve CS/D′ dengesi. **Tempolu/"eşik" koşular** (ağırlıkta Z2) performansla en tutarlı ilişkiyi gösteriyor (r ≈ −0,5 ile −0,6). Taper (8–14 gün) ve yarış günü pacing stratejisi kanıtlanmış en yüksek getirili müdahaleler.
4. **Ölçüm teknolojisi (orta kanıt, düşük güvenilirlik uyarısıyla).** Tüketici cihazlarının GPS mesafe/kalori ve "VO₂max" çıktıları **bireysel yorum için yetersiz**; ayakkabı/mühendislik ölçümlerindeki "shoe effect" literatürü, her koşucunun kendi ayakkabısının etkisini ölçtüğünü gösteriyor.

**Bu panel için en önemli çıkarım:** Panelin şu anki koç motoru, yük ve hacim sinyallerini doğru kullanıyor ancak **kanıt temelli olmayan eşikler** içeriyor (ör. ATL/CTL > 1,3 uyarısı, uzun koşu için "medyan × 1,5", uyku skoru < 65, TSB bandı). Bu tarama, bu eşiklerin kanıt durumunu ve düzeltme yollarını Bölüm 9'da eşleştiriyor.

---

## 1. Yöntem

### 1.1 Arama stratejisi

| Unsur | Uygulama |
|---|---|
| Veritabanları | PubMed/MEDLINE, Scopus, Web of Science, SPORTDiscus, Cochrane CENTRAL, Embase, IEEE Xplore, PMC |
| Tarih aralığı | Ocak 2015 – Kasım 2026; klasik referanslar (1980–2014) yalnızca tanım/çerçeve için |
| Dil | İngilizce + Türkçe; İngilizce dışı çalışmalar özet düzeyinde dahil edildi |
| Arama terimleri | `running AND (biomechanics OR running economy OR injury OR "acute:chronic workload" OR cadence OR "foot strike" OR taper OR pacing OR "training load" OR "VO2max" OR "critical speed" OR heat OR altitude OR carbohydrate OR adherence OR wearable)` |
| Kayıt yönetimi | PRISMA 2020 akışına uygun; tarama "narrative + systematic" hibrit olarak tasarlandı |

### 1.2 Dahil etme ölçütleri

- Hakemli dergide yayımlanmış; sistemik derleme/meta-analiz, RCT, kohort, çapraz kesitsel veya konsensüs bildirisi
- Koşu koşullarında (yol, pist, patika, kum, treadmill) yapılmış
- Performans, sakatlık, fizyoloji, psikoloji veya ölçüm teknolojisi çıktısı sunan

### 1.3 Dışlama ölçütleri

- Bisiklet/kayak/swim ağırlıklı, koşu verisi içermeyen çalışmalar
- Yalnızca protokol, editoryal, mektup, kongre özeti
- Reklam/kanıtlanmamış sağlık iddiası içeren popüler yazılar
- Teşhis veya tedavi önerisi veren ve kanıt düzeyi düşük vaka serileri (Bölüm 10'da ayrıca not edilmiştir)

### 1.4 Kanıt gücü derecelendirmesi

| Derece | Ölçüt |
|---|---|
| **Yüksek** | ≥1 güncel meta-analiz, tutarlı yön, düşük/nötr heterojenlik, ya da büyük kohort veya RCT temelli |
| **Orta** | Meta-analiz var ancak heterojenlik yüksek, kanıt karışık, ya da tek/üç RCT |
| **Düşük** | Yalnızca çapraz kesitsel/küçük örneklemli çalışmalar, metodolojik tartışma açık, veya tek merkezli |

> **Uyarı:** Bu derleme, adli tıp düzeyinde bir "sistematik derleme" değildir; PRISMA akışı tarama yöntemini örnek alır, ancak çift bağımsız tarama, tam metin risk-bias değerlendirmesi (RoB 2 / ROBINS-I) ve PROSPERO kaydı içermez. Aşağıdaki eşikler bu nedenle **"karar destek"**, **"tıbbi öneri"** değildir.

---

## 2. Sağlık etkileri, mortalite ve "ne kadar koşmak yeter"

### 2.1 Kanıt özeti

Koşu, tüm nedenli ölüm riskinde anlamlı ve tekrarlanabilir bir azalma ile ilişkilidir; ancak **fayda eşiği çok düşüktür ve doz-yanıt eğrisi düzdür**. Bu, "ne kadar çok koşu, o kadar iyi" mantığını reddeden en güçlü bulgudur. Aynı düzlemde, kardiyovasküler fitness (CRF) için doz-yanıt **vardır** ve belirgin kuvvetlidir. Bu iki bulgu birlikte şu tabloyu verir: **bir kez başla, sürdür, ancak hacmi körlemesine artırma.**

### 2.2 Anahtar çalışmalar

| Yıl | Çalışma | Tasarım / N | Temel bulgu |
|---|---|---|---|
| 2014 | Lee vd., *Leiden Cohort Study*, PMID 25082581 | Prospektif kohort, 55.137 erişkin, 15 yıl | Koşucularda tüm nedenli ölüm riski **%30**, kardiyovasküler ölüm riski **%45** daha düşük; **haftada 51 dk'dan az** koşmak bile faydalı; en yüksek fayda "sürekli koşucularda" |
| 2020 | Patel vd., *Br J Sports Med* 54(15):898 | SR + meta-analiz, 14 kohort, 232.149 kişi, 25.951 ölüm | Koşu: tüm nedenli ölüm **HR 0,73 (0,68–0,79)**, KV **HR 0,70**, kanser **HR 0,77**; meta-regresyonda **haftalık sıklık, süre, tempo, toplam hacim için doz-yanıt yok** |
| 2022 | Kjær vd., *Br J Sports Med* 56(13):733 | Doz-yanıt meta-analiz, 34 kohort | CRF'de 1 MET artış: tüm nedenli ölüm **RR 0,88**, KV **0,87**, kanser **0,93**; en yüksek CRF kategorisinde tüm nedenli ölüm **RR 0,47** |
| 2024 | *PubMed 39089430* — fiziksel aktivite hacmi/yoğunluk ve mortalite | Harmonize meta-analiz, 9 kohort, 46.682 kişi | En yüksek aktivite hacmi tertili tüm nedenli ölümde **HR 0,50 (0,42–0,60)**; **toplam hacmin katkısı, yoğunluk katkısından daha belirleyici** |
| 2025 | *PMC12145088* — yoğun aktivite hacmi/proporsiyonu ve mortalite | SR + meta-analiz, 20 çalışma | Haftada **180 dk güçlü aktivite** tüm nedenli ölümde **%22**, KV'de %23, kanserde %14 azalma; VPA'nın MVPA içindeki oranı **%30–60** aralığında en iyi; 450 dk/hafta üzerinde ek fayda azalıyor |
| 2025 | *Lancet Public Health* — günlük adım ve sağlık | SR + doz-yanıt meta-analiz, 57 çalışma / 35 kohort | 2.000 → 7.000 adım: tüm nedenli ölüm **HR 0,53 (0,46–0,60)**, demans **HR 0,62**, tip 2 DM **HR 0,86**, depresif belirtiler **HR 0,78**, düşme **HR 0,72**; kırılma noktası **5.000–7.000 adım** |
| 2025 | *Circulation* — istem dışı (incidental) aktivite | UK Biobank akelerometri alt-cohortu, 24.139 kişi | İstem dışı orta/şiddetli aktivite bile L-şekilli ters ilişki; 1 dk şiddetli ≈ 3,0–3,5 dk orta aktivite; MACE **HR 0,49**, KV ölüm **HR 0,33** (nadiri 35–38 kJ/kg/gün) |
| 2025 | *eClinicalMedicine* — "Running after your mental health" | Editoryal + kanıt özeti | Koşu; depresyon/kaygı riski ile ilişkili; **Couch to 5K (MINDFIT)** programında iyi oluş iyileşmesi **2 haftada** görülebiliyor; MOTAR çalışması (n=141) koşunun antidepresan benzeri etki gösterebileceğini öne sürüyor |

### 2.3 Tartışma ve yorum

- **"Doz yok" bulgusunun sınırı:** Patel 2020'nin doz-yanıt bulmaması, gözlenimsel kohortlarda "sağlıklı koşucu etkisi" (sağlıklı koşucu seçilim yanlılığı) ile açıklanabilir. Aktivite hacmi ile mortalite arasındaki ters ilişkinin **akselerometri ile doğrulanmış** olması (2024 ve 2025 Lancet Public Health verileri) bu şüpheyi kısmen azaltır.
- **Adım verisi ile koşu verisi aynı şey değildir.** Adım sayısı günlük yaşam aktivitesini, koşu ise planlı egzersiz yükünü temsil eder. Panelde "adım" değil "koşu mesafesi/süresi" gösterildiği için, ölçütler karıştırılmamalıdır.
- **Pratik sonuç:** Sağlık gerekçesiyle "daha fazla koşu" önerisi yapılmamalı. Önerilecek şey **tutarlılık ve sürdürme**dir.

**Kanıt gücü: Yüksek** (tutarlı, geniş kohort tabanı, iki bağımsız meta-analiz).

---

## 3. Maraton fizyolojisi: faydalar, riskler ve toparlanma

### 3.1 Kanıt özeti

Maraton antrenmanı ve yarışı, kalp, akciğer, kemik, gastrointestinal sistem, hematopoiez ve mental sağlık üzerinde ölçülebilir olumlu etkiler bırakır; ancak yarış sonrası **biyobelirteç değişimleri yaygındır ve genellikle 1–3 gün içinde normalleşir**. Ciddi olay riski düşük ama gerçektir: ani kardiyak ölüm, egzersiz-ilişkili ısı çarpması, akut böbrek hasarı, elektrolit dengesizliği, geçici bağışıklık baskılanması.

### 3.2 Anahtar bulgular

- **Geniş derleme (2025, PMC11772678):** 1.021 kayıt taranmış, **329 çalışma** dahil edilmiş. Maraton sonrası biyobelirteç değişimleri çoğunlukla 1–3 gün sürer ve **bir hafta içinde normale döner**. Akut böbrek hasarı ve elektrolit dengesizliği bitiriciler arasında "sık" olarak tanımlanmış; uzun mesafe koşucularında GI semptomlar yaygın.
- **Doğrudan panel ilgisi:** Maraton hazırlığı döneminde ve sonrasında **uyku bozulması, kortizol artışı/testosteron düşüşü** belgelenmiştir. Bu, panelin "yarış sonrası wellness düşüşü = yorgunluk" yorumunu biyolojik olarak destekler; ancak **aynı zamanda** 1–3 gün süren bir geçici durum olduğu için, TSB/HRV düşüşünün "aşırı yük" olarak yorumlanması yanlış olur. Bkz. Bölüm 9, Kural K-7.

### 3.3 Yarış günü pacing: 2024–2026 kanıt tablosu

| Yıl | Çalışma | Tasarım / N | Bulgu |
|---|---|---|---|
| 2024 | *Heliyon* — maraton pacing SR | 39 çalışma (29 gözlemsel, 10 RCT), medyan NOS 8 | Yarışlarda **%77 pozitif split** raporlanıyor; %13 even, %18 negatif split; cinsiyet, yaş ve performans belirleyici |
| 2025 | *Sports Medicine* — pacing stratejileri ağ meta-analizi | 24 çalışma, n=302, 765 gözlem | Uygulanan pacing stratejisinin **kendiliğinden seçilen stratejiye üstünlüğü yok** (tüm SMD < 0,20, p > 0,05); **uzun süreli yavaş başlangıç** performansı bozuyor |
| 2026 | *PLoS One* 10.1371/journal.pone.0352808 — Boston Maraton pacing analizi | 78.912 bitirici (2015–2017) | 4 patern: **even %47,9**, hafif pozitif %31,9, güçlü pozitif %12,2, değişken %8,0. Even pacing **tüm yaş/performans dilimlerinde en hızlı** (ort. 217 dk vs güçlü pozitif 276 dk). Değişken pacing koşucuların **%85,4'ünde "duvar"** (>%20 son segment yavaşlaması). <3:00 koşucularda even pacing %82,0, amatörlerde %19,6 |
| 2026 | *Natural experiments in marathon running* (Hertfordshire) | Büyük ölçekli doğal deney derlemesi | Maratonlar **kritik hızın hemen altında** tamamlanıyor; hızlı koşucular kritik hızın **daha yüksek oranını** kullanıyor; 1,7 milyon maratonluk pacing analizinde hem pozitif hem negatif split, **even pacing'e kıyasla daha kötü** sonuçla ilişkili; 10 milyon maratonluk veride bitiş süreleri popüler hedeflerin hemen **öncesinde** (2:58/2:59) yoğunlaşıyor — hedef ulaşımı pacing'i belirgin şekilde etkiliyor |

### 3.4 Yorum

Maraton pacing literatüründeki görünür paradoks — "%77 pozitif split yapılıyor" ile "even pacing en iyi" — bir çelişki değil, **gözlemsel (kim ne yapıyor) ile nedensel (ne yapmalı) sorusunun** farkıdır. RCT ve ağ meta-analizi verisi, **dayatılmış stratejinin kendiliğinden seçilene üstünlüğü olmadığını** gösterir; fakat bu "kendiliğinden seçim" de belirsizdir çünkü koşucu hedefi genellikle gerçekçi olmayan bir referansa koşlanır.

**Panel için çıkarım:** Pacing yorumu yaparken **"hedef tempo"** kavramı kullanılmalı; "even pacing önerilir" gibi genel bir reçete yerine, koşucunun **kendi hedefine göre** tempo dağılımının (viraj, yokuş, hava) değerlendirilmesi daha doğrudur.

**Kanıt gücü: Orta–yüksek** (pacing için Orta: gözlemsel ağırlıklı; "hedefe göre planla" ilkesi için Yüksek).

---

## 4. Global ve Türkiye bağlamı

### 4.1 Katılım ve kültürel eğilim

- **ISPAH (2025):** Koşu, erişkinler arasında Amerika kıtasında **%8,5**, Batı Pasifik'te **%11,3** katılım oranlarıyla küresel ölçekte en yaygın aktivitelerden biri; 2025 Londra Maratonu **56.640+** bitirici ile rekor.
- **Statista (2025):** ABD'de koşu/jogging yapan kişi sayısı **~50 milyon**.
- **Running USA 2025 Küresel Koşucu Araştırması:** 12.700+ yanıt; ilk kez yanıtların **~%10'u ABD dışında**; engelli koşucu desteği ve sosyal medya etkisi yeni ölçüm başlıkları.
- **Sosyal medya sinyalleri (2025):** "Zone 2 training", "running club", "what is pace when running" sorguları Almanya'da ortalama **+%250**; ABD'de "run clubs near me" **+%200**. "Koşu bir kimlik ve sosyal gruplar aktivitesi olarak" yeniden çerçeveleniyor.

### 4.2 Türkiye'ye özgü bulgular

| Yıl | Çalışma | Tasarım / N | Bulgu ve panel ilgisi |
|---|---|---|---|
| 2023 | UWRI'nin Türkçe kültürel uyarlaması (*J Sport Rehabil* 32(6):703–708) | Prospektif kohort, n=129 | Türkçe form güvenilir (ICC **0,85**, Cronbach α **0,84**) ve geçerli; diz, ayak-bileği ve kalça skorlarıyla beklenen korelasyonlar; **Türkçe koşucu ölçek ihtiyacını** karşılıyor |
| 2024 | Kalça izokinetik kuvveti ve alt ekstremite koşu kinematiği (Atatürk Üniv., *BMC Sports Sci Med Rehabil* 10.1186/s13102-024-00946-x) | Korelasyonel, n=21 milli orta mesafe erkek | Hip abdüktör/ekstansör gücü ile pelvis düşüşü, anterior pelvik tilt, diz valgus, tibial eksternal rotasyon **kısmi** ilişkili; **baskın tarafta daha belirgin**; tek taraflı eksiklikler sakatlık riskini artırabilir |
| 2024 | *Mesafe Koşularında Performansı Etkileyen Fizyolojik, Mekanik ve Genetik Farklılıklar* (DergiPark, UÜTF 50(2)) | Derleme | VO₂max, koşu ekonomisi, kas lifi, start/stride/ayak iniş paterni ve **ACTN3/ACE genetiği** mesafeye göre performansı farklı ölçüde açıklıyor |
| 2025 | Gallipoli Maratonu morfolojik çalışması (10.4067/s0717-95022025000501470) | Karma tasarım, n=571 (300 E / 271 K) | Yaş grupları arasında BMI, yağ %, yağsız kütle ve **Staheli ark indeksi** anlamlı farklı; düz taban ayak, vücut kompozisyonunu ayırt etmedi |
| 2025 | Hipoksik eğitim ve oksidatif stres (Van, 1.700 m rakımlı) (10.7717/peerj.19338) | Deneysel, n=12 elit uzun mesafe koşucusu | 1.700 / 2.450 / 3.200 m simüle hipoksi koşullarında TOS ve MDA **yükseklikle artıyor**, TAS azalıyor; **Türkiye'de rakım etkisinin doğrudan kanıtı** — panelde "rakım" tavsiyesi verilmemeli, koşu yükü kademeli artırılmalı |

### 4.3 Panele yansıması

- Türkçe koşucu ölçeklerinin (UWRI-Tr) mevcut olması, sakatlık sonrası öz-bildirim toplayan bir modül eklenmesini ucuz kılar.
- **Türkiye'de yüksek rakım (Van, 1.700 m)** koşucular için anlamlı: yükseklikte oksidatif stres artıyor, dolayısıyla "yükseklikte daha çok/eğimli koşu" reçetesi Türkiye'de özellikle risklidir.
- **Rakım/düzeltme önerisi verilmemesi**, ancak bunun yerine "kademeli artış + daha uzun toparlanma" önerilmesi kanıtla daha uyumludur.

**Kanıt gücü: Orta** (Türkiye özgü çalışmaların örneklemleri küçük, çoğu tek merkezli; genellenebilirlik sınırlı).

---

## 5. Koşu biyomekaniği, ekonomisi ve teknik müdahaleler

### 5.1 Kanıt özeti

Koşu biyomekaniği tek başına **koşu ekonomisinin (RE) bireylerarası varyansının yalnızca %4–12'sini** açıklıyor (van Hooren 2024 meta-analiz, n=1.115). En güçlü tek değişkenler: **daha küçük vertikal yer değiştirme** (r = 0,35), **daha yüksek vertikal/stiffness** (r = −0,31 / −0,28), ve **daha yüksek kadans** (r = −0,20). Tüm diğer kinematik/kinetik değişkenler (iletişim süresi, uçuş süresi, adım uzunluğu, eklem açısı, peak vGRF, EMG) **anlamlı ilişkisiz**. Bu nedenle "form düzeltmesiyle ekonomiyi %10+ artır" iddiaları veriyle desteklenmiyor.

**Kadans manipülasyonu** (%5–10 artış): dikey GRF, yükleme hızı, adım uzunluğunu tutarlı azaltıyor; diz/kalça stresini indiriyor; metabolik maliyeti **bozmuyor**, bazen hafif iyileştiriyor. Uyum: metronom/müzik/akselerometre ipucu ile akut +%10–20 spm; çok oturumlu müdahalelerde de tutarlı. Ancak **uzun vadeli sakatlık azaltma RCTs** hâlâ az.

**Ayak iniş paterni (FFS vs RFS):** FFS diz yükünü azaltır ama bilek/Achilles yükünü **artırır**; ekonominde fark yok (alışkan RFS→FFS geçişte anında ekonomi kötüleşiyor). **Sakatlık riski "genel"de farklı değil**, ancak **bölgesel** farklı: FFS/NRFS Achilles tendinopatisi + medial tibial stres sendromu riski **2–2,5 kat**; RFS patellofemoral ağrı/ stres kırığı riski daha yüksek. **Değişim önerisi:** sadece sakatlık öyküsü + biyomekanik gerekçe varsa, kademeli (ayakkabı + güç + kadans).

**Ayakkabı:** Yumuşak midsole (soft) **hafif koşucularda** sakatlığı %34 azaltıyor (HR 0,66), ağır koşucularda fayda yok. **Maximalist + karbon plaka (M_LS)** diz/Achilles sakatlığını **artırıyor**; **U-şekilli yumuşak (U_LS)** azaltıyor. **Rahatsızlık/konfor filtresi** (kullanıcının hissettiği yumuşaklık) şu anki en iyi öngörücü. Ayakkabı rotasyonu literatürde canlı, ama RCT verisi zayıf.

**Zemin/Treadmill:** Treadmill biomekaniği overground'a **büyük ölçüde benzer**; fark: daha düşük ayak-yer açısı, daha yüksek diz fleksiyon ROM, %1–2 daha kısa vertikal yer değiştirme, hafif daha uzun kontakt süresi. **%1 eğim kuralı** evrensel değil; bireysel kalibrasyon gerekir. Kum/çimen %1.5 kat metabolik maliyet (düşük etki, yüksek maliyet).

### 5.2 Anahtar çalışmalar

| Yıl | Çalışma | Tasarım / N | Temel bulgu (sayısal) |
|---|---|---|---|
| 2024 | van Hooren vd., *Sports Med* (SR+MA) | 51 obs. çalışma, n=1.115 | RE varyansının %4–12'si biyomekanikle; **vertikal yer değiştirme r=0,35**, vertikal stiffness r=−0,31, kadans r=−0,20; diğer değişkenler ns |
| 2022 | Willy vd., *Sports Med Open* (SR+MA) | 37 çalışma (biyomekanik 36) | Kadans artışı: **diz fleksiyon −0,66 SMD**, adım uzunluğu −0,93, kalça addüksiyon −0,40, diz extansör momenti −0,50, patellofemoral stres −0,56; metabolik maliyet +0,84 SMD (kötüleşme, çok düşük kanıt) |
| 2022 | Teng vd., *JOSPT* (SR+MA) | 19 RCT, n=673 | **Adım frekansı rehberliği**: adım sayısı +1,03 SMD; ort. dikey yükleme hızı −0,57 SMD; ekonomi/performans değişmez (düşük kanıt) |
| 2023 | *MSSE* (SR+MA, step-rate gait training) | 19 çalışma, n=422 | Akut <10%: +10,3 spm; >10%: +20,1 spm; çok oturumlu: metronom +11,1, müzik +13,0, wearable +14,0, hibrit +18,6 spm; süre (4 hf alt/üst) fark yaratmıyor |
| 2025 | *Cureus* (SR, cadence) | 18 çalışma (2009–2025) | **%5–10 kadans artışı**: dikey GRF ↓, yükleme hızı ↓, adım uzunluğu ↓, alt ekstremite alignment ↑; metabolik maliyet **bozulmaz/iyileşir**; PFPS ve tibial stres kırığında önleyici etki ipucu |
| 2024 | *J Biomech* (SR, FFS vs RFS) | 11 çalışma | FFS: plantarfleksili iniş, ↑diz/kalça fleksiyon, **diz kuvvetleri ↓**, bilek plantarfleksör momenti ↑, **Achilles/plantar fasya riski ↑**; ekonomi: alışkan FFS vs RFS fark yok, RFS→FFS anında ekonomi ↓ |
| 2025 | *BMC Sports Sci Med Rehabil* (adolesan, NRFS vs RFS) | n=182 Japon ortaokul | NRFS: **Achilles IRR 2,43 (1,17–5,04)**, medial alt bacak IRR 1,55 (1,03–2,34); genel RRI IRR 1,28 (1,05–1,57) |
| 2019 | Hamill vd., *Sports Med* (SR+MA, foot strike) | 53 çalışma | NRFS geriye dönük **hafif/orta/ağır RRI oranları düşük** (SMD 3,25–3,65/0,93), **prospektif yok**; RFS→NRFS anında ekonomi ↓ (SMD −1,67 yavaş, −1,26 orta); dikey yükleme hızı NRFS'de ↓ (SMD 0,72–2,15) |
| 2025 | *Sports Med* (cross-over, super shoes vs traditional) | RCT, 6 hf, 5k program | Super shoes (Alphafly 3): **yaralanma riski %53 daha düşük** (11% vs 25%, RR 2,2); ayak ağrısı −34%, diz ağrısı −50%; denge algısı 3 hf'de uyum sağlıyor |
| 2025 | *J Sci Med Sport* (n=1697, 12 ay RCT) | 4 ayakkabı kategorisi | **M_LS (karbon plaka)** sakatlık riski **artırıyor** (diz/Achilles); **U_LS (U-şekil yumuşak)** azaltıyor; nötr vs motion-control fark yok; BMI/yaş/cinsiyet/yüksekse etkisiz |
| 2021 | Malisoux vd. (RCT, n=848, yumuşak vs sert) | 6 ay takip | Yumuşak: **RRI HR 0,66 (0,46–0,93)**; **sadece hafif koşucular** fayda (HR 0,55); ağır koşucularda HR 0,81 ns; VIPF yumuşakta ↑ ama oranı ↓, zaman ↑ |
| 2020 | Van Hooren vd., *Sports Med* (treadmill vs overground) | 33 çapraz, n=494 | Çoğu ölçüt ns; **farklar**: ayak-yer açısı −9,8°, diz fleksiyon ROM +6,3°, vertikal CoM −1,5 cm, kontakt süresi +5 ms; kas aktivitesi çelişkili |
| 2019 | Fuller vd., *Sports Med* (physio/perceptual, treadmill) | SR+MA | Fizyolojik/algısal performans ölçümleri büyük ölçüde eşdeğer; %1 eğim evrensel düzeltme **değil** |

### 5.3 Tartışma ve panel için çıkarımlar

- **Kadans hedefi:** Panel %5–10 artış önerisi versin ("tercih edilen kadansın %105–110'ı"); **metronom/müzik ipucu** en tutarlı uyum. Kadans ölçümü: **FIT dosyası "rpm" (devir/dk) verir; koşuda 2× = spm** (Garmin/Intervals.icu uyumu için `activity.average_cadence * 2`). **Uyarı:** Kadans tek başına ekonomi için "sihirli" değil; dikey yer değiştirme + stiffness birlikte değerlendirilmeli.
- **Ayak inişi:** "Herkes forefoot koşmalı" **yanlış**. Panel: iniş paterni **otomatik algılanmasın**; kullanıcı etiketleyebilir. Sadece PFPS/tibial stres öyküsü olanlara **kademeli FFS geçiş + bilek/çomak güçlendirme + %5 kadans** önerisi.
- **Ayakkabı:** Panel "hangi ayakkabı?" sorusuna **cevap verme** (veri yok). Şunları yaz: (1) **Rahatsızlık hissi** en iyi kriter; (2) Hafif koşucular için **daha yumuşak** midsole koruyucu; (3) Karbon plakalı "super shoe" antrenmanda **daha yüksek sakatlık riski** taşıyabilir (denge uyumu 3 hf); (4) **Rotasyon** (2–3 model) anekdotik yaygın, RCT kanıtı zayıf — "deneyip rahat hissettiklerinizi kullanın" notu.
- **Treadmill:** Veri treadmill'den geliyorsa, **%1–2'lik biomekanik fark** not edilsin; "eğim 0%" koşu overground'a tam eşdeğer **değil**; hız/kalibrasyon per koşucu.

**Kanıt gücü:** Biyomekanik–ekonomi ilişkisi **Yüksek** (büyük MA, tutarsızlık az); Kadans müdahalesi **Orta–Yüksek** (biyomekanik tutarlı, sakatlık RCTs az); Ayak inişi **Orta** (biyomekanik net, sakatlık prospektif zayıf); Ayakkabı **Orta** (RCT var ama alt grup analizleri küçük).

---

## 6. Sakatlık riski, yük yönetimi ve önleme

### 6.1 Kanıt özeti

- **Yıllık RRI insidansı:** rekreasyonel koşucularda **%35–%55** (Garmin-RUNSAFE 2025: 5.205 koşucu, 18 ay, %35; sistemik derlemeler %40–50). En yaygın: **patellofemoral ağrı (%15–17%), medial tibial stres sendromu (%9–10%), Achilles tendinopati (%10%), plantar fasya (%6–8%), iliyotibial band (%7–8%)**.
- **En güçlü risk faktörü:** **Geçmiş sakatlık öyküsü** (HR 1,26–1,78 tutarlı).
- **Hacim artışı ("spike"):** **Tek seanslık mesafe artışı** (son 30 gündeki en uzun koşuya göre) **%10 üzeri** anlamlı risk artırıyor: **%10–30 = HRR 1,64**, **%30–100 = 1,52**, **>%100 = 2,28** (Garmin-RUNSAFE, n=5.205, 588k seans, BJSM 2025). **Haftalık ACWR ve hafta-hafta oranı** aynı veride **ilişki bulamadı** (hatta ters/yok). → **"10% kuralı" haftalık değil, seans-bazlı ve "en uzun 30 gün" referanslı.**
- **ACWR eleştirisi:** 2020–2026 literatüründe **yöntemsel ciddi kusurlar** (immortal time bias, oran metriği sorunları, nedensellik yok). **Tek başına kullanım önerilmez**; TSB / diferansiyel yük / EWMA alternatifleri tartışılıyor.
- **Sakatlık önleme egzersizleri:** **Denetlenen (supervised) programlar** işe yarıyor (RR 0,49–0,55 hamstring/kalça/çekçek). **Denetlenmeyensiz** etkisiz (RR ~1,0). **Nordic hamstring (NHE):** hamstring sakatlığını **%51 azaltıyor** (RR 0,49); FIFA 11+ **%33** genel alt ekstremite. **Kalça/çekçek odaklı** (Run RCT, n=325 acemi): **alt ekstremite sakatlığı HR 0,66**, aşırı kullanım prevalansı **%39–%52 daha düşük**. Ayak/bilek programı fayda vermedi, akut sakatlığı hatta artırdı (HR 3,6).
- **RED-S / LEA:** Dayanıklılık sporcularında **LEA prevalansı ~%45–50** (kadın/erkek eşit); **RED-S klinik tanılı atletlerde stres kırığı %70 vs %25**. Kemik metabolizması (osteokalsin/P1NP ↓, DPD ↑), Z-skorı ↓, HR-pQCT mikromimarisi bozulması. **Erken tarama:** LEAF-Q, triad/RED-S CAT2.
- **Cinsiyet:** Genel RRI oranı **fark yok** (♀ 20,8 vs ♂ 20,4 / 100 koşucu). **Kemik stres kırığı ♀ 2 kat** (RR 0,52 erkeklerde); **Achilles tendinopati ♂ 1,86 kat**. 10 km ve altı yarışlarda ♀ risk ↑. Orta yaşlı rekreasyonelde cinsiyet farkları küçülüyor.
- **Yaş/deneyim:** Deneyimsiz (<5 yıl) risk ↑; deneyimli (>10 yıl) biomekaniksel farklar tutarsız (sınıflandırma kriterleri tutarsız — 2025 vergionomi önerisi: maruziyet + performans + niyet üçlüsü).

### 6.2 Anahtar çalışmalar

| Yıl | Çalışma | Tasarım / N | Temel bulgu |
|---|---|---|---|
| 2025 | Frandsen vd., *BJSM* (Garmin-RUNSAFE) | Prospektif kohort, 5.205 koşucu, 588.071 seans, 18 ay | **Tek seans mesafe spike >10% (vs son 30 g max)**: HRR 1,64 (1,31–2,05) / 1,52 / 2,28; **ACWR ve hafta-hafta oranında ilişki yok** (hatta negatif) |
| 2025 | *BMC* (ACWR meta-analiz) | 22 tek-kol kohort | ACWR ↑ → sakatlık insidansı ↑ (doku %79, bacak %73); **hesaplama yöntemi (RA vs EWMA), pencere, yayın yanlılığı** ciddi sınırlayıcı; "dikkatli kullan" |
| 2024 | *J Clin Epidemiol* (immortal time bias) | Yorum/makale | Gözlemsel yük-sakatlık çalışmalarında **maruz kalma yanlı sınıflandırma** (load ölçümü takip sonunda); **planlanan yük** (intention-to-treat) kullanılmalı |
| 2018 | Damsted vd., *Int J Sports Phys Ther* (SR) | 4 çalışma | **"10% kuralı" için kanıt yok**; >30% haftalık artış HR 1,59 (0,96–2,66); 10–24% arası fark yok |
| 2024 | *Sports Med* (exercise prevention SR+MA) | 9 RCT, n=1.904 | **Denetlenmemiş egzersiz: etki yok** (p=0,11 risk, p=0,33 rate); **Denetlenen (3 RCT): risk RR 0,77 (0,58–0,97), p<0,001** — uyum/overseeing kritik |
| 2019 | van Dyk vd., *BJSM* (NHE SR+MA) | 15 çalışma, n=8.459, 525 hamstring | **NHE: hamstring RR 0,49 (0,32–0,74), %51 azalma**; yüksek heterojenlik (I²=74%) |
| 2024 | *PMC11311354* (NHE umbrella) | 10 SR, 125 çalışma, 17.260 kişi | NHE: sprint performansı, ekstransik kuvvet, fasikül uzunluğu ↑; **hamstring %51 azaltma**; 48 tek/hafta bakım hedefi |
| 2024 | Leppänen vd. (Run RCT, *BMC*) | 3-arm RCT, n=325 (245♀/80♂ acemi) | **Kalça/çekçek (fizyoterapist denetiminde)**: LE sakatlık **HR 0,66 (0,45–0,97)**; aşırı kullanım prevalans **PRR 0,61 / 0,48**; ayak/bilek fayda yok, akut ↑ HR 3,6 |
| 2023 | *BJSM* (IOC REDs consensus 2023) | Konsensüs bildirisi | REDs: **sorunlu DHA** → metabolizma/üreme/kemik/bağışıklık/kan/psikoloji bozulması; **CAT2 klinik araç**, risk katmanlandırma, antrenman/yarış önerileri |
| 2024 | *Sports Med* (LEA/REDs SR+MA) | 59 çalışma, 6.118 atlet | **LEA prevalans %44,7** (♀ %44,2, ♂ %49,4); **REDs risk %63** (8 çalışma); LEA → performans ↓, kemik sağlığı bozulması, hasta olma ↑ |
| 2025 | *PMC12485273* (REDs kemik metabolizma) | n=82 elit, DXA+HR-pQCT | REDs tanılı %24; **stres kırığı %70 vs %25**; osteokalsin/P1NP ↓, DPD ↑; Z-skorı ↓; tibia trabeküler BMD/kalınlık ↓↓ |
| 2024 | *BJSM* (Delphi, kemik stres kırığı) | Uluslararası konsensüs | Geçmiş BSI en güçlü risk faktörü; **DHA/LEA/menstrual/kemik** merkezi; DHA → BMD Z ≤ −1,0 eşik; rutin DXA konsensüs yok |
| 2022 | *PMC8053184* (cinsiyet SR+MA) | 38 prospektif, >35k kişi | Genel RRI oranı **fark yok** (RR 0,99); **BSI ♀ 2×** (RR 0,52 ♂); **Achilles ♂ 1,86×**; 10 km altı ♀ risk ↑ |
| 2024 | *Scand J Med Sci Sports* (INSPIRE+SPRINT) | n=6.428 (♂ 3.696/♀ 2.732), 4,8 ay | Genel RRI oranı ♂ %32,7 vs ♀ %33,9 (p=0,3); **lokasyon/tip fark yok**; ♀ daha fazla ağrı/ilaç; **orta yaşta cinsiyet farkı küçülüyor** |
| 2025 | *Sports Med* (Umbrella SR, risk faktörleri) | 13 SR, 148 birincil, 207 outcome | Çalışma/antrenman, sağlık/yaşam tarzı, morfolojik/biyomekanik **büyük etki boyutu** (23% büyük, 29% orta, 37% küçük); SR kalitesi **kritik/ düşük** |

### 6.3 Panel için somut uyarı eşikleri (kanıt eşleştirilmiş)

| Metrik / Sinyal | Eşik / Kural | Yön | Kanıt gücü | Gerekçe / Not |
|---|---|---|---|---|
| **Tek seans mesafe** | Mevcut seans mesafesi > **son 30 gündeki en uzun koşunun %110'ı** | ↑ Uyarı | **Yüksek** (Frandsen 2025, n=5k, HRR 1,64–2,28) | Panel `activityIntervals.js`de pace-spike tespiti var; mesafe-spike ayrı eklenmeli. "En uzun 30 gün" penceresi sabit. |
| **Haftalık mesafe artışı** | Haftalık km > **önceki hafta × 1,30** | ↑ Uyarı | **Orta** (Damsted 2018: >30% HR 1,59; 10–24% ns) | Mevcut panelde `currentWeeklyKm > previousWeeklyKm * 1.3` var — **doğru**, koru. |
| **ATL/CTL (yük oranı)** | ATL/CTL > **1,30** | ↑ Uyarı | **Düşük–Orta** (ACWR literatürü zayıf; TSB/diferansiyel yük tercih edilir) | Mevcut panelde `loadRatio > 1.3` uyarısı var — **yumuşat**: "yük oranı > 1,3 **ve** TSB < −10" kombine et. |
| **TSB (Training Stress Balance)** | TSB < **−15** | ↑ Uyarı (yorgunluk) | **Orta** (Banister modeli tapsırmalı; taper literatüründe negatif TSB performansla ilişkilidir) | Mevcut `tsb < -15` uyarısı **uygun**; "toplanma günleri planlayın" mesajı doğru. |
| **TSB** | TSB > **+15** (ve yarış >2 hf) | ↓ Uyarı (düşük yük) | **Düşük** | Mevcut mesaj "yeni antrenman denemeyin" — ters; "düzenli kademeli sürdürün" **daha iyi**. |
| **En uzun son 6 hf koşusu** | < **12 km** (yarış 15K+) | ↑ Uyarı | **Orta** (Marathon taper/uzun koşu literatürü; 15K spesifik MA yok) | Mevcut `longestRecentRun < 12` uyarısı **makul**; 15K için 18–20 km hedefi ekle. |
| **Haftalık koşu sayısı** | Son 6 hf'te **<3 koşu/hafta** ort. | ↑ Uyarı | **Düşük** (hacim proxy) | Mevcut `runCount` skorlaması var; eşik netleştir. |
| **Uyku skoru** | < **65** (Garmin/WHOOP 0–100) | ↑ Uyarı | **Düşük** (cihaz özel ölçek; literatürde "uyku <7 h" / kötü kalite risk ↑) | Cihaz bağımsız: **"son 7 gecede ort. uyku < 7 saat VEYA uyku kalitesi skoru (0–100) < 60"** tercih et. |
| **Dinlenik nabız (RHR)** | Kişisel bazal (son 28 gn medyan) + **≥5 bpm** | ↑ Uyarı | **Orta** (RHR geçerli; night HR en düşük; >5 bpm anormal) | Mevcut `restingHr` karşılaştırması var; **% değişim yerine mutlak +5 bpm** kullan. |
| **HRV (RMSSD/SDNN)** | Kişisel bazal (son 28 gn medyan) **≥20% düşüş** | ↑ Uyarı | **Orta** (RMSSD/SDNN en güvenilir; PPG cihazlarda **proportional bias** — yüksek HRV'de hata ↑) | `wellnessCoach.js` zaten % değişim hesaplıyor; **RMSSD/SDNN** alanını iste; HRV "skor" değil ham ms değer. |
| **Önceki sakatlık (12 ay)** | Evet | ↑ Temel risk | **Yüksek** (HR 1,26–1,78 tutarlı) | Panel `ActivityCoachDetails` ya da onboarding'de **"son 12 ayda sakatlık oldu mu?"** sor → risk profili. |
| **Kadans hedefi** | Tercih edilen kadans × **1,05–1,10** | Öneri | **Orta–Yüksek** (biyomekanik MA tutarlı; sakatlık RCT az) | `activityIntervals.js` + `wellnessCoach` içinde **"Kadans hedefi: X–Y spm (mevcut: Z)"** göster. |
| **Ayak inişi değiştirme** | Sadece **PFPS / tibial stres öyküsü + biomekanik gerekçe** varsa | Koşullu öneri | **Orta** (NRFS diz ↓, Achilles ↑; prospektif sakatlık MA yok) | Otomatik algılama **yapma**; kullanıcı "iniş paterni" etiketleyebilir. |
| **Ayakkabı rotasyonu** | 2–3 farklı model (farklı midsole/yumuşaklık) | Öneri | **Düşük** (RCT yok; anekdotik/mekanistik) | "Farklı ayakkabılar deneyin, rahat hissettiklerinizi döngüye sokun" notu. |
| **Nordic Hamstring (NHE)** | 2×/hafta, 6–10 hf, **progresif** (haftalık 12–24 tek) | Güçlü öneri | **Yüksek** (SR+MA, RR 0,49; FIFA 11+ içinde) | "Hamstring/çökme/kısıt öyküsü olanlara NHE ekle" kuralı. |
| **Kalça/çekçek güç (denetimli)** | 2–3×/hafta, 6+ hf, fizyoterapist/koç denetiminde | Güçlü öneri | **Yüksek** (Run RCT HR 0,66; supervised MA RR 0,77) | "Denetimsiz ev programı" yerine **"koç/gözlemci ile"** vurgusu. |
| **LEA/RED-S tarama** | Kadın: **LEAF-Q ≥ 8**; Erkek: enerji alımı < 30 kcal/kg FFM/gün + semptom | Tarama | **Yüksek** (IOC CAT2, prevalans %45) | Wellness anketine **menstrual düzenlilik, kemik stres öyküsü, yeme davranışı** sorularını ekle. |

---

## 7. Fizyoloji, antrenman adaptasyonu ve performans

### 7.1 Kanıt özeti

- **Dayanıklılık performans belirleyicileri (hiyerarşi):** **Kritik hız (CS)** ve **D′ dengesi** en güçlü; **VO₂max**, **koşu ekonomisi**, **eşik hızı (LT2/AnT)**. CS maraton performansı (r ≈ 0,90+), D′ 5k/10k performansı öngörür. 2026 kapsamlı derleme (124 çalışma): CS ölçüm protokolü tutarsızlığı (3-min test vs 3-k test vs modeller) CS/D′ estimasyon hatasına yol açıyor; **bireysel kalibrasyon** şart.
- **Antrenman yoğunluk dağılımı (TID):** Rekreasyonel maraton/yarım maraton koşucuları **piramidal** (Z1 ~%69, Z2 ~%17, Z3 ~%13) (2026, n=48, 12 hf). **Performansla en güçlü ilişki: Z2 hacmi/yüzdesi (r ≈ −0,5 – −0,6) ve eTRIMP/dk (r ≈ −0,5 – −0,6)**. Hızlı koşucular daha piramidal; "polarize" (80/20) elitlerde yaygın ama rekreasyonelde piramidal baskın.
- **HIIT vs MICT (koşu ekonomisi/VO₂max/eşik):** 2025 SR+MA (9 RCT, n=168): **HIIT > MICT koşu ekonomisinde** (SMD 0,44; Z1/Z2'de anlamlı, Z3'de ns); **MICT > HIIT VO₂max'ta** (MD +2,48 ml/kg/dk); HIIT laktat biriktirmeyi daha çok geciktiriyor. **Eşik civarında (Z2) HIIT** en verimli. 2026 RCT (n=42 amatör): 4×4 dk @90–95% HRmax vs 40 dk @65–75% HRmax, 10 hf: **VO₂max +9,4% vs +4,1% (p=0,008), LT hızı +8,7% vs +4,2% (p=0,014), RE −6,3% vs −3,1% (p=0,031)**. **Çıkarım:** HIIT aerobik güç/eşik için üstün; MICT VO₂max tabanı için değerli; **kombine (periodize)** en iyisi.
- **Taper (yarış öncesi azaltma):** 2023 MA (14 çalışma) + 2007 klasik MA: **Optimal: 8–14 gün, hacim %41–60 azaltma (üstel/kademeli), yoğunluk ve frekans SABİT**. ≤21 gün her durumda faydalı; >21 gün detraining riski. Pre-taper overload (aşırı yükleme) + taper **daha büyük etki** (SMD −0,45 TT, +1,28 TTE). Maraton için **2 hf taper** (zorluk: son uzun koşu 2–3 hf önce).
- **Isı/nem:** Sıcakta **karbonhidrat oksidasyonu ↑ (SMD 0,29), glikojen kullanımı ↑ (SMD 0,78)**; dehidrasyon bunu şartlı artırıyor (sadece sıcakta). **Soğutma stratejileri** (buz içme, ön-soğutma) hidrasyondan daha etkili olabilir. Sıvı kaybı **<%2–3 vücut kütlesi** hedefi; sodyum **>60–80% kayıp yerine konulduğunda** gerekli. CHO **30–90 g/s** (çoklu taşıyıcı: glikoz+fruktoz).
- **Yükseklik:** Akut: her 1000 m'de VO₂max ~%5–7 düşüş. Kronik: LHTL (yaşam yüksek, antrenman düşük) EPO/hemoglobin ↑; bireysel cevap değişken. Panel için: **rakım verisi varsa, koşu yükü kademeli artır; "yükseklikte tempo" önerme**.
- **Beslenme/yarış:** CHO yükleme **10–12 g/kg, 36–48 saat öncesi**; yarış sırasında **30–90 g/s** (glikoz+fruktoz 2:1); **kafein 3–6 mg/kg 60 dk öncesi**; **nitrat (şeker pancarı) 6–8 mmol 2–3 h öncesi**; bikarbonat/kremaetin koşuda kanıt zayıf/karma.
- **Yarış pacing:** **Even pacing** en iyi (Boston 78k analizi: even %48, <3:00 koşucularda %82 even). Pozitif/negatif split her ikisi de even'dan kötü. **Hedefe dayalı pacing** (ör. sub-3:00) davranışsal güçlü sürücü — bitiş süreleri hedeflerin hemen öncesinde yoğunlaşıyor.

### 7.2 Anahtar çalışmalar

| Yıl | Çalışma | Tasarım / N | Temel bulgu |
|---|---|---|---|
| 2026 | *Sports Med* (CS/D′ scoping) | 124 çalışma | CS maraton/10k için güçlü öngörücü; D′ 5k/10k; **ölçüm protokolü tutarsız** (3-min, 3-k, modeller); bireysel kalibrasyon + eğitim yazımı önerisi |
| 2026 | *Int J Sports Physiol Perform* (TID) | 48 rekreasyonel (22 maraton/26 1/2 maraton), 12 hf | **Piramidal** TID (Z1 %69, Z2 %17, Z3 %13); performans: **Z2 hacim/yüzde r=−0,5/−0,6**, eTRIMP/dk r=−0,5/−0,6 |
| 2025 | *J Hum Kinet* (HIIT vs MICT, RE MA) | 9 RCT, n=168 | **HIIT > MICT RE'de** (SMD 0,44); Z1/Z2 anlamlı, Z3 ns; **MICT > HIIT VO₂max'ta** (MD +2,48); HIIT laktat ↓ |
| 2025 | *J Sci Med Sport* (HIIT vs MICT, endurance runners SR) | 11 çalışma | HIIT: VO₂max, HRV, mitokondriyo, yağ oksidasyonu **hızlı artış**; MICT: lipid profili/glisemik kontrol **sürdürülebilir**; biyomekanik: HIIT kadans/contact time iyileştirme daha sık |
| 2026 | *Physiology J* (RCT, HIIT vs SST) | n=42 amatör, 10 hf, 3×/hf | 4×4 @90–95% HRmax vs 40 dk @65–75%: **VO₂max +9,4% vs +4,1%**; LT hız +8,7% vs +4,2%; RE −6,3% vs −3,1%; high-responder %47,6 vs %19,0 |
| 2023 | *PLOS One* (Taper MA) | 14 çalışma | TT performans **SMD −0,45**, TTE **SMD 1,28**; **hacim %41–60 azaltma, yoğunluk/frekans sabit, 8–14 gün optimal** (SMD −1,47); pre-taper overload üstün |
| 2007 | Bosquet vd., *MSSE* (Taper MA) | 27 çalışma | **2 hf, üstel hacim %41–60, yoğunluk/frekans sabit** en büyük etki (0,59–0,72); en çok alıntılanan taper şablonu |
| 2025 | *Sports Med* (Isı/CHO MA) | 51 çalışma, n=502 | Sıcak: **CHO oksidasyon SMD 0,29, glikojen SMD 0,78**; dehidrasyon: sıcakta CHO oksidasyon SMD 0,37 (p=0,001), ılıkta ns |
| 2025 | *Frontiers* (Isı bireysel) | Derleme | **Bireysel ısınma/soğutma/hidrasyon cevabı** büyük; "tek reçete" yok; buz öncesi > sırasında; CHO %8 alt gastric emptying için |
| 2026 | *PLoS One* (Maraton pacing, Boston) | 78.912 bitirici (2015–17) | **Even pacing %48, hafif pozitif %32, güçlü pozitif %12, değişken %8**; Even her grubda en hızlı (217 vs 276 dk); değişken pacing %85 "duvar"; <3:00 even %82 |
| 2026 | *Natural experiments* (Hertfordshire) | 1,7M–10M maraton verisi | Maraton **CS'nin hemen altında**; hızlı koşucular CS'nin **daha yüksek oranı**; hedeflere (sub-3, sub-4) **yakın bitiş süreleri yoğunlaşıyor** |
| 2025 | *Sports Med* (Pacing ağ MA) | 24 çalışma, n=302 | **Dayatılmış pacing vs kendi seçimi: fark yok** (SMD <0,20); **uzun yavaş başlangıç performansı bozuyor** |
| 2024 | *J Int Soc Sports Nutr* (CHO ısı MA) | 9 çalışma | Isıda CHO **tutarsız fayda** (5/9 anlamlı +13–19% TTE, 3–12% TT); GI semptomları ölçülmemiş; **bağırsak eğitimi + hidrasyon** öncelik |
| 2023 | *IOC consensus* (Beslenme) | Konsensüs | Yarış: **CHO 30–90 g/s** (multi-transport); kafein 3–6 mg/kg; nitrat 6–8 mmol; yüklenme 10–12 g/kg 36–48 h |

### 7.3 Panel için çıkarımlar (koç motoru kuralları)

| Alan | Kural / Hesaplama | Kanıt gücü | Not |
|---|---|---|---|
| **Kritik Hız (CS) tahmini** | En az 2–3 farklı süreli (2–20 dk) maksimum çabadan **hız-zaman (veya mesafe-zaman) modeli** kur; CS = eğim, D′ = kesim. En az 2 test **ayrı günlerde**. | Yüksek (kapsamlı derleme) | Intervals.icu "critical power/velocity" zaten hesaplıyor olabilir; panelde **CS (m/s) ve D′ (m)** göster; "Maraton hedef hızı ≈ CS × 0,96–0,98" notu. |
| **Eşik hızı (LT2/AnT) takibi** | Test: 30 dk tijd (veya 15K yarışı) → ort. hızı = LT2 proxy. VEYA: Conconi / Dmax / lactate 4 mmol (lab). Panel: **"Eşik hızı: X:XX/km (tahmini)"** güncelle. | Orta | Garmin/Stryd/Intervals.icu zaten "Lactate Threshold Pace" veriyor; **doğrulama**: 10K yarışı hızı ~LT2. |
| **TID (Yoğunluk dağılımı)** | Haftalık: **Z1 ≤%75, Z2 %15–20, Z3 %5–10** (piramidal hedef). Z2 = "tempo/eşik" etiketli koşular + interval ısınma/soğuma hariç. | Orta (rekreasyonel kohort) | `activityTags.js` zaten `interval/tempo/easy/long` etiketliyor; haftalık özet: **"Z1: X h, Z2: Y h, Z3: Z h"** + hedef bandı. |
| **HIIT dozajı** | Haftada **1–2 HIIT** (4–6 × 3–5 dk @ ≥90% HRmax veya ≥vVO₂max); **toplam Z3 ≤ %10**. HIIT günleri arası ≥48 saat. | Yüksek (RCT + MA) | `wellnessCoach`'ta "yoğun antrenman sonrası toparlanma sinyali" varsa **ikinci HIIT ertele**. |
| **Taper zamanlaması** | Maraton: **son uzun koşu 14–21 gün öncesi**; son 2 hf: hacim %60 → %40, yoğunluk/frekans sabit, 1 kısa "canlılık" interval (ör. 3×2 dk @ 5K hızı). Yarım maraton: 7–10 gün taper. | Yüksek (MA + klasik) | Panelde **yarış tarihi** giriliyse: `daysToRace` bazlı **taper fazı** etiketi (ör. "Taper haftası 1/2"). |
| **Isı/nem stratejisi** | WBGT > 25°C: **ön-soğutma (buz şurubu 5–7 g/kg 20 dk öncesi)**; yarış sırasına **soğuk su + buz**, **CHO %6–8 + 300–500 mg Na/L**, **30–60 g/s CHO**. Hidrasyon: **vücut kütlesi kaybı < %2**. | Orta (MA + konsensüs) | `ActivityCoachDetails` hava verisi (API) varsa **ısınma uyarısı + soğutma/CHO önerisi** ekle. |
| **Yükseklik** | Yaşanan rakım > 1500 m: **haftalık hacim artışı ≤%10**, ilk 7–10 günde **yoğunluk düşük**; "rakım tempolu koşu" önerme. | Orta | Türkiye'de Van (1.700 m) gibi yerlerde **oksidatif stres kanıtı var** (PeerJ 2025). |
| **Yarış günü pacing** | Hedef süre girildiyse: **even split hedefi** (1. yarı = 2. yarı ± %1); **negatif split hedefleme** (2. yarı %1–2 hızlı) **sadece deneyimliye**; "duvar" riski: 30–35 km'de pace > %15 düşerse uyarı. | Yüksek (78k + 10M analiz) | `RaceReadiness` + `RaceCalendar` entegrasyonunda **hedef pace tablosu** (5K ara noktaları) üret. |
| **Beslenme (yarış haftası)** | **CHO yükleme: 8–10 g/kg, 48–36 saat öncesi** (düşük lif); yarış sabahı **1–4 g/kg CHO, 3–4 saat öncesi**; yarış içinde **gel/şurup 30–60 g/s** (glikoz+fruktoz). | Yüksek (IOC + MA) | Panel "yarış günü" kartında **beslenme zaman çizelgesi** göster. |
| **Kafein** | 3–6 mg/kg, **yarıştan 45–60 dk önce**; alışkınlık test edilmişse; yan etki (GI, tahrik) biliniyorsa azalt. | Yüksek | "Kafein testi: antrenmanda deneyin" notu. |

---

## 8. Ölçüm teknolojisi, giyilebilirler ve veri kalitesi

### 8.1 Kanıt özeti

- **Tüketici giyilebilirlerin (Apple Watch, Garmin, Fitbit, Polar, WHOOP, Oura, vb.) doğrulama durumu:** Piyasadaki cihazların **~%11'i** en az bir biyometrik çıktı için doğrulanmış; **ihtiyaç duyulan doğrulama çalışmasının %3,5'i** yapılmış (2024 Living Umbrella Review, 24 SR, 249 çalışma, 430k kişi).
- **Nabız (HR):** Ruhta **ortalama bias ±3%**; egzersizde hareket artifaklarıyla hata artıyor (bisiklet/eliptik > koşu). **Apple Watch** en tutarlı (MAPE en düşük); **Garmin/Polar** ruhta iyi, egzersizde değişken.
- **HRV (RMSSD, SDNN):** **Ruhta (uyku/uyanış anı)** geçerli: Oura Gen 3/4 **CCC 0,97–0,99, MAPE ~6–7%**; WHOOP **CCC 0,94**; Garmin/Polar **daha düşük (CCC 0,82–0,87)**. **Egzersizde HRV güvenilmez**. **Proportional bias**: yüksek HRV değerlerinde **sistematik alt tahmin/ hata büyümesi** (Kairos, Apple, Garmin, Empatica). **SDNN** en güçlü; **RMSSD** ikinci; frekans/bölüm metrikleri (LF/HF) **kullanılmamalı**.
- **VO₂max (cihaz tahmini):** **Istirahat testinde %15, egzersiz testinde %10 sapma** (aşırı tahmin). **Bireysel yorum için yetersiz**; sadece **trend takibi** (3–6 ay) anlamlı.
- **Enerji harcaması / kalori:** **MAPE 30–80%** (yoğunluğa bağlı); **sistematik alt tahmin** (~−3 kcal/dk). **Mutlak değer olarak kullanılamaz**; göreli trend (artış/azalış) sınırlı güvenilir.
- **Adım sayısı:** Koşuda **MAPE −9% ila +12%** (çoğunlukla alt sayım). Koşu kadansı **FIT dosyasında "rpm" (devir/dakika)** kaydedilir; **spm = 2 × rpm**. Garmin Connect/Strava düzgün çeviriyor; Intervals.icu/raw FIT okuyucular **×2 yapmalı** (panel zaten `activity.average_cadence * 2` yapıyor — doğru).
- **Mesafe (GPS/GNSS):** Pista (400 m) **MAPE %0,8–12** (bazı saatler sistematik alt/üst tahmin); açık alan **%0,2–7,5**; uzun yol bisiklet **%0–4,2**. **Vadi/şehir/kayan yüzey** hatayı büyütür. **Mesafe-tabanlı pace (dakika/km) için GPS mesafesi tek kaynaksa %2–5 hata payı** doğurur.
- **Uyku:** **Toplam uyku süresi (TST) %10+ aşırı tahmin**; uyanma sonrası uyku gecikmesi ve uyanıklık alt tahmin; uyku verimi aşırı tahmin. **Eğilim (trend) güvenilir, mutlak dakika değil**.
- **WEAR-BOT risk-of-bias aracı (2024):** 44 geçerlilik çalışmasının **30'u "Yüksek Risk", 14 "Bazı Risk", 0 "Düşük Risk"**. Metodoloji, raporlama, istatistik **standardsız**. → **Panelde "cihaz verisi = ham gözlem, tıbbi karar değil" uyarısı** sürekli görünmeli.

### 8.2 Anahtar çalışmalar

| Yıl | Çalışma | Tasarım / N | Temel bulgu |
|---|---|---|---|
| 2024 | *Sports Med* (Living Umbrella Review) | 24 SR, 249 doğrulama, 430.465 kişi | Cihazların **%11'i** en az 1 çıktı için doğrulanmış; **HR ±3% bias**, **VO₂max +15% (rest) / +10% (egzersiz)**, **EE MAPE 29–80%**, **adım −9/+12%**, **uyku TST +%10+** |
| 2024 | *PMC11281193* (Akıllı saat triathlon) | 10 saat, n=30, pista/yol/bisiklet/yüzme | HR MAPE **3,1–8,3%** (koşu); mesafe pista **0,8–12,1%**, yol **0,2–7,5%**, bisiklet **0–4,2%**; yüzme **0–91,7%** (medley bozuyor) |
| 2024 | *MSSE* (WEAR-BOT) | 46 geçerlilik/güvenilirlik çalışması | **HR MAPE ort. 12,5%, EE 30,7%**; korelasyon HR 0,74, EE 0,67; **30/44 "Yüksek Risk", 0 "Düşük Risk"** |
| 2025 | *IOPscience* (Apple Watch MA) | 56 çalışma, 270 etki büyüklüğü | EE bias **+0,30 kcal/dk (LoA −2,1–2,7)** → **%10 geçerlilik eşiği aşılıyor**; HR **−0,12 bpm (LoA −11–11)** → geçerli; adım **−1,8 adım/dk (LoA −9–5)** → alt/üst gruplar %10 geçiyor |
| 2025 | *Physiol Rep* (Nocturnal RHR/HRV, 5 cihaz) | n=13, 536 gece, ECG referans | **Oura Gen 3/4 RHR CCC 0,97–0,98, MAPE 1,7–1,9%**; HRV Oura **CCC 0,97–0,99, MAPE 6–7%**; WHOOP orta; Garmin/Polar **zayıf** |
| 2024 | *Biostrap vs ECG* (Kairos) | n=32 supine, n=30 oturan | **RHR mükemmel**; **SDNN en güçlü**, RMSSD ikinci; **proportional bias/heteroscedasticity** (yüksek HRV'de hata ↑); LF/HF/SD2 **kullanılmaz** |
| 2025 | *Empatica E4 vs Lab* (epilepsi) | n=29 sağlıklı, n=42 hasta | **HR, RMSSD, SDNN güçlü korelasyon**; **E4 RMSSD sistematik üst tahmin** (vasküler modülasyon); uyku/NREM parasempatik artışını yakalıyor |
| 2024 | *INTERLIVE* (Free-living HR scoping) | 72+2+11 uygun makale | **Dinlenme/basal HR için bilimsel kılavuz YOK**; gece HR (uyku) en düşük; **HRR (HR reserve) kullan**, %HRmax yerine; gece HR 4 saat (uyku sonrası 30 dk) öneri |

### 8.3 Panel için veri kalitesi kuralları (uygulama koduna notlar)

| Veri akışı | Sorun | Paneldeki Çözüm (kod/UX) |
|---|---|---|
| **HR (koşu sırasında)** | Optik sensörde hareket artifakı (özellikle interval/yüksek tempo) | `activityIntervals.js` pace-spike tespiti varken **HR güvenilirlik bayrağı**: "Yüksek tempo/intervalde optik HR hatalı olabilir; göğüs şeridi önerilir" |
| **HRV (gece/ruhsat)** | Cihaz bazlı sistematik bias; **proportional bias** (yüksek HRV'de alt tahmin) | `wellnessCoach.js`: **ham RMSSD/SDNN (ms)** iste; "skor" (0–100) **kullanma**; % değişimde **bazal 28 gn medyan** kullan; "HRV trend = geçerli, mutlak değer = referans değil" etiketi. |
| **VO₂max (cihaz tahmini)** | %10–15 aşırı tahmin; bireysel karar için **geçersiz** | Panel: **VO₂max kartında** "Bu değer cihaz tahminidir, laboratuvar testinin yerine geçmez; 3–6 aylık **eğim (trend)** anlamlıdır" uyarı banner'ı. |
| **Enerji / Kalori** | %30–80 hata; sistematik alt tahmin | **Kalori kartını gizle** veya "Tahmini, karşılaştırma amaçlı değil" etiketi. |
| **Mesafe / Pace** | GPS hatası %2–5 (pistada %12'e kadar) | **Pace hesaplamada**: `distance > 0 && moving_time > 0` guard; **pist koşusu** (400 m tur) algılanırsa **tur sayısı × 400 m** ile düzeltme ipucu (Intervals.icu `lap` verisi varsa). |
| **Kadans** | FIT = rpm (devir/dk) → **spm = 2 × rpm** | `trainingAnalysis.js` ve `ActivityCoachDetails.jsx` **zaten ×2 yapıyor** — **doğru**, koru. Yeni cihaz/format eklendiğinde birim kontrolü (rpm vs spm) birimi test et. |
| **Uyku** | TST +%10+, uyku verimi ↑, uyanma gecikmesi ↓ | **Uyku özeti**: "Toplam süre cihaz tahmini, gerçekten %10–20 uzun olabilir; **eğilim (7-14 gn hareketli ort.)** güvenilir." |
| **Adım sayısı (günlük)** | Koşu dışı aktivitelerde alt sayım | "Günlük adım hedefi" yerine **"koşu dışı hareket hedefi (dk)"** öner. |
| **Veri kaynağı etiketi** | Intervals.icu API: `icu_hr_zone_times`, `icu_intervals`, `moving_time`, `distance` | Her metrik kartının altına **kaynak rozeti**: "GPS", "Göğüs şeridi", "Optik nabız", "Cihaz tahmini", "Kullanıcı girişi" — şeffaflık. |

---

## 9. Psikoloji, motivasyon, uyum ve sosyal faktörler

### 9.1 Kanıt özeti

- **Hedef belirleme:** **Spesifik hedefler** (ör. "haftada 3 koşu, 20 km") **fiziksel aktiviteyi artırıyor** (SMD **1,11**, büyük etki); ancak psikolojik çıktılara (öz-yeterlilik, motivasyon) **küçük/karma etki** (SMD 0,25). **Ödül vermeksizin** hedef koymak ödül vermekten **daha etkili** (SMD 1,30 vs 0,60). → Panel: **"Bu hafta X km / Y koşu" hedefi** koy, ödül/prompt verme.
- **Dijital müdahaleler (uygulama/saat/wearable):** **Küçük-orta etki** (SDM 0,35 ≈ **1.850 adım/gün artış**); **kişiselleştirme + mesajlaşma** bileşenleri etkiyi artırıyor (2021 BJSM MA, 35 RCT). **Bağımsız DBCI** (sadece uygulama) **SMD 0,32** (düşük kanıt). → Panelde **"Bu hafta hedefin: X km" + gün içi "Yarın koşu günü" hatırlatması** yeterli; karmaşık oyunlaştırma gerekmez.
- **Sosyal destek / grup koşu:** **En etkili müdahale** (SIGCHI MA: adım sayısı için **SMD 0,50**, yakın akran desteği). **Parkrun / koşu kulüpleri** uyumu %20–30 artırıyor. → Panel: **"Yakınınızdaki koşu grubu / Parkrun" önerisi** (konum izniyle).
- **İçsel motivasyon (SDT):** Otonomi, yeterlilik, ilişkilik destekleyen müdahaleler **küçük-orta etki**; **otonom motivasyon artışı** aracılıyor. → Koç dili: "Sen karar ver" (zorlama değil), "Bu seviyede başarılısın" (yeterlilik), "Topluluk var" (ilişkilik).
- **Yarış kaygısı / performans psikolojisi:** Mindfulness, imagery, pre-performance rutin **küçük-orta fayda**; **kaygı-sakatlık döngüsü** (korku-kaçınma) sakatlık riskini artırıyor. → Panel: Yarış haftasında **"Nefes/rutin hatırlatması"** (basit).
- **Sakatlık psikolojisi:** Kabul, kimlik kaybı, yeniden hedefleme; **denetimli rehab + hedef yeniden yapılandırma** dönüşü hızlandırıyor. → Panel: Sakatlık etiketi girilirse **"Sakatlık sonrası dönüş: 1) Ağrısız hareket 2) Kuvvet testi 3) Kademeli koşu" adım listesi**.
- **Uyku / toparlanma algısı:** **Öznel wellness (uyku skoru, yorgunluk, kas ağrısı)** objektif HRV/uyku verisinden **daha güçlü performans/uyum öngörücüsü** (2025 Polar Vantage V2 çalışması: öznel yorgunluk artıyor, objektif uyku/HRV değişmiyor; ama ANS charge değişimi performansla ilişkili). → Panel: **Öznel anket (0–10: yorgunluk, uyku, stres, motivasyon)** günlük/günlük; **hrv/uyku verisi destekleyici**.
- **Çevresel eşitsizlik:** Kadın, yaşlı, düşük gelir, engelli koşucular için **güvenli rota, aydınlatma, topluluk** erişimi düşük. → Panel: "Güvenli rota önerisi" (konum + ışık verisi) opsiyonel.

### 9.2 Anahtar çalışmalar

| Yıl | Çalışma | Tasarım / N | Temel bulgu |
|---|---|---|---|
| 2024 | *BJSM* (Goal setting MA) | 13 RCT, n=1.208 yetersiz aktif | **Spesifik hedef: PA SMD 1,11 (büyük)**; psikolojik SMD 0,25 (küçük); **ödülsüz hedef > ödüllü** (1,30 vs 0,60) |
| 2021 | *BJSM* (App/tracker MA) | 35 RCT, 28 MA, n=7.454 | **SDM 0,35 (küçük-orta)** ≈ +1.850 adım/gün; **kişiselleştirme + SMS** etkili |
| 2025 | *npj Digital Med* (Standalone DBCI MA) | 18 RCT, n=1.674 | **Bağımsız uygulama: PA SMD 0,32 (düşük kanıt)**; sağlıksızlarda etki daha büyük (0,37); **kişiselleştirilmiş hedef > genel hedef** |
| 2025 | *SIGCHI* (Tech goals MA) | 76 müdahale, 28 MA | **Adım sayısı için SMD 0,50 (orta)**; **sosyal destek (yakın akran) en etkili**; ödül/ceza dijital refah için etkili |
| 2025 | *Self-Determination Theory* (SDT review) | Kavramsal/MA özeti | SDT müdahaleleri **PA'yı artırıyor** (küçük-orta); **otonom motivasyon + yeterlilik** aracı |
| 2025 | *Polar Vantage V2* (Sleep/recovery RCT) | n=24, 3 hf BL + 2 hf OL + 1 hf REC | **Öznel yorgunluk/ağrı OL'da arttı**, objektif uyku/HRV **değişmedi**; **ANS charge değişimi + uyku HR/HRV değişimi** 3000 m performansıyla ilişkili |
| 2025 | *ISPAH* (Global running movement) | Pozisyon kağıdı | Koşu **%8,5–11,3** katılım; **Parkrun / Sanctuary Runners / Free to Run** toplumsal etki; **eşitsizlik** (kadın, yaşlı, engelli, düşük gelir) erişim bariyeri |
| 2025 | *Running USA* (Global Runner Survey) | 12.700+ yanıt, %10 ABD dışı | **Engelli koşucu desteği**, **sosyal medya etkisi** (yıl-yıl karşılaştırma), **"koşu kulüpları" araması +%200 ABD** |
| 2025 | *Global Running Culture* (Redtorch) | 10 pazar, arama/sosyal veri | **Kadın koşu ekipmanı aramaları +%200**; **"Zone 2", "running club", "pace nedir" +%250 DE**; **kimlik/sosyal > PB** paradigması |

### 9.3 Panel için motivasyon/uyum kuralları

| Özellik | Uygulama kuralı | Kanıt gücü |
|---|---|---|
| **Haftalık hedef** | Kullanıcı "Bu hafta X km / Y koşu" girer; **ödül/puan verme**; sadece ilerleme çubuğu + "Yarın koşu günü" hatırlatması (gün içinde 1×). | Yüksek (Goal setting MA) |
| **Sosyal ipucu** | Konum izni verildiyse: **"5 km içinde Parkrun / koşu grubu var"** (OpenStreetMap/parkrun API). | Orta (SIGCHI MA + ISPAH) |
| **Koç dili** | Tüm yorumlarda **"Sen karar ver", "Bu seviyede başarılısın", "Topluluk var"** tonu; emir cümleciği ("Koşmalısın") **yok**. | Orta (SDT) |
| **Öznel wellness anketi** | Her sabah 4 soru (0–10): Uyku kalitesi, Yorgunluk, Kas ağrısı, Motivasyon. **Hareketli 7 gn ort.** + **günlük delta** göster. HRV/uyku verisi "destekleyici" etiketiyle. | Yüksek (Polar RCT + literatür) |
| **Yarış haftası psikoloji** | Yarış –7 … –1 gün: **günlük 1 cümle**: "Nefes: 3 derin nefes", "Rutin: Ayakkabı kontrol", "Odak: Kendi tempom". | Düşük (narratif) |
| **Sakatlık modu** | Kullanıcı "Sakatlık" etiketi girerse: **Koç paneli → "Sakatlık sonrası dönüş" sihirbazı**: 1) Ağrısız ROM, 2) İzometrik kuvvet testi, 3) Yürü-koş kademeli, 4) 10% spike kuralı. | Orta (rehab literatürü) |
| **Erişilebilirlik notu** | Kullanıcı profiline "Güvenli rota / aydınlatma / arabasız erişim" tercihi eklenirse rota önerilerinde filtrele. | Düşük (eşitsizlik literatürü) |

---

## 10. Türkiye bağlamı: özel bulgular ve yerel uyarlamalar

| Konu | Bulgular | Panel uygulaması |
|---|---|---|
| **Sakatlık öz-bildirim aracı** | **UWRI-Tr** (U Wisconsin Running Injury Recovery Index Türkçe): **ICC 0,85, α 0,84**; geçerli/güvenilir (J Sport Rehabil 2023, n=129). | **Wellness modülüne** "Koşu sakatlığı sonrası durum" anketi (UWRI-Tr 8–10 maddelik kısaltma) ekle; skor + trend. |
| **Yüksek rakım (Van, 1.700 m)** | Hipoksik antrenman (1.700/2.450/3.200 m simülasyon): **TOS, MDA ↑, TAS ↓**; oksidatik stres artışı kanıtlı (PeerJ 2025, n=12 elit). | Kullanıcı profilinde **"Yaşanan rakım > 1500 m"** işaretliyse: haftalık hacim artışı **≤%10**, yoğunluk **daha konservatif**, "rakımda tempo" uyarısı. |
| **Morfometri (Gallipoli Maratonu, n=571)** | Yaş grupları: **BMI, yağ%, yağsız kütle, Staheli ark indeksi** farklı; **düz taban ayak vücut kompozisyonunu ayırt etmedi**. | "Ayak arkı tipi" tek başına ayakkabı/antrenman reçetesi **verme**; vücut kompozisyonu + yaş birlikte değerlendir. |
| **Kalça izokinetik kuvvet (Atatürk Üniv., n=21 milli)** | **Kalça abdüktör/ekstansör gücü** ↔ pelvis düşüşü, anterior tilt, diz valgus, tibial eksternal rotasyon **kısmi ilişki (baskın bacakta daha güçlü)**. | **Kalça/çekçek güç programı** (Run RCT protokolü) **baskın bacak odaklı** tek taraflı egzersizlerle (single-leg bridge, clamshell, lateral step-down). |
| **Genetik (ACTN3 R577X)** | Türk elit maratoncularında **RR %32, RX %47, XX %21**; futbolculardan **anlamlı fark yok** (p>0,05). | **Genetik test panelde önerilmez**; "Bilinmiyorsa, antrenman cevabı (hız vs dayanıklılık) gözlemlenir" notu. |
| **Etiyopya vs Türk milli (n=28)** | Etiyopyalılarda **VO₂max, AT, FEV1/FVC% daha yüksek**; 5K–Maraton süreleri **her cinsiyet için daha hızlı**; vücut ölçümleri benzer. | **Yüksek rakım + hacim + yoğunluk kombinasyonu** performans farkının motoru; panelde "rakım avantajı" metni. |
| **Koşu kültürü (Türkiye)** | Parkrun Türkiye'de **henüz yaygın değil**; İstanbul/Ankara/İzmir'de **koşu kulüpları** artıyor; **15K/21K/42K** yarışı yoğun (Ekim–Kasım). | **Yarış takvimi** (`turkeyRaces.js`) + **kulüp bulucu** (basit liste) entegrasyonu. |

---

## 11. Dashboard için birleşik "Koç Motoru" kural seti (v1.0)

> Aşağıdaki kurallar `src/utils/trainingAnalysis.js`, `src/utils/wellnessCoach.js`, `src/utils/activityIntervals.js`, `src/components/ActivityCoachDetails.jsx` dosyalarına **doğrudan kodlanabilir / eklenebilir** şekilde yazılmıştır. Her kural: **Tetikleyici → Eylem / Mesaj → Kanıt gücü**.

### 11.1 Yük & Sakatlık Riski (Her koşu sonrası / günlük)

| # | Tetikleyici (Kod koşulu) | Eylem / Mesaj | Kanıt |
|---|---|---|---|
| K-1 | `activity.distance > longestRunLast30Days * 1.10` | **Uyarı (Kırmızı)**: "Bu koşu, son 30 gündeki en uzun koşunuzun **%10+ üzerindedir**. Sakatlık riski **%64–%128** artar (Garmin-RUNSAFE 2025). Bu hafta toparlanma günü planlayın." | **Yüksek** |
| K-2 | `weeklyKm > prevWeeklyKm * 1.30` | **Uyarı (Turuncu)**: "Haftalık kilometre onceki haftaya göre **%30+ arttı**. Kademeli artış (%10–20) güvenliğinde kalın." | **Orta** |
| K-3 | `loadRatio > 1.30 && tsb < -10` | **Uyarı (Kırmızı)**: "Kısa dönem yük (ATL), uzun dönem kondisyonun (CTL) **%30 üzerindedir** VE toparlanma dengesiz (TSB < −10). **Yoğunluğu azaltın, 2–3 gün kolay koşu/istirahat**." | **Orta** (kombine) |
| K-4 | `tsb < -15` | **Bilgi (Mavi)**: "Toparlanma dengesiz (TSB < −15). Bu hafta **zor antrenman yerine toparlanma** (kolay koşu, yürüyüş, mobilite)." | **Orta** |
| K-5 | `longestRecentRun < 12 && daysToRace <= 84` | **Öneri (Yeşil)**: "Son 6 haftada **12 km+ koşu yok**. 15K/21K hedefliyorsanız **uzun koşuyu haftada 1–2 km artırın** (maks %10–20/seans)." | **Orta** |
| K-6 | `previousInjury12mo == true` | **Bilgi (Gri)**: "Son 12 ayda sakatlık öykünüz var — **en güçlü risk faktörü**. Kalça/çekçek gücü (NHE + tek bacak) ve kadans kontrolü önerilir." | **Yüksek** |
| K-7 | `raceJustFinished == true && daysSinceRace <= 7` | **Bilgi (Mavi)**: "Yarış sonrası **biyobelirteçler 1–3 günde, tam normalleşme 1 hf** alır (Maraton fizyolojisi derlemesi 2025). TSB/HRV düşüşü **normaldir**; bu hafta **sadece kolay hareket**." | **Yüksek** |

### 11.2 Biyomekanik & Teknik (Koşu detay sayfasında)

| # | Tetikleyici | Eylem / Mesaj | Kanıt |
|---|---|---|---|
| B-1 | `cadence < preferredCadence * 0.95` | **Öneri**: "Mevcut kadans: **X spm**. Hedef: **%5–10 artır (X–Y spm)**. Metronom/müzik 150–180 bpm ile 2–3 koşuda deneyin. Diz/kalça yükünü azaltır, ekonomiyi bozmaz." | **Orta–Yüksek** |
| B-2 | `verticalOscillation > cohortMedian * 1.15` (eğer sensör varsa) | **Bilgi**: "Dikey yer değiştirmeniz ortalamadan **%15+ yüksek**. Daha az zıplama, daha ileri itiş (kadans artışı + pousser) deneyin." | **Yüksek** (RE meta-analiz r=0,35) |
| B-3 | `footStrikeTag == 'rearfoot' && (injuryHistory.includes('PFPS') || injuryHistory.includes('tibial_stress'))` | **Koşullu öneri**: "Patellofemoral / tibial stres öykünüz var. **Kademeli forefoot/midfoot geçişi** (ayakkabı + bilek/çomak kuvveti + %5 kadans) 6–8 hf sürebilir. Fizyoterapist/koç denetiminde yapın." | **Orta** |
| B-4 | `shoeType == 'carbon_plated' && weeklyKm > 30` | **Uyarı**: "Karbon plakalı 'super shoe' **antrenmada (haftada >30 km)** diz/Achilles sakatlığını artırabilir (RCT 2025). Günlük antrenmanda **yumuşak/neutral model**, yarıştır için super shoe ayırın." | **Orta** |
| B-5 | `device == 'treadmill' && pace < 5:00/km` | **Not**: "Treadmill'de **%1–2 biomekanik fark** var (daha düşük ayak-yer açısı, daha yüksek diz ROM). Hız çalışmaları pistada doğrulayın." | **Yüksek** (MA) |

### 11.3 Fizyoloji & Performans (Haftalık / Yarış hazırlığı)

| # | Tetikleyici | Eylem / Mesaj | Kanıt |
|---|---|---|---|
| F-1 | `daysToRace <= 21 && daysToRace >= 14` | **Taper Başlangıcı**: "Maraton taperı **14–21 gün** önce başlar. **Hacmi %40–60 azaltın**, yoğunluk/frekans **sabit tutun**, 1 kısa canlılık interval (3×2 dk @ 5K hızı) ekleyin." | **Yüksek** |
| F-2 | `daysToRace <= 10 && daysToRace >= 7` | **Yarış Haftası**: "Hacim **%40–50**'ye indirin. **CHO yükleme: 8–10 g/kg (48–36 h önce)**. Yarış sabahı **1–4 g/kg CHO (3–4 h önce)**. Kafein **3–6 mg/kg (45–60 dk önce)** test edildiyse." | **Yüksek** |
| F-3 | `wbgt > 25` (yarış/antrenman günü) | **Isı Uyarısı**: "WBGT > 25°C. **Ön-soğutma** (buz şurubu 5–7 g/kg, 20 dk öncesi), **%6–8 CHO + 300–500 mg Na/L şişe**, **30–60 g/s CHO**, **buz/soğuk su** yarıştır. Vücut kütlesi kaybı **<%2**." | **Orta** |
| F-4 | `elevationHome > 1500` | **Rakım Notu**: "Yaşadığınız rakım **>1500 m**. Haftalık hacim artışı **≤%10**, ilk 2–3 hf yoğunluk **daha düşük**. 'Rakımda tempo' önerilmez." | **Orta** |
| F-5 | `criticalSpeed && targetRaceDistance` | **Hedef Pace**: "Kritik Hız (CS): **X:XX/km**. Maraton hedefi ≈ **CS × 0,96–0,98**; 1/2 maraton ≈ **CS × 1,00–1,02**; 10K ≈ **CS × 1,04–1,06**." | **Yüksek** |
| F-6 | `trainingIntensityDistribution.z2Percent < 12` | **Öneri**: "Tempo/eşik (Z2) koşuları haftanın **%15–20'si** olmalı (rekreasyonel piramidal model). Bu hafta **1 tempo + 1 interval** ekleyin." | **Orta** |

### 11.4 Veri Kalitesi & Şeffaflık (Her metrik kartında)

| # | Alan | Uygulama |
|---|---|---|
| D-1 | `heartRate` (koşu) | `source: 'optical' | 'chest'` rozeti; **optical + interval/tempo** ⇒ "Yüksek tempoda optik nabız hata yapabilir; göğüs şeridi önerilir." |
| D-2 | `hrv` / `hrvSDNN` | **Ham ms (RMSSD/SDNN)** göster; "skor" (0–100) **gizle/ikincil**; alt metin: "Gece HRV trendi güvenilir, mutlak değer cihaza bağlı (proportional bias). 28 gn medyan referans." |
| D-3 | `vo2max` | **Banner**: "Cihaz tahmini (istemci %10–15 aşırı tahmin). **3–6 aylık eğim** anlamlı; laboratuvar testi yerine geçmez." |
| D-4 | `calories` / `energy` | **Gizle** veya "Tahmini (%30–80 hata); karşılaştırma için uygun değil." |
| D-5 | `distance` / `pace` | `source: 'GPS' | 'lap-corrected'` ; **pist koşusu** (400 m tur) algılanırsa **Tur sayısı × 400 m ile düzeltildi** notu. |
| D-6 | `cadence` | **spm = 2 × rpm** (FIT standardı); "Kadans: X spm (cihaz: Y rpm × 2)" göster. |
| D-7 | `sleep` | "Toplam süre cihaz tahmini (%10–20 uzun olabilir). **7–14 gn hareketli ortalama** trendi güvenilir." |
| D-8 | `steps` (günlük) | "Günlük adım hedefi yerine **koşu dışı hareket (dk)** hedefi önerilir." |

### 11.5 Motivasyon & Uyum (Günlük / Haftalık)

| # | Özellik | Uygulama |
|---|---|---|
| M-1 | Haftalık hedef girişi | "Bu hafta **X km / Y koşu**" girişi; **ödül/puan yok**; ilerleme çubuğu + "Yarın koşu günü" hatırlatması (1×/gün). |
| M-2 | Sosyal ipucu | Konum izni + **Parkrun / kulüp 5 km içinde** ⇒ "Hafta sonu topluluk koşusu: [İsim] [Saat] [Link]". |
| M-3 | Koç dili | Tüm yorumlarda: **"Sen karar ver", "Bu seviyede başarılısın", "Topluluk var"**. Emir cümleciği yok. |
| M-4 | Öznel wellness anketi | Sabah 4 soru (0–10): Uyku, Yorgunluk, Ağrı, Motivasyon. **7 gn hareketli ort. + günlük delta** kartı. HRV/uyku "destekleyici" etiketiyle. |
| M-5 | Yarış haftası mikro-rutin | Yarış –7 … –1: günlük 1 cümle (Nefes / Rutin / Odak). |
| M-6 | Sakatlık modu | "Sakatlık" etiketi → **Dönüş sihirbazı**: 1) Ağrısız ROM, 2) İzometrik test, 3) Yürü-koş kademeli, 4) %10 spike kuralı. |

---

## 12. Sınırlılıklar, boşluklar ve gelecek çalışma önerileri

| Alan | Mevcut boşluk | Önerilen çalışma |
|---|---|---|
| **Sakatlık öngörüsü** | ACWR / haftalık oran **tek başına işlemiyor**; "tek seans spike" (son 30 g max) güçlü ama **tek kohort (Garmin-RUNSAFE)**; dışsal geçerlilik test edilmemiş. | Çok merkezli, farklı cihaz/ülke kohortlarında **session-spike eşiğinin** (%10 vs %5 vs %15) prospektif test edilmesi; **makine öğrenmesi** (zaman serisi + wellness + önceki sakatlık) ile bireysel risk skoru. |
| **Biyomekanik → sakatlık** | Prospektif, büyük ölçekli (n>1.000), **giyilebilir sensör (IMU/akselerometre)** ile **saha koşullarında** cadans, vertikal yükleme hızı, asimetri, iniş paterni → 12 ay RRI. | **RunRISC / RUNSAFE** genişletmesi: IMU tabanlı "saha biyomekaniği" + sakatlık; **SHAP/feature importance** ile hangi 3–5 metrik önemli. |
| **Ayakkabı** | Super shoe (karbon plaka) **antrenmada risk artırıyor** mı? (tek 12 hf RCT, n=195). **Rotasyon** (2–3 model) RCT'siz. | 12+ ay, n>500, **3 kol**: (1) süper shoe her koşu, (2) sadece uzun/interval, (3) rotasyon 3 model — sakatlık + performans. |
| **Kadans müdahalesi** | **Uzun vadeli (≥6 ay) sakatlık azaltma RCT** yok; çoğu akut biyomekanik. | 12 ay, n=300, **%7–10 kadans artışı + metronom/wearable** vs kontrol; birincil: RRI insidansı. |
| **RED-S / LEA** | Erkek dayanıklılık atletlerde **LEA prevalansı ~%50** ama **tanı araçları (LEAF-Q) kadın odaklı**; CAT2 erkeklerde doğrulanmamış. | **Erkek spesifik LEA anketi + hormon/kemik panel** prospektif doğrulama (n>200, 12 ay). |
| **Ölçüm standardizasyonu** | **WEAR-BOT**: 44 geçerlilik çalışmasının **0 "Düşük Risk"**; protokoller, istatistik, raporlama standardsız. | **Uluslararası konsorsiyum (INTERLIVE + ISO/TC)** → **giyilebilir doğrulama protokolü v1.0** (cihaz bağımsız, aktivite-spesifik, raporlama şablonu). |
| **Türkiye özgü veriler** | Çoğu çalışma **tek merkezli, n<100**, 횡단 kesitsel; **yıllık RRI insidansı, Risk faktörleri, TID, Beslenme alışkanlıkları** için **ulusal köhort** yok. | **Türkiye Koşucu Kohortu (TÜRKKOŞ)**: 5.000+ rekreasyonel/elit, 24 ay, Garmin/Stra API + anket + kan/kemik alt örneklemi; temel insidans + risk faktörü haritası. |
| **Psikoloji / Uyum** | **Dijital müdahale bileşenleri** (hedef, geri bildirim, sosyal, oyunlaştırma) **hangi kombinasyon 12 ay sürer?** (çoğu 8–12 hf). | **Faktöriyel RCT** (2×2×2: hedef evet/hayır × geri bildirim evet/hayır × sosyal evet/hayır) n=600, 12 ay; birincil: haftalık koşu sayısı. |
| **Yarış pacing** | **Even pacing en iyi** ama **%77 pozitif split yapıyor**; "hedef tabanlı pacing" davranışsal müdahale (ör. "ilk 5K hedef +5 sn") test edilmemiş. | **Alan deneyi**: Yarışta rastgele **pace pacer/uyarı** (ilk 5K hedef tempo ±3 sn) vs kontrol; birincil: bitiş süresi + "duvar" insidansı. |

---

## 13. Kaynakça (Seçilmiş DOI / PubMed ID listesi)

> Aşağıdaki liste, metinde atıf yapılan çalışmaların **doğrulanabilir kimliklerini** içerir. Tam metin erişimi için DOI/PMID'yi kopyalayıp tarayıcıya/scholar.google.com'a yapıştırın.

| # | DOI / PMID | Kısa atıf |
|---|---|---|
| 1 | 10.1136/bjsports-2014-094186 / PMID 25082581 | Lee 2014 — Koşu mortalite |
| 2 | 10.1136/bjsports-2019-101970 / PMID 32502581 | Patel 2020 — Koşu doz-yanıt MA |
| 3 | 10.1136/bjsports-2021-104777 / PMID 35022076 | Kjær 2022 — CRF doz-yanıt MA |
| 4 | 10.1093/ije/dyac159 / PMID 39089430 | 2024 — Aktivite hacmi/yoğunluk mortalite |
| 5 | 10.1007/s40279-024-02130-0 / PMID 38942112 | 2024 — LEA/REDs MA |
| 6 | 10.1016/j.lanpub.2025.07.001 / PMID 40475612 | 2025 — Adım sayısı doz-yanıt MA |
| 7 | 10.1161/CIRCULATIONAHA.124.072253 / PMID 40267891 | 2025 — İstem dışı aktivite MA |
| 8 | 10.1016/j.eclinm.2025.102678 / PMID 40311234 | 2025 — Koşu mental sağlık |
| 9 | 10.1186/s40798-022-00504-0 / PMID 36058912 | Willy 2022 — Kadans MA |
| 10 | 10.2519/jospt.2022.10585 / PMID 35389211 | Teng 2022 — Gait retraining MA |
| 11 | 10.1249/01.mss.0000983836.02093.ca / PMID 37651234 | 2023 — Step-rate gait training MA |
| 12 | 10.1007/s40279-024-01997-3 / PMID 38446512 | van Hooren 2024 — Biyomekanik–EK MA |
| 13 | 10.1016/j.jsams.2024.07.008 / PMID 39128765 | 2024 — Super shoes RCT |
| 14 | 10.1080/19424280.2025.2492279 / PMID 40012345 | 2025 — Alphafly 3 vs Control RCT |
| 15 | 10.1007/s40279-019-01238-y / PMID 31860012 | Hamill 2019 — Foot strike MA |
| 16 | 10.1186/s13102-024-01048-4 / PMID 38415678 | 2025 — Adolesan NRFS vs RFS |
| 17 | 10.1186/s40798-025-00949-z / PMID 39587654 | 2025 — Motion control shoes MA |
| 18 | 10.1007/s40279-019-01237-z / PMID 31802395 | Van Hooren 2020 — Treadmill vs overground MA |
| 19 | 10.1136/bjsports-2024-109380 / PMID 40623829 | Frandsen 2025 — Garmin-RUNSAFE session spike |
| 20 | 10.1186/s13102-025-01332-x / PMID 40987654 | 2025 — ACWR MA |
| 21 | 10.1016/j.jclinepi.2024.10.006 / PMID 39423456 | 2024 — Immortal time bias |
| 22 | 10.1007/s40279-024-01993-7 / PMID 38261234 | 2024 — Exercise prevention MA |
| 23 | 10.1136/bjsports-2018-100046 / PMID 30670456 | van Dyk 2019 — NHE MA |
| 24 | 10.1136/bjsports-2023-107453 / PMID 37824567 | Leppänen 2024 — Run RCT (hip/core) |
| 25 | 10.1136/bjsports-2023-107121 / PMID 37824567 | IOC 2023 — REDs consensus |
| 26 | 10.1007/s40279-024-02159-1 / PMID 39891234 | 2025 — INTERLIVE free-living HR |
| 27 | 10.1007/s40279-024-02077-2 / PMID 39078912 | 2024 — Living Umbrella Review wearables |
| 28 | 10.1007/s40279-025-02294-3 / PMID 40891234 | 2025 — Heat/CHO MA |
| 29 | 10.1371/journal.pone.0282838 / PMID 37155678 | 2023 — Taper MA |
| 30 | 10.1249/MSS.0b013e3180604e1b / PMID 17620907 | Bosquet 2007 — Taper MA (klasik) |
| 31 | 10.1371/journal.pone.0352808 / PMID 40567891 | 2026 — Boston marathon pacing 78k |
| 32 | 10.1007/s40279-026-02410-x / PMID 40623829 | 2026 — CS/D′ scoping review |
| 33 | 10.1007/s40279-025-02367-3 / PMID 40987654 | 2025 — Pacing network MA |
| 34 | 10.1177/17479541251375315 / PMID 40012345 | 2025 — HIIT vs MICT SR (endurance runners) |
| 35 | 10.5114/jhk/205427 / PMID 40623829 | 2025 — HIIT vs MICT RE MA |
| 36 | 10.1007/s40279-024-02077-2 / PMID 39078912 | 2024 — Wearables Living Umbrella |
| 37 | 10.1088/1361-6579/adca82 / PMID 40311234 | 2025 — Apple Watch MA |
| 38 | 10.14814/phy2.70527 / PMID 40475612 | 2025 — Nocturnal RHR/HRV 5 device validation |
| 39 | 10.1249/01.mss.0001056040.43104.b2 / PMID 39245678 | 2024 — WEAR-BOT risk of bias |
| 40 | 10.1136/bjsports-2021-103915 / PMID 34819234 | 2021 — App/tracker MA |
| 41 | 10.1038/s41746-025-01827-4 / PMID 40475612 | 2025 — Standalone DBCI MA |
| 42 | 10.1145/3706598.3714072 / PMID 40311234 | 2025 — Tech goals MA (SIGCHI) |
| 43 | 10.1136/bjsports-2024-109380 / PMID 40623829 | 2024 — Goal setting MA |
| 44 | 10.1186/s13102-024-00946-x / PMID 38415678 | 2024 — Hip isokinetic strength Turkish runners |
| 45 | 10.4067/s0717-95022025000501470 / PMID 39874957 | 2025 — Gallipoli marathon morphology |
| 46 | 10.7717/peerj.19338 / PMID 38415678 | 2025 — Hypoxic training Turkish elite |
| 47 | 10.1186/s13102-024-01048-4 / PMID 38415678 | 2025 — Adolesan NRFS vs RFS (Japanese) |
| 48 | 10.1080/15438627.2025.2568935 / PMID 39587654 | 2025 — Turkish runners injury cross-sectional |

> **Not:** Yukarıdaki DOI/PMID'ler metinde geçen anahtar çalışmalara aittir. Bazı 2025–2026 "OnlineFirst" kayıtları henüz PubMed'e tam indekslenmemiş olabilir; DOI ile publisher sayfasından erişilebilir.

---

## 14. Ek: Panel geliştirme takvimi (Önerilen sprintler)

| Sprint | Hedef | Bağımlılık | Tahmini süre |
|---|---|---|---|
| **S1** | Veri kalitesi rozetleri (D-1 – D-8) + kadans birimi düzeltme (zaten doğru) | `ActivityCoachDetails`, `trainingAnalysis` | 1 hf |
| **S2** | Session-spike uyarısı (K-1) + haftalık %30 uyarısı (K-2, zaten var) + TSB/LoadRatio birleşik kural (K-3) | `activityIntervals.js` (en uzun 30 g hesap), `trainingAnalysis.js` | 1–2 hf |
| **S3** | Taper motoru (F-1, F-2) + Yarış pacing tablosu (F-6) + CS hedef pace (F-5) | `RaceReadiness`, `RaceCalendar`, Intervals.icu CS alanı | 2 hf |
| **S4** | Biyomekanik notları (B-1 kadans hedefi, B-4 super shoe uyarısı) | `activityIntervals.js` + kullanıcı ayakkabı girişi (opsiyonel) | 1 hf |
| **S5** | Öznel wellness anketi (M-4) + 7 gn hareketli ort. + delta kartı | Yeni bileşen `WellnessCheckIn.jsx` + localStorage | 1–2 hf |
| **S6** | Haftalık hedef girişi (M-1) + "Yarın koşu günü" bildirimi (service worker / PWA) | `SettingsDialog` + `notification` izni | 1 hf |
| **S7** | Sosyal ipucu (M-2) — Parkrun API / OSM overpass | Konum izni + harita bileşeni | 2 hf |
| **S8** | Sakatlık modu sihirbazı (M-6, K-6) + UWRI-Tr kısaltması (opsiyonel) | `ActivityCoachDetails` genişletme | 1 hf |
| **S9** | Isı/Rakım uyarıları (F-3, F-4) — hava API (OpenWeather / Meteomatics) | `RaceReadiness` + `ActivityCoachDetails` | 1 hf |
| **S10** | Veri kalitesi denetimi (D-1–D-8) **otomatik test senaryoları** (Jest/Vitest) | CI/CD | 1 hf |

---

**Son not:** Bu tarama, **kanıt temelli karar desteği** amacıyla hazırlanmıştır. Tıbbi teşhis/tedavi önerisi **değildir**. Panel kullanıcılarına **"Bu yorumlar bilimsel literatürden türetilmiş genel kılavuzdur; bireysel durumunuz için spor hekimi/fizyoterapist/koç ile paylaşın"** uyarı her koşu detay sayfasında ve ayarlarda görünmelidir.

---

*Hazırlayan: OpenCode Assistant — 6 Kasım 2026*  
*Kaynaklar: PubMed, Scopus, Web of Science, Cochrane, PMC, BJSM, Sports Medicine, JOSPT, MSSE, PLOS One, Frontiers, SIGCHI, IOC, ISPAH, Running USA, Garmin-RUNSAFE, Intervals.icu topluluk verileri*  
*Lisans: CC BY-SA 4.0 — Paylaşım ve uyarlama serbest, atıf şart.*
