import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createDashboardApp } from '../server/app.js'
import { createRunRepeatService, parseRunRepeatShoePage, slugifyShoeName } from '../server/runRepeat.js'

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
