import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createDashboardApp } from '../server/app.js'
import { createRunRepeatService, isRunRepeatNameMatch, parseRunRepeatShoePage, slugifyShoeName } from '../server/runRepeat.js'

const SHOE_PAGE_HTML = `<!doctype html>
<html><head>
<title>Cut in half: Nike Pegasus 41 Review | RunRepeat</title>
<meta property="og:title" content="Cut in half: Nike Pegasus 41 Review">
<meta property="og:image" content="https://cdn.runrepeat.com/storage/gallery/product_primary/40390/nike-pegasus-41-21635997-720.jpg">
<meta property="og:url" content="https://runrepeat.com/nike-pegasus-41">
<meta property="og:description" content="Nike Pegasus 41 review: a standout daily trainer.">
<script type="application/ld+json">
{"@context":"https://schema.org","@type":"WebPage","name":"Cut in half: Nike Pegasus 41 Review","description":"WebPage ozet metni."}
</script>
<script type="application/ld+json">
{"@context":"http://schema.org","@type":"Product","name":"Nike Pegasus 41","brand":{"@type":"Brand","name":"Nike"},"image":["https://cdn.runrepeat.com/storage/gallery/product_primary/40390/nike-pegasus-41-21635997-main.jpg"],"description":"Nike Pegasus 41 review: Nike's updates can be unpredictable, but we can confidently say that the Pegasus 41 is a standout for heel strikers."}
</script>
</head><body>
<div class="score__value" data-v-8262f4c7>85</div>
<div class="score__label" data-v-8262f4c7>Great</div>
</body></html>`

const SEARCH_HTML = `<html><body>
<a href="/catalog/running-shoes">Koşu</a>
<a href="/nike-pegasus-41">Nike Pegasus 41</a>
<a href="/nike-pegasus-41-gtx">GTX</a>
<a href="/footwear-testing-services">Servis</a>
</body></html>`

const BOSTON_SEARCH_HTML = `<html><body>
<a href="/adidas-adizero-boston-12">adidas Adizero Boston 12</a>
<a href="/adidas-adizero-boston-11">adidas Adizero Boston 11</a>
<a href="/adidas-adizero-boston-12-gtx">adidas Adizero Boston 12 GTX</a>
<a href="/guides">Rehberler</a>
</body></html>`

const TERREX_SEARCH_HTML = `<html><body>
<a href="/adidas-terrex-speed-ultra">adidas Terrex Speed Ultra</a>
<a href="/adidas-terrex-agravic-speed">adidas Terrex Agravic Speed</a>
<a href="/adidas-terrex-agravic-speed-ultra-2">adidas Terrex Agravic Speed Ultra 2</a>
</body></html>`

function shoePageHtml(name, imagePath, score) {
  return `<!doctype html>
<html><head>
<title>Cut in half: ${name} Review | RunRepeat</title>
<meta property="og:title" content="Cut in half: ${name} Review">
<meta property="og:image" content="https://cdn.runrepeat.com/storage/gallery/${imagePath}">
<meta property="og:url" content="https://runrepeat.com/${slugifyShoeName(name)}">
<meta property="og:description" content="${name} review: test sonucu.">
<script type="application/ld+json">
{"@context":"http://schema.org","@type":"Product","name":"${name}","image":["https://cdn.runrepeat.com/storage/gallery/${imagePath}"],"description":"${name} review: test sonucu."}
</script>
</head><body>
<div class="score__value">${score}</div>
<div class="score__label">Great</div>
</body></html>`
}

const BOSTON_PAGE_HTML = shoePageHtml('adidas Adizero Boston 12', 'adidas-adizero-boston-12-main.jpg', 86)
const TERREX_ULTRA_PAGE_HTML = shoePageHtml('adidas Terrex Speed Ultra', 'adidas-terrex-speed-ultra-main.jpg', 81)

function htmlResponse(body, { status = 200, url = '' } = {}) {
  return new Response(body, { status, headers: { 'content-type': 'text/html' } })
}

test('slugifyShoeName builds RunRepeat slugs from Strava gear names', () => {
  assert.equal(slugifyShoeName('Nike Pegasus 41'), 'nike-pegasus-41')
  assert.equal(slugifyShoeName('Hoka Speedgoat 6'), 'hoka-speedgoat-6')
  assert.equal(slugifyShoeName("Men's Brooks Ghost 16 GTX"), 'brooks-ghost-16-gtx')
  assert.equal(slugifyShoeName('ASICS Gel-Kayano 31 (UK 10)'), 'asics-gel-kayano-31')
  assert.equal(slugifyShoeName('  Saucony   Triumph  22 '), 'saucony-triumph-22')
})

test('parseRunRepeatShoePage extracts photo, summary and expert score', () => {
  const info = parseRunRepeatShoePage(SHOE_PAGE_HTML, 'https://runrepeat.com/nike-pegasus-41')
  assert.equal(info.name, 'Nike Pegasus 41')
  assert.equal(info.url, 'https://runrepeat.com/nike-pegasus-41')
  assert.equal(info.imageUrl, 'https://cdn.runrepeat.com/storage/gallery/product_primary/40390/nike-pegasus-41-21635997-main.jpg')
  assert.ok(info.description.startsWith("Nike Pegasus 41 review: Nike's updates"))
  assert.equal(info.score, 85)
  assert.equal(info.scoreLabel, 'Great')
})

test('parseRunRepeatShoePage returns null when photo or name is missing', () => {
  assert.equal(parseRunRepeatShoePage('<html><head><title>x</title></head></html>', 'https://runrepeat.com/x'), null)
})

test('RunRepeat name matching tolerates personal gear labels and tech-name prefixes', () => {
  assert.equal(
    isRunRepeatNameMatch('adidas Adizero Boston 12', 'Adidas Boston 12 Gray My Super Hero'),
    true,
    'personal labels after the model must not block the match',
  )
  assert.equal(
    isRunRepeatNameMatch('New Balance FuelCell Rebel v5', 'New Balance rebel v5 Pamuk tabanlım'),
    true,
    'tech-name words before the model and "v5" tokenization must not block the match',
  )
  assert.equal(
    isRunRepeatNameMatch('adidas Terrex Speed Ultra', 'Adidas Terrex Speed Ultra Prenses Mononoke'),
    true,
    'trailing personal labels must not block an exact variant match',
  )
  assert.equal(
    isRunRepeatNameMatch('Nike Pegasus 41', 'Pegasus 41'),
    true,
    'a gear name without the brand must still match',
  )
})

test('RunRepeat name matching rejects a different model or variant', () => {
  assert.equal(
    isRunRepeatNameMatch('adidas Terrex Speed Ultra', 'Adidas Terrex Speed'),
    false,
    'the shorter gear name must not inherit the Ultra review',
  )
  assert.equal(
    isRunRepeatNameMatch('adidas Adizero Boston 11', 'Adidas Boston 12 Gray My Super Hero'),
    false,
    'a different model number is a different shoe',
  )
  assert.equal(
    isRunRepeatNameMatch('Nike Pegasus 41 GTX', 'Nike Pegasus 41'),
    false,
    'a variant suffix missing from the gear name must not match',
  )
  assert.equal(
    isRunRepeatNameMatch('adidas Terrex Agravic Speed', 'Adidas Terrex Speed'),
    false,
    'a different model line must not match',
  )
})

test('service trims personal gear labels before searching RunRepeat', async () => {
  const requested = []
  const fetchImpl = async url => {
    requested.push(url)
    if (url === 'https://runrepeat.com/adidas-boston-12-gray-my-super-hero') {
      return htmlResponse('not found', { status: 404, url })
    }
    if (url.startsWith('https://runrepeat.com/search?q=')) {
      const query = decodeURIComponent(url.split('q=')[1]).replaceAll('+', ' ')
      return htmlResponse(query === 'adidas boston 12' ? BOSTON_SEARCH_HTML : '<html></html>', { url })
    }
    if (url === 'https://runrepeat.com/adidas-adizero-boston-12') {
      return htmlResponse(BOSTON_PAGE_HTML, { url })
    }
    return htmlResponse('not found', { status: 404, url })
  }

  const info = await createRunRepeatService({ fetchImpl })('Adidas Boston 12 Gray My  Super Hero')
  assert.equal(info.name, 'adidas Adizero Boston 12')
  assert.equal(info.url, 'https://runrepeat.com/adidas-adizero-boston-12')
  assert.equal(info.imageUrl, 'https://cdn.runrepeat.com/storage/gallery/adidas-adizero-boston-12-main.jpg')
  assert.equal(info.score, 86)
  assert.ok(
    requested.some(url => url === 'https://runrepeat.com/adidas-adizero-boston-12'),
    'the matched product page must be fetched',
  )
})

test('service does not attach a variant review when the gear model is shorter', async () => {
  const requested = []
  const fetchImpl = async url => {
    requested.push(url)
    if (url === 'https://runrepeat.com/adidas-terrex-speed') {
      // RunRepeat redirects this non-product slug to a catalog page.
      return htmlResponse('<html><head><title>adidas running shoes</title></head></html>', { url })
    }
    if (url.startsWith('https://runrepeat.com/search?q=')) {
      return htmlResponse(TERREX_SEARCH_HTML, { url })
    }
    return htmlResponse(TERREX_ULTRA_PAGE_HTML, { url })
  }

  const info = await createRunRepeatService({ fetchImpl })('Adidas Terrex Speed')
  assert.equal(info, null)
  assert.equal(
    requested.some(url => url === 'https://runrepeat.com/adidas-terrex-speed-ultra'),
    false,
    'the Ultra page must not be used for the shorter model',
  )
})

test('service picks the exact variant when several RunRepeat models overlap', async () => {
  const fetchImpl = async url => {
    if (url === 'https://runrepeat.com/adidas-terrex-speed-ultra-prenses-mononoke') {
      return htmlResponse('not found', { status: 404, url })
    }
    if (url.startsWith('https://runrepeat.com/search?q=')) {
      return htmlResponse(TERREX_SEARCH_HTML, { url })
    }
    if (url === 'https://runrepeat.com/adidas-terrex-speed-ultra') {
      return htmlResponse(TERREX_ULTRA_PAGE_HTML, { url })
    }
    return htmlResponse('not found', { status: 404, url })
  }

  const info = await createRunRepeatService({ fetchImpl })('Adidas Terrex Speed Ultra Prenses Mononoke')
  assert.equal(info.name, 'adidas Terrex Speed Ultra')
  assert.equal(info.url, 'https://runrepeat.com/adidas-terrex-speed-ultra')
})

test('service finds the shoe by direct slug and caches the result', async () => {
  let calls = 0
  const fetchImpl = async url => {
    calls += 1
    assert.equal(url, 'https://runrepeat.com/nike-pegasus-41')
    return htmlResponse(SHOE_PAGE_HTML, { url })
  }
  const getInfo = createRunRepeatService({ fetchImpl })
  const first = await getInfo('Nike Pegasus 41')
  assert.equal(first.name, 'Nike Pegasus 41')
  assert.equal(first.score, 85)
  const second = await getInfo('Nike Pegasus 41')
  assert.deepEqual(second, first)
  assert.equal(calls, 1, 'second lookup must come from the cache')
})

test('service falls back to RunRepeat search when the direct slug is missing', async () => {
  let shoePageCalls = 0
  const fetchImpl = async url => {
    if (url === 'https://runrepeat.com/nike-pegasus-41') {
      shoePageCalls += 1
      // Direct slug denemesi 404, arama sonrasi gelen sayfa istegi 200 doner.
      return shoePageCalls === 1
        ? htmlResponse('not found', { status: 404, url })
        : htmlResponse(SHOE_PAGE_HTML, { url })
    }
    if (url.startsWith('https://runrepeat.com/search?q=')) return htmlResponse(SEARCH_HTML, { url })
    return htmlResponse(SHOE_PAGE_HTML, { url })
  }
  const getInfo = createRunRepeatService({ fetchImpl })
  const info = await getInfo('Nike Pegasus 41')
  assert.equal(info.name, 'Nike Pegasus 41')
  assert.equal(info.url, 'https://runrepeat.com/nike-pegasus-41')
})

test('service returns null when no matching review exists', async () => {
  const fetchImpl = async url => htmlResponse(url.includes('/search') ? '<html></html>' : 'not found', { status: url.includes('/search') ? 200 : 404, url })
  const getInfo = createRunRepeatService({ fetchImpl })
  assert.equal(await getInfo('Bilinmeyen Marka Model X9'), null)
})

test('service converts upstream failures into a generic error', async () => {
  const fetchImpl = async () => { throw new Error('socket hang up') }
  const getInfo = createRunRepeatService({ fetchImpl })
  await assert.rejects(() => getInfo('Nike Pegasus 41'), /RunRepeat incelemesine ulaşılamadı/)
})

// ----- Route entegrasyon testleri -----

async function startApp(t, fetchRunRepeat) {
  const app = createDashboardApp({
    credentialStore: { get: async () => null },
    fetchRunRepeat,
  })
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => server.close(resolve)))
  return `http://127.0.0.1:${server.address().port}`
}

test('GET /api/shoes/runrepeat returns the review info for a shoe name', async t => {
  const received = []
  const baseUrl = await startApp(t, async name => {
    received.push(name)
    return {
      name: 'Nike Pegasus 41',
      url: 'https://runrepeat.com/nike-pegasus-41',
      imageUrl: 'https://cdn.runrepeat.com/x.jpg',
      description: 'Standout daily trainer.',
      score: 85,
      scoreLabel: 'Great',
    }
  })

  const response = await fetch(`${baseUrl}/api/shoes/runrepeat?name=${encodeURIComponent('Nike Pegasus 41')}`)
  assert.equal(response.status, 200)
  const body = await response.json()
  assert.equal(body.found, true)
  assert.equal(body.score, 85)
  assert.equal(body.imageUrl, 'https://cdn.runrepeat.com/x.jpg')
  assert.deepEqual(received, ['Nike Pegasus 41'])
})

test('GET /api/shoes/runrepeat reports found:false and rejects empty names', async t => {
  const baseUrl = await startApp(t, async () => null)
  const missing = await fetch(`${baseUrl}/api/shoes/runrepeat?name=Unknown%20Shoe`)
  assert.equal(missing.status, 200)
  assert.deepEqual(await missing.json(), { found: false })

  const empty = await fetch(`${baseUrl}/api/shoes/runrepeat`)
  assert.equal(empty.status, 400)
})

test('GET /api/shoes/runrepeat hides upstream details behind a generic 502', async t => {
  const baseUrl = await startApp(t, async () => { throw new Error('RunRepeat HTTP 503 from upstream secret detail') })
  const response = await fetch(`${baseUrl}/api/shoes/runrepeat?name=Nike%20Pegasus%2041`)
  assert.equal(response.status, 502)
  const body = await response.json()
  assert.equal(body.error.includes('secret detail'), false)
})
