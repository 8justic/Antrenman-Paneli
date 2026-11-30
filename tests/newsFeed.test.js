import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import { createDashboardApp } from '../server/app.js'
import { createNewsFeedService, parseGoogleNewsFeed } from '../server/newsFeed.js'

const now = Date.parse('2026-11-18T12:00:00.000Z')

function rssItem({ title = 'Trail race announced', link = 'https://news.google.com/rss/articles/abc', date = 'Tue, 17 Nov 2026 10:00:00 GMT' } = {}) {
  return `<item><title>${title}</title><link>${link}</link><pubDate>${date}</pubDate><source>Running News</source></item>`
}

function response(xml) {
  return {
    ok: true,
    status: 200,
    headers: { get: () => String(Buffer.byteLength(xml, 'utf8')) },
    text: async () => xml,
  }
}

test('parseGoogleNewsFeed only returns valid HTTPS headlines from the last seven days', () => {
  const xml = `<rss><channel>
    ${rssItem()}
    ${rssItem({ title: 'Old story', link: 'https://news.google.com/old', date: 'Mon, 09 Nov 2026 10:00:00 GMT' })}
    ${rssItem({ title: 'Unsafe', link: 'http://example.com/story' })}
    ${rssItem({ title: 'No date', link: 'https://news.google.com/no-date', date: 'not a date' })}
  </channel></rss>`

  const items = parseGoogleNewsFeed(xml, { category: 'trail', locale: 'Türkiye', now })

  assert.equal(items.length, 1)
  assert.equal(items[0].title, 'Trail race announced')
  assert.equal(items[0].source, 'Running News')
  assert.equal(items[0].category, 'trail')
})

test('news headline filter removes unrelated sport, film and shopping noise', () => {
  const xml = `<rss><channel>
    ${rssItem({ title: 'Choi Mu-sung brings weighty presence to film', link: 'https://news.google.com/film' })}
    ${rssItem({ title: 'Trail Running Deals for Black Friday', link: 'https://news.google.com/deals' })}
    ${rssItem({ title: 'Salomon Prepares Its XT-6 and Trail Running Icons', link: 'https://news.google.com/product' })}
  </channel></rss>`

  assert.deepEqual(parseGoogleNewsFeed(xml, { category: 'trail', locale: 'Uluslararası', now }), [])
})

test('news headline filter excludes horse-racing coverage from road running results', () => {
  const xml = `<rss><channel>
    ${rssItem({ title: 'Horse racing marathon season opens', link: 'https://news.google.com/horse' })}
  </channel></rss>`

  assert.deepEqual(parseGoogleNewsFeed(xml, { category: 'road', locale: 'Uluslararası', now }), [])
})

test('news feed service caches for 24 hours and manual refresh bypasses the cache', async () => {
  let calls = 0
  let currentTime = now
  const getNews = createNewsFeedService({
    now: () => currentTime,
    fetchImpl: async () => {
      calls += 1
      return response(`<rss><channel>${rssItem({ link: `https://news.google.com/rss/articles/${calls}` })}</channel></rss>`)
    },
  })

  const first = await getNews()
  const cached = await getNews()
  assert.equal(calls, 4)
  assert.deepEqual(cached, first)

  const refreshed = await getNews({ refresh: true })
  assert.equal(calls, 8)
  assert.notDeepEqual(refreshed.items, first.items)

  currentTime += 24 * 60 * 60 * 1000
  await getNews()
  assert.equal(calls, 12)
})

test('news feed service reports all-source failure instead of returning empty success', async () => {
  const getNews = createNewsFeedService({
    now: () => now,
    fetchImpl: async () => ({ ok: false, status: 503 }),
  })

  await assert.rejects(getNews(), /Haber kaynaklarına ulaşılamadı/)
})

test('GET /api/news exposes cached content and accepts only explicit manual refresh', async t => {
  const received = []
  const app = createDashboardApp({
    credentialStore: { get: async () => null },
    fetchNews: async options => {
      received.push(options)
      return { items: [], fetchedAt: new Date(now).toISOString(), warnings: [] }
    },
  })
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => server.close(resolve)))
  const baseUrl = `http://127.0.0.1:${server.address().port}`

  const regular = await fetch(`${baseUrl}/api/news`)
  assert.equal(regular.status, 200)
  assert.deepEqual(received[0], { refresh: false })

  const refresh = await fetch(`${baseUrl}/api/news?refresh=1`)
  assert.equal(refresh.status, 200)
  assert.deepEqual(received[1], { refresh: true })

  const invalid = await fetch(`${baseUrl}/api/news?refresh=true`)
  assert.equal(invalid.status, 400)
  assert.equal(received.length, 2)
})
