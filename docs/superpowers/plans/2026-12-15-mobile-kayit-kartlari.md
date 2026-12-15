# Mobil Kayıt Kartları + Başlık/Sekme Sıkıştırma — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Etkinlikler / Fitness / Wellness kayıtlarını telefonda kart listesi olarak göstermek ve mobilde başlık + sekme çubuğunun kapladığı dikey alanı kısaltmak.

**Architecture:** `RecordTable` tek bileşeni üç sekmeyi de besliyor; bileşen `matchMedia('(max-width: 639px)')` sonucuna göre ya `<table>` (masaüstü, değişmez) ya da `<ul class="record-cards">` (mobil) basar — asla ikisi birden. Stil tarafında `record-*` sınıflarının hiç CSS'i yok; tamamı `design-tokens.css` tokenlarıyla ilk kez yazılır. Başlık ve sekme çubuğu mobilde tek satırda yatay kaydırılır, hiçbir buton/sekme gizlenmez.

**Tech Stack:** React 18 (JSX), düz CSS (token tabanlı), Playwright + `node:test` e2e, Vite dev sunucusu.

**Spec:** `Main/Canlı/docs/superpowers/specs/2026-12-15-mobile-kayit-kartlari-design.md`

## Global Constraints

- Renk, boyut, yazı ve boşluk değerleri yalnızca `src/design-tokens.css` tokenlarından gelir; bileşenlerde ve yeni CSS'te ham hex kullanılmaz.
- Kırılma noktası **640px**'tir (`max-width: 639px` / `max-width: 640px`), projenin mevcut mobil eşikleriyle aynı.
- Masaüstü (≥640px) görünümü ve tablo işaretlemesi birebir korunur.
- Hiçbir sütun silinmez, hiçbir içerik `overflow: hidden` ile kesilerek "düzeltılmaz".
- Değişiklik üç ortama da aynı içerikle kopyalanır: `Main/Canlı` → `Demo` ve `Dev`.
- Doğrulama komutları `Main/Canlı` çalışma klasöründen çalışır.
- **Depo notu (benim kararım):** depoda henüz hiç commit yok ve ~1400 dosya (`.exe` artefaktları dâhil) index'te bekliyor. Bu yüzden **`git add -A` ve çıplak `git commit` kullanılmaz**; her commit adımı `git commit --only <yollar>` ile yalnızca o görevin dosyalarını kaydeder. Kullanıcı farklı isterse bunu o değiştirir.
- e2e testleri için Vite dev sunucusu açık olmalı: `npm run dev` → `http://127.0.0.1:3000` (çalışan bir sunucu varsa yeniden başlatılmaz).

## Review Focus

Bu sınıflar spec'in varsaydığı ama kart düzeninin ilk kez karşılaştığı girdiler; hangisinin hangi görevde sabitlendiği o görevin içinde:

1. **Uzun/boşluksuz etkinlik adı** (30+ karakter, ör. `+8000 lumberjack curve pr4 Benim beyaz güvercinim.`) karttan taşmaz, satıra kırılır. → Görev 1.
2. **Eksik alan** (`average_heartrate` yok) kartta `—` görünür, `undefined`/`null` yazısı asla görünmez. → Görev 1.
3. **Sıfır kayıt / eşleşmeyen arama** kart modunda boş durum metnini basar, liste çökmez. → Görev 1.
4. **639 ↔ 640px arası yeniden boyutlanma** aynı anda hem tablo hem kart üretmez (çift DOM, çift `<details>`). → Görev 1.
5. **320px genişlik** (dar Android) kartlarda, sekme çubuğunda ve başlık eylemlerinde taşma yaratmaz. → Görev 2 ve 3.
6. **Ekran okuyucu**: kart alan etiketleri gerçek `<dt>` metnidir, `aria-hidden` değildir; `<details>` açma kapama klavyeyle çalışır. → Görev 1.

---

### Task 1: `RecordTable` kart modu

**Files:**
- Create: `src/components/useCompactLayout.js`
- Modify: `src/components/RecordTable.jsx` (mevcut 111 satır; `<div className="record-table-scroll">` bloğu 40-97)
- Modify: `src/App.css` (`.shoe-empty` bloğunun bittiği ~1097 satırından hemen sonra yeni bölüm ekle)
- Test: `tests/ui-e2e/responsive.test.mjs`

**Interfaces:**
- Consumes: `columns` prop'u — `{ key, label, render? }[]`; `renderDetails?`, `detailsLabel`, `detailsFullWidth`, `emptyMessage`; `formatRecordValue(value)` → `string` (null/undefined/`''` için `'—'` döner, `src/utils/dashboardView.js:24`).
- Produces: `useCompactLayout(query?: string): boolean` — `src/components/useCompactLayout.js` dosyasından **default export**. Varsayılan sorgu `'(max-width: 639px)'`. DOM'da `window` yoksa `false`.
  Mobilde üretilen işaret: `ul.record-cards` > `li.record-card` > `.record-card-title`, `.record-card-subtitle`, `dl.record-card-fields` > (div > `dt` + `dd`)`, `details.record-details`. Masaüstünde üretilen işaret değişmez: `.record-table-scroll > table`.

- [ ] **Step 1: Başarısız testi yaz** — `tests/ui-e2e/responsive.test.mjs` dosyasının sonuna ekle

```js
test('mobilde kayıt listesi kart olarak basılır, tablo basılmaz', async () => {
  const session = await createSession({ viewport: VIEWPORTS.mobil })
  try {
    await openDashboard(session.page)
    for (const label of ['Etkinlikler', 'Fitness', 'Wellness']) {
      await clickTab(session.page, label)
      await session.page.waitForSelector('.record-cards .record-card', { timeout: 20000 })
      assert.equal(await session.page.locator('.record-table table').count(), 0,
        `${label}: mobilde tablo render edilmemeli`)
      const overflow = await checkNoHorizontalOverflow(session.page, `mobil-${label}`)
      assert.ok(overflow.scrollWidth <= overflow.clientWidth + 4,
        `${label}: yatay taşma scroll=${overflow.scrollWidth} client=${overflow.clientWidth}`)
    }
  } finally { await session.close() }
})

test('masaüstünde tablo kalır, kart basılmaz', async () => {
  const session = await createSession({ viewport: VIEWPORTS.masaustu })
  try {
    await openDashboard(session.page)
    for (const label of ['Etkinlikler', 'Fitness', 'Wellness']) {
      await clickTab(session.page, label)
      await session.page.waitForSelector('.record-table table', { timeout: 20000 })
      assert.equal(await session.page.locator('.record-cards').count(), 0,
        `${label}: masaüstünde kart render edilmemeli`)
    }
  } finally { await session.close() }
})
```

- [ ] **Step 2: Testin başarısız olduğunu gör**

Run: `node --test tests/ui-e2e/responsive.test.mjs`
Expected: `mobilde kayıt listesi kart olarak basılır…` → FAIL, `.record-cards .record-card` seçicisi timeout alır.

- [ ] **Step 3: `useCompactLayout` hook'unu yaz** — `src/components/useCompactLayout.js`, default export, imza `useCompactLayout(query = '(max-width: 639px)'): boolean`

`useState` başlangıç değeri `typeof window === 'undefined'` ise `false`, değilse `window.matchMedia(query).matches`. `useEffect` içinde `change` dinleyicisi kurulur ve cleanup'ta kaldırılır. `matchMedia` desteklemeyen ortamda `false`.

- [ ] **Step 4: Kart dalını yaz** — `src/components/RecordTable.jsx`

Hook'u çağır: `const compact = useCompactLayout()`. `result.total` dalında `compact` ise mevcut `<div className="record-table-scroll">` yerine şu yapıyı bas (masaüstü dalı olduğu gibi kalır):

```
ul.record-cards
  li.record-card                 (key: `${key}-${index}`)
    div.record-card-title        → columns[0] değeri
    div.record-card-subtitle     → columns[1] değeri, columns.length > 1 ise
    dl.record-card-fields        → columns.slice(2), her biri <div><dt>{label}</dt><dd>{değer}</dd></div>
    details.record-details       → <summary>{detailsLabel}</summary> + detailContent
```

Alan değeri her iki dalda da ortak bir yardımcıyla hesaplanır:
`const cellValue = (column, record) => (column.render ? column.render(record) : formatRecordValue(record[column.key]))`
— `render` JSX dönebilir; ham değer asla doğrudan basılmaz (Review Focus #2). `detailContent` mevcut hâliyle yeniden kullanılır; `detailsFullWidth` mobil dalında yok sayılır.

- [ ] **Step 5: Kart ve tablo CSS'ini yaz** — `src/App.css`

Yeni bölümde şunlar olur (değerler yalnızca token): `.record-table-scroll { overflow-x: auto; min-width: 0; }` (masaüstü güvenlik ağı); `.record-search` alt etiketi + `input` için yüzey/kenarlık/`--radius-md`; `.record-pagination` esnek satır + `button`'lar; `.record-card` zemini `--color-bg-surface`, kenarlığı `--color-border-subtle`, `--radius-md`, iç boşluk `--space-3`, kartlar arası `--space-2`; `.record-card-title` `--font-size-base` + `--font-weight-semibold`, `.record-card-subtitle` `--text-secondary`; `.record-card-fields` iki satır aralıklı ızgara, `dt` `--font-size-xs` + `--text-tertiary`, `dd` `--font-size-sm`. **Review Focus #1 ve #5 için:** `.record-card-title, .record-card-subtitle, .record-card-fields dd { overflow-wrap: anywhere; }`. `.record-details summary` dokunma yüksekliği `min-height: 2.25rem`.

- [ ] **Step 6: Testin geçtiğini gör**

Run: `node --test tests/ui-e2e/responsive.test.mjs`
Expected: iki yeni test PASS; önceki testler bozulmamış.

- [ ] **Step 7: Review Focus girdilerini sabitle** — aynı test dosyasına ekle

```js
test('kart modu uzun ada, eksik alana ve boş sonuca dayanır', async () => {
  const session = await createSession({ viewport: VIEWPORTS.mobil })
  try {
    await openDashboard(session.page)
    await clickTab(session.page, 'Etkinlikler')
    await session.page.waitForSelector('.record-card', { timeout: 20000 })

    // Uzun ad satıra kırılmalı, kart genişliğini aşmamalı
    const widest = await session.page.evaluate(() => {
      const doc = document.documentElement
      return [...document.querySelectorAll('.record-card-title')]
        .map(el => Math.round(el.getBoundingClientRect().width - el.parentElement.getBoundingClientRect().width))
        .filter(delta => delta > 2).length
    })
    assert.equal(widest, 0, 'kart başlığı kapsayıcısından taşmamalı')

    // Eksik alan '—' olmalı, 'undefined' değil
    const body = await session.page.locator('.record-card').first().innerText()
    assert.ok(!/undefined|null/.test(body), `kartta undefined/null var: ${body.slice(0, 120)}`)

    // Arama eşleşmezse boş durum metni kalmalı
    await session.page.locator('.record-search input').fill('yok-boyle-bir-kayit')
    await session.page.waitForSelector('.empty-state', { timeout: 10000 })
    assert.equal(await session.page.locator('.record-card').count(), 0)
  } finally { await session.close() }
})

test('639 ve 640 px arasında yalnızca bir düzen render edilir', async () => {
  const session = await createSession({ viewport: { width: 640, height: 900 } })
  try {
    await openDashboard(session.page)
    await clickTab(session.page, 'Fitness')
    await session.page.waitForSelector('.record-table table', { timeout: 20000 })
    await session.page.setViewportSize({ width: 390, height: 844 })
    await session.page.waitForSelector('.record-cards .record-card', { timeout: 20000 })
    assert.equal(await session.page.locator('.record-table table').count(), 0)
    await session.page.setViewportSize({ width: 640, height: 900 })
    await session.page.waitForSelector('.record-table table', { timeout: 20000 })
    assert.equal(await session.page.locator('.record-cards').count(), 0)
  } finally { await session.close() }
})
```

- [ ] **Step 8: Erişilebilirliği sabitle (Review Focus #6)** — aynı test dosyasına ekle

```js
test('kart alan etiketleri gerçek metin, ayrıntılar klavyeyle açılır', async () => {
  const session = await createSession({ viewport: VIEWPORTS.mobil })
  try {
    await openDashboard(session.page)
    await clickTab(session.page, 'Etkinlikler')
    await session.page.waitForSelector('.record-card', { timeout: 20000 })

    const labels = await session.page.locator('.record-card').first()
      .locator('.record-card-fields dt').allInnerTexts()
    assert.ok(labels.length > 0, 'kartta alan etiketi yok')
    assert.ok(labels.every(text => text.trim().length > 0), 'kart etiketi boş')
    assert.equal(await session.page.locator('.record-card-fields dt[aria-hidden="true"]').count(), 0)

    const summary = session.page.locator('.record-card details summary').first()
    await summary.focus()
    await session.page.keyboard.press('Enter')
    assert.equal(await session.page.locator('.record-card details[open]').count(), 1,
      'ayrıntılar klavyeyle açılmadı')
  } finally { await session.close() }
})
```

- [ ] **Step 9: Tüm e2e dosyasını koş ve commit et**

Run: `node --test tests/ui-e2e/responsive.test.mjs`
Expected: PASS (9 test).

```bash
git commit --only src/components/useCompactLayout.js src/components/RecordTable.jsx src/App.css tests/ui-e2e/responsive.test.mjs -m "feat(mobile): kayit listesini mobilde kart olarak goster"
```

---

### Task 2: Mobilde başlık ve sekme çubuğunu sıkıştır

**Files:**
- Modify: `src/App.css` (`.tabs`/`.tab-group*` bloğu 842-898 ve `@media (max-width: 640px)` bloğu; `.header-actions` 108-113)
- Test: `tests/ui-e2e/responsive.test.mjs`

**Interfaces:**
- Consumes: mevcut `.dashboard-header > .header-actions`, `nav.tabs > .tab-group > .tab-group-label + .tab-group-items > .tab-btn` yapısı (`src/components/Dashboard.jsx:393`, `:449-468`) — işaret değişmez.
- Produces: mobilde her `.tab-group-items` tek satırda `scrollWidth > clientWidth` olabilen tek satırlık bir şerit; `.header-actions` tek satır.

- [ ] **Step 1: Başarısız testi yaz** — `tests/ui-e2e/responsive.test.mjs`

```js
test('mobilde her sekme grubu tek satıra, başlık eylemleri tek satıra iner', async () => {
  const session = await createSession({ viewport: VIEWPORTS.mobil })
  try {
    await openDashboard(session.page)
    const rows = await session.page.evaluate(() => {
      const lineCount = container => new Set(
        [...container.children].map(child => Math.round(child.getBoundingClientRect().top)),
      ).size
      return {
        tabGroups: [...document.querySelectorAll('.tab-group-items')].map(lineCount),
        headerLines: lineCount(document.querySelector('.header-actions')),
        tabsHeight: Math.round(document.querySelector('nav.tabs').getBoundingClientRect().height),
      }
    })
    assert.deepEqual(rows.tabGroups.filter(count => count > 1), [],
      `sekme grupları sarıyor: ${JSON.stringify(rows.tabGroups)}`)
    assert.ok(rows.headerLines <= 1, `başlık eylemleri ${rows.headerLines} satır`)
    assert.ok(rows.tabsHeight <= 170, `sekme çubuğu çok yüksek: ${rows.tabsHeight}px`)
  } finally { await session.close() }
})
```

- [ ] **Step 2: Testin başarısız olduğunu gör**

Run: `node --test tests/ui-e2e/responsive.test.mjs --test-name-pattern "tek satıra"`
Expected: FAIL — sekmeler sarıyor, `sekme çubuğu çok yüksek`.

- [ ] **Step 3: CSS'i değiştir** — `src/App.css` içindeki `@media (max-width: 640px)` sekme bloğunu genişlet

Bu eşik içinde: `.tab-group-items { flex-wrap: nowrap; overflow-x: auto; scroll-snap-type: x proximity; scrollbar-width: none; }`, çocuklarda `scroll-snap-align: start`; `.header-actions { flex-wrap: nowrap; overflow-x: auto; }`; `.tab-group` `min-width: 0` ve `.tab-btn { flex: 0 0 auto }`. Yan kaydırma çubuğu görünmez ama erişilebilirlik için `.tab-btn` klavye ile odağa alındığında şerit kayar (`scroll-snap` bunu kendisi yapar). Ham piksel/hex değeri yazılmaz.

- [ ] **Step 4: 320px'te de sığdığını doğrula** — aynı teste ekle veya ayrı test

```js
test('320px genişlikte sekme çubuğu ve başlık taşmaz', async () => {
  const session = await createSession({ viewport: { width: 320, height: 700 } })
  try {
    await openDashboard(session.page)
    const overflow = await checkNoHorizontalOverflow(session.page, '320')
    assert.ok(overflow.scrollWidth <= overflow.clientWidth + 4,
      `320px yatay taşma: scroll=${overflow.scrollWidth} client=${overflow.clientWidth}`)
  } finally { await session.close() }
})
```

- [ ] **Step 5: Testin geçtiğini gör**

Run: `node --test tests/ui-e2e/responsive.test.mjs` → Expected: PASS (tüm testler).

- [ ] **Step 6: Ekran görüntüsü al ve commit et**

Run: `node scripts/maintenance/responsive-audit.mjs` → Expected: `[mobil]` satırlarında sekme çubuğu yüksekliği düşmüş, `TAŞMA` etiketi yok.

```bash
git commit --only src/App.css tests/ui-e2e/responsive.test.mjs -m "fix(mobile): baslik ve sekme cubugunu tek satira sikistir"
```

---

### Task 3: Kalan taşma ve kırpılma noktaları + tam sekme kapsaması

**Files:**
- Modify: `src/App.css` (`.watch-signal-note` 2339; Task 1'de eklenen `.record-details` bloğu)
- Modify: `src/components/ActivityHeatmap.css` (`.heatmap-week-date-range` 321)
- Modify: `scripts/maintenance/responsive-audit.mjs` (`TABS` dizisi — `AI Koç` eksik, 13 sekme var)
- Test: `tests/ui-e2e/responsive.test.mjs`

**Interfaces:**
- Consumes: yalnızca mevcut sınıflar.
- Produces: 14 sekmenin tamamının 390px ve 820px'te taşma testine ve denetim betiğine dâhil olduğu tek liste (`ALL_TABS` / `TABS`).

- [ ] **Step 1: 14 sekmenin tamamını kapsayan taşma testini yaz** — mevcut `mobil görünümde tüm sekmeler erişilebilir…` testinde `labels` dizisini `ALL_TABS` adıyla dosya üstüne taşı ve tüm sekmeleri kapsayacak şekilde genişlet; `scripts/maintenance/responsive-audit.mjs` içindeki `TABS` dizisine `AI Koç` ekle

```js
const ALL_TABS = ['Özet', 'AI Koç', 'Isı Haritası', 'Yarış Tahminleri', 'Akıllı Saat',
  'Dağılım', 'Etkinlikler', 'Ayakkabılar', 'Fitness', 'Wellness',
  'Yerel Dosyalar', 'Haberler', 'Takvim', 'Hava durumu']
```

Aynı gövdeyi 820px'lik bir oturum için de yinele (ikinci bir `test(...)` bloğu, `VIEWPORTS.tablet`).

- [ ] **Step 2: Başarısız olduğunu gör**

Run: `node --test tests/ui-e2e/responsive.test.mjs --test-name-pattern "tüm sekmeler"`
Expected: FAIL — ölçülmüş taşma: `Akıllı Saat` 390px'te `p.watch-signal-note` nedeniyle 393/390. `AI Koç` daha önce hiç ölçülmedi; bu test onun durumunu ilk kez ortaya çıkarır ve çıkan taşma bu görevde aynı yöntemle (kırpma değil, `overflow-wrap` / `min-width: 0`) giderilir.

- [ ] **Step 3: Üç düzeltmeyi yap**

`.watch-signal-note` → `overflow-wrap: anywhere; min-width: 0;` ekle. `.record-details dd` → `overflow-wrap: anywhere;` ekle (Task 1'deki blokla birleştir). `.heatmap-week-date-range` → küçültülmüş eşikte `white-space: normal` (veya `overflow-wrap: anywhere`) ile 6px taşmayı kaldır. Yalnızca bu üç seçiciye dokun; başka boyut değişikliği yapma.

- [ ] **Step 4: Testin geçtiğini gör**

Run: `node --test tests/ui-e2e/responsive.test.mjs` → Expected: PASS, iki oturumda da 14 sekme temiz.

- [ ] **Step 5: Denetimi yeniden koş ve commit et**

Run: `node scripts/maintenance/responsive-audit.mjs` → Expected: hiçbir satırda `TAŞMA` yok; `kırpılan:` satırları yalnızca bilinmeyen/ihmal edilebilir olanlar (yoksa daha iyi).

```bash
git commit --only src/App.css src/components/ActivityHeatmap.css scripts/maintenance/responsive-audit.mjs tests/ui-e2e/responsive.test.mjs -m "fix(mobile): kalan yatay tasma ve kirpilma noktalarini gider"
```

---

### Task 4: Demo ve Dev'e yayılım + tam doğrulama

**Files:**
- Modify: `Demo/` ve `Dev/` — aynı altı dosyanın kopyaları
- Test: üç ortamda `npm run test:all`

**Interfaces:**
- Consumes: Task 1-3'ün `Main/Canlı` içindeki nihai dosyaları.
- Produces: üç ortamda baytsal olarak aynı `useCompactLayout.js`, `RecordTable.jsx`, `App.css`, `ActivityHeatmap.css`, `responsive.test.mjs`, `responsive-audit.mjs`.

- [ ] **Step 1: Dosyaları kopyala** — `MainDasboard1` kökünden

```powershell
foreach ($env in @('Demo','Dev')) {
  Copy-Item -Force "Main\Canlı\src\components\useCompactLayout.js"        "$env\src\components\"
  Copy-Item -Force "Main\Canlı\src\components\RecordTable.jsx"            "$env\src\components\"
  Copy-Item -Force "Main\Canlı\src\components\ActivityHeatmap.css"        "$env\src\components\"
  Copy-Item -Force "Main\Canlı\src\App.css"                              "$env\src\"
  Copy-Item -Force "Main\Canlı\tests\ui-e2e\responsive.test.mjs"          "$env\tests\ui-e2e\"
  Copy-Item -Force "Main\Canlı\scripts\maintenance\responsive-audit.mjs"  "$env\scripts\maintenance\"
}
```

- [ ] **Step 2: Baytsal eşitliği doğrula**

Run: `Get-FileHash Main\Canlı\src\App.css, Demo\src\App.css, Dev\src\App.css -Algorithm SHA256`
Expected: üç `Hash` değeri aynı. Kalan beş dosya için de yinele (`RecordTable.jsx`, `useCompactLayout.js`, `ActivityHeatmap.css`, `responsive.test.mjs`, `responsive-audit.mjs`).

- [ ] **Step 3: Üç ortamda test setini koş**

Run (her ortamda): `npm run test:all`
Expected: `Main/Canlı` ve `Demo` → `fail 0`; `Dev` `node_modules` olmadığı için `vite build`'te kırılır, bu ortamda `node --test tests/<dosya>` ile birim testlerini koş (bilinen, önceden var olan durum).

- [ ] **Step 4: Demo'da mobil görünümü doğrula**

Run: Demo klasöründe `npm run dev` + `node --test tests/ui-e2e/responsive.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit et**

```bash
git commit --only Demo/src/components/useCompactLayout.js Demo/src/components/RecordTable.jsx Demo/src/App.css Demo/src/components/ActivityHeatmap.css Demo/tests/ui-e2e/responsive.test.mjs Demo/scripts/maintenance/responsive-audit.mjs Dev/src/components/useCompactLayout.js Dev/src/components/RecordTable.jsx Dev/src/App.css Dev/src/components/ActivityHeatmap.css Dev/tests/ui-e2e/responsive.test.mjs Dev/scripts/maintenance/responsive-audit.mjs -m "chore(sync): mobil kayit kartlarini Demo ve Dev ortamlarina yay"
```
