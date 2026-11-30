import { XMLParser } from 'fast-xml-parser'

const DAY_MS = 24 * 60 * 60 * 1000
const CACHE_TTL_MS = DAY_MS
const MAX_FEED_BYTES = 512 * 1024
const MAX_ITEMS_PER_CATEGORY = 15
const parser = new XMLParser({ ignoreAttributes: false, parseTagValue: false })

const feeds = [
  {
    id: 'road-tr',
    category: 'road',
    locale: 'Türkiye',
    query: '("yol koşusu" OR maraton OR "yarı maraton" OR "koşu yarışı") -"at yarışı" -atçılık -hipodrom -jokey -karate -futbol',
    hl: 'tr',
    gl: 'TR',
    ceid: 'TR:tr',
  },
  {
    id: 'trail-tr',
    category: 'trail',
    locale: 'Türkiye',
    query: '("patika koşusu" OR "trail running" OR "ultra trail" OR ultramaraton) -fashion -deals -gear -shoes -sponsored',
    hl: 'tr',
    gl: 'TR',
    ceid: 'TR:tr',
  },
  {
    id: 'road-intl',
    category: 'road',
    locale: 'Uluslararası',
    query: '("road running" OR "road race" OR marathon OR "half marathon") -horse -football -soccer -film -fashion -deals -gear -shoes',
    hl: 'en-US',
    gl: 'US',
    ceid: 'US:en',
  },
  {
    id: 'trail-intl',
    category: 'trail',
    locale: 'Uluslararası',
    query: '("trail running" OR ultrarunning OR "ultra trail" OR "mountain running") -horse -fashion -deals -gear -shoes -sponsored',
    hl: 'en-US',
    gl: 'US',
    ceid: 'US:en',
  },
]

function asText(value) {
  if (typeof value === 'string') return value
  if (value && typeof value === 'object' && typeof value['#text'] === 'string') return value['#text']
  return ''
}

function isRelevantHeadline(title, category) {
  const noise = /\b(?:horse(?:s| racing)?|karate|football|soccer|basketball|cricket|film|movie|fashion|deals?|sale|shop|shopping|gear|shoes|apparel|sponsored|coupon|black friday)\b|at yarışı|hipodrom|atçılık/i
  const sportswearBrand = /\b(?:salomon|nike|adidas|asics|hoka|new balance|saucony|on running)\b/i
  const promotion = /\b(?:prepares|launch(?:es)?|reveals|unveils|collection|collaboration|product|model)\b/i
  if (noise.test(title) || (sportswearBrand.test(title) && promotion.test(title))) return false

  const terms = category === 'trail'
    ? /\b(?:trail|ultra(?:running|runner|marathon)?|mountain running)\b|patika|ultramaraton/i
    : /\b(?:run(?:ning|ner|ners)?|marathon|half[- ]?marathon|road race|track[- ]and[- ]field|athletics|5k|10k|cross[- ]country)\b|koşu|maraton|kros/i
  return terms.test(title)
}

function getFeedUrl(feed) {
  const url = new URL('https://news.google.com/rss/search')
  url.searchParams.set('q', feed.query)
  url.searchParams.set('hl', feed.hl)
  url.searchParams.set('gl', feed.gl)
  url.searchParams.set('ceid', feed.ceid)
  return url
}

export function parseGoogleNewsFeed(xml, { category, locale, now = Date.now() } = {}) {
  const parsed = parser.parse(xml)
  const rawItems = parsed?.rss?.channel?.item
  const entries = Array.isArray(rawItems) ? rawItems : rawItems ? [rawItems] : []
  const earliest = now - 7 * DAY_MS

  return entries.flatMap(item => {
    const title = asText(item.title).replace(/<[^>]*>/g, '').trim()
    const link = asText(item.link).trim()
    const publishedAt = Date.parse(asText(item.pubDate))
    let parsedLink

    try {
      parsedLink = new URL(link)
    } catch {
      return []
    }

    if (
      !title ||
      !isRelevantHeadline(title, category) ||
      parsedLink.protocol !== 'https:' ||
      !Number.isFinite(publishedAt) ||
      publishedAt < earliest ||
      publishedAt > now + 10 * 60 * 1000
    ) return []

    return [{
      title,
      url: parsedLink.href,
      source: asText(item.source).trim() || 'Kaynak belirtilmemiş',
      publishedAt: new Date(publishedAt).toISOString(),
      category,
      locale,
    }]
  })
}

async function loadFeed(feed, fetchImpl, now) {
  const response = await fetchImpl(getFeedUrl(feed), {
    headers: { Accept: 'application/rss+xml, application/xml, text/xml' },
    signal: AbortSignal.timeout(10000),
  })
  if (!response.ok) throw new Error(`Haber akışı HTTP ${response.status}.`)

  const contentLength = Number(response.headers?.get?.('content-length') || 0)
  if (contentLength > MAX_FEED_BYTES) throw new Error('Haber akışı boyut sınırını aştı.')

  const xml = await response.text()
  if (Buffer.byteLength(xml, 'utf8') > MAX_FEED_BYTES) throw new Error('Haber akışı boyut sınırını aştı.')
  return parseGoogleNewsFeed(xml, { category: feed.category, locale: feed.locale, now })
}

function copyPayload(payload) {
  return { ...payload, items: payload.items.map(item => ({ ...item })), warnings: [...payload.warnings] }
}

export function createNewsFeedService({ fetchImpl = globalThis.fetch, now = Date.now } = {}) {
  let cached = null

  return async function getNews({ refresh = false } = {}) {
    const currentTime = now()
    if (!refresh && cached && currentTime < cached.expiresAt) return copyPayload(cached.payload)
    if (typeof fetchImpl !== 'function') throw new Error('Haber akışı için fetch desteği gerekli.')

    const results = await Promise.all(feeds.map(async feed => {
      try {
        return { items: await loadFeed(feed, fetchImpl, currentTime), failed: false }
      } catch {
        return { items: [], failed: true, feedId: feed.id }
      }
    }))

    const failures = results.filter(result => result.failed).map(result => result.feedId)
    const items = results.flatMap(result => result.items)
    if (items.length === 0 && failures.length === feeds.length) {
      throw new Error('Haber kaynaklarına ulaşılamadı. İnternet bağlantınızı kontrol edip yeniden deneyin.')
    }

    const uniqueItems = [...new Map(items.map(item => [item.url, item])).values()]
      .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    const byCategory = ['road', 'trail'].flatMap(category =>
      uniqueItems.filter(item => item.category === category).slice(0, MAX_ITEMS_PER_CATEGORY)
    )
    const payload = {
      items: byCategory,
      fetchedAt: new Date(currentTime).toISOString(),
      warnings: failures.length
        ? [`Bazı haber akışları alınamadı: ${failures.join(', ')}.`]
        : [],
    }

    cached = { payload, expiresAt: currentTime + CACHE_TTL_MS }
    return copyPayload(payload)
  }
}

export const getRunningNews = createNewsFeedService()
