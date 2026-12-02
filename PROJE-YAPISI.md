# 📁 Proje Yapısı — Üç Ortam Ayrımı

Bu proje üç ayrı ortam olarak düzenlenmiştir. Her ortamın kendi amacı, çalıştırma yöntemi ve GitHub durumu vardır.

---

## 1. Main / Canlı Ortam (`MainDasboard1/`)

**Amak:** Üretim (production) kodu. GitHub'a `push` edilen ve canlıya alınacak bölüm.

**Konum:** `C:\Users\abulut\OneDrive - ULUSLARARASI UYGUNLUK DEGERLENDİRME SERVİSİ A.Ş\MainDasboard1\`

**İçerik:**
- `src/` — React arayüzü, Express API, Electron ana işlem
- `server/` — Express API sunucusu (`:8787`)
- `tests/` — Test dosyaları (`.test.js`)
- `electron/` — Electron masaüstü sarmalayıcısı
- `package.json` — Bağımlılıklar ve npm komutları
- `vite.config.js` — Vite yapılandırması

**Çalıştırma:**
| Komut | Açıklama | URL |
|-------|----------|-----|
| `npm run dev` | Arayüz dev sunucusu | `http://127.0.0.1:3000` |
| `npm run dev:api` | API sunucusu | `http://127.0.0.1:8787` |
| `npm run dev:all` | Arayüz + API eş zamanlı | Her iki URL |
| `npm run desktop` | Electron masaüstü uygulaması | Yerel pencere |
| `npm run test:all` | Build + tüm testler | — |

**GitHub:** `8justic/Antrenman-Paneli` deposuna push edilir.

---

## 2. Dev / Test Ortamı (`MainDasboard1/tests/` + `MainDasboard1/scripts/`)

**Amak:** Kod değişikliklerinin canlıya alınmadan önce doğrulanması.

**Konum:** Aynı `MainDasboard1/` klasörü içinde, `tests/` ve `scripts/` alt dizinlerinde.

**İçerik:**
- `tests/*.test.js` — Tüm test dosyaları (node:test ile çalıştırılır)
- `scripts/*.mjs` — Derleme, paylaşılabilir HTML, kılavuz PDF vb. bakım betikleri

**Test Komutları:**
| Komut | Açıklama |
|-------|----------|
| `npm run test:analysis` | Analiz ve veri testleri |
| `npm run test:security` | API güvenliği + kimlik şifreleme testleri |
| `npm run test:management` | Yönetim paneli testleri |
| `npm run test:desktop` | Masaüstü testleri |
| `npm run test:packaging` | Paketleme testleri |
| `npm run test:all` | Tüm testleri çalıştır (vite build + node --test) |
| `npm run check:secrets` | Gizli anahtar taraması |

**GitHub:** Aynı `MainDasboard1/` deposunun parçasıdır, pushedir.

---

## 3. Demo Ortamı (`MainDasboard1/repos/demo-training-panel/`)

**Amak:** Geliştirme aşamasında elde edilen demo. Ana projeye işlemeden önce test ve görselleştirme amacıyla kullanılır. **GitHub'a push edilmez.**

**Konum:** `C:\Users\abulut\OneDrive - ULUSLARARASI UYGUNLUK DEGERLENDİRME SERVİSİ A.Ş\MainDasboard1\repos\demo-training-panel\`

**İçerik:**
| Dosya/Klasör | Açıklama |
|-------------|----------|
| `index.html` | Demo arayüzü (aktivite yükleme, harita, AI Koç) |
| `js/activity-import.js` | GPX/TCX dosya çözücüsü (`derive-master`'dan) |
| `js/map-render.js` | Leaflet harita çizimi (`derive-master`'dan) |
| `js/coach-service.js` | Mock AI Koç servisi (`freellmapi-main`'den) |
| `js/app.js` | Demo uygulama kodu |
| `sample-data/sample.gpx` | Örnek koşu aktivitesi |
| `tests/activity-import.test.js` | Demo test dosyası (`superpowers-main` TDD prensibiyle) |
| `README.md` | Demo açıklaması |
| `_server.mjs` | Yerel HTTP sunucusu (port 3001) |

**Çalıştırma:**
```powershell
# Demo sunucusunu başlat
node repos/demo-training-panel/_server.mjs repos/demo-training-panel
# veya klasör içinde:
node _server.mjs .
```

**URL:** `http://127.0.0.1:3001/`

**GitHub:** Push edilmez. Sadece yerel test/demo amaçlıdır.

---

## 4. Kaynak Repo Klasörü (`MainDasboard1/repos/`)

**Amak:** Üçüncü taraf kaynak repoların kopyaları. Ana projeye ait değildir.

**İçerik:**
- `derive-master` — GPX/TCX/FIT/IGC aktivite çözücüsü + Leaflet harita
- `freellmapi-main` — LLM API proxy monorepo (OpenRouter, NVIDIA NIM, Kimi vb.)
- `superpowers-main` — Kod agent'ı TDD, test kalitesi şablonları
- `elevate-develop`, `guizang-sports-skill-main`, `running_page-master`, vb.
- `demo-training-panel/` — Bizim geliştirdiğimiz demo

**Not:** `AGENTS.md` dosyasında da belirtildiği gibi bu klasör Fitness Dashboard'a ait değildir; ayrı depolar olarak tutulur.

---

## 5. Ortam Özeti

| Ortam | Konum | Amak | GitHub'a Push | Port |
|-------|-------|------|---------------|------|
| **Main / Canlı** | `MainDasboard1/` | Üretim kodu | Evet | 3000 (Vite), 8787 (API) |
| **Dev / Test** | `MainDasboard1/tests/` | Kod doğrulama | Evet (tests kısmı) | — |
| **Demo** | `MainDasboard1/repos/demo-training-panel/` | Görselleştirme demo | Hayır | 3001 |

---

## 6. Çalışma Akışı

1. **Geliştirme:** Yeni özellik `MainDasboard1/src/` ve `MainDasboard1/tests/` altında yazılır.
2. **Demo Testi:** Özellik önce `repos/demo-training-panel/` demo ortamında görselleştirilir.
3. **Doğrulama:** `npm run test:all` ile tüm testler çalıştırılır.
4. **Canlı Alma:** Onay sonrası `MainDasboard1/` içindeki değişiklikler GitHub'a push edilir.
5. **Demo:** `repos/demo-training-panel/` sadece yerelde kalır, push edilmez.

---

**Son Güncelleme:** 2 Aralık 2026
