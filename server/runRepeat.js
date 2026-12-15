/**
 * RunRepeat ayakkabı incelemesi servisi.
 *
 * Strava ekipman adından ("Nike Pegasus 41") RunRepeat sayfasını bulur ve
 * yalnızca panelin göstereceği alanları döndürür: ürün adı, fotoğraf,
 * inceleme bağlantısı, kısa özet ve uzman puanı. Tüm istekler sunucudan
 * yapılır; sonuçlar bir süre önbelleğe alınır.
 */

const DEFAULT_BASE_URL = 'https://runrepeat.com'
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AntrenmanPaneli/1.2.5'
const DESCRIPTION_MAX_CHARS = 320

const NON_SHOE_PATHS = new Set([
  'footwear-testing-services',
  'media-enquiries',
  'partnerships',
  'about',
  'contact',
  'privacy',
  'terms',
  'labs',
  'methodology',
])

const TURKISH_CHARACTERS = {
  'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u',
  'Ç': 'c', 'Ğ': 'g', 'İ': 'i', 'Ö': 'o', 'Ş': 's', 'Ü': 'u',
}

const GENDER_TOKENS = new Set(['mens', 'womens', 'men', 'women', 'erkek', 'kadin', 'kadinlar', 'erkekler'])

/** "Nike Pegasus 41" -> "nike-pegasus-41"; parantez içini ve cinsiyet bilgisini atar. */
export function slugifyShoeName(name) {
  const normalized = String(name || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/&/g, ' and ')
    .replace(/['’]/g, '')
    .split('')
    .map(char => TURKISH_CHARACTERS[char] || char)
    .join('')
    .toLowerCase()
  const tokens = normalized
    .split(/[^a-z0-9]+/)
    .filter(token => token && !GENDER_TOKENS.has(token))
  return tokens.join('-')
}

function decodeHtmlEntities(value) {
  return String(value || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&hellip;/g, '…')
    .replace(/&rsquo;|&lsquo;/g, "'")
    .replace(/&ldquo;/g, '"')
    .replace(/&rdquo;/g, '"')
    .replace(/&middot;/g, '·')
    .replace(/&#(\d+);/g, (_match, code) => String.fromCharCode(Number(code)))
}

function cleanText(value, maxChars) {
  const text = decodeHtmlEntities(value).replace(/\s+/g, ' ').trim()
  if (!maxChars || text.length <= maxChars) return text
  const cut = text.slice(0, maxChars)
  const lastSpace = cut.lastIndexOf(' ')
  return `${(lastSpace > maxChars * 0.6 ? cut.slice(0, lastSpace) : cut).trim()}…`
}

function readMetaContent(html, key) {
  const tagPattern = /<meta\b[^>]*>/gi
  for (const match of html.matchAll(tagPattern)) {
    const tag = match[0]
    const propertyMatch = tag.match(/\b(?:property|name)\s*=\s*["']([^"']+)["']/i)
    if (!propertyMatch || propertyMatch[1].toLowerCase() !== key.toLowerCase()) continue
    const contentMatch = tag.match(/\bcontent\s*=\s*["']([^"']*)["']/i)
    if (contentMatch) return decodeHtmlEntities(contentMatch[1])
  }
  return ''
}

function readJsonLdBlocks(html) {
  const blocks = []
  const pattern = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  for (const match of html.matchAll(pattern)) {
    try {
      blocks.push(JSON.parse(match[1]))
    } catch {
      // Ignore malformed structured-data blocks.
    }
  }
  return blocks
}

function readExpertScore(html) {
  const scoreMatch = html.match(/score__value[^>]*>\s*(\d{1,3})\s*</i)
  if (!scoreMatch) return { score: null, scoreLabel: null }
  const score = Number(scoreMatch[1])
  const labelMatch = html.match(/score__label[^>]*>\s*([^<]{2,30})\s*</i)
  return {
    score: Number.isInteger(score) && score >= 0 && score <= 100 ? score : null,
    scoreLabel: labelMatch ? cleanText(labelMatch[1]) || null : null,
  }
}

function cleanReviewTitle(title) {
  return cleanText(title)
    .replace(/^cut in half:\s*/i, '')
    .replace(/\s*review\s*$/i, '')
    .replace(/\s*\|\s*runrepeat\s*$/i, '')
    .trim()
}

/** RunRepeat ürün sayfası HTML'ini panel alanlarına indirger. */
export function parseRunRepeatShoePage(html, pageUrl) {
  const source = String(html || '')
  const jsonLd = readJsonLdBlocks(source)
  const product = jsonLd.find(block => block && block['@type'] === 'Product')
  const webPage = jsonLd.find(block => block && block['@type'] === 'WebPage')

  const productImage = Array.isArray(product?.image) ? product.image[0] : product?.image
  const imageUrl = cleanText(productImage || readMetaContent(source, 'og:image') || readMetaContent(source, 'twitter:image'))
  const name = cleanReviewTitle(product?.name || readMetaContent(source, 'og:title'))
  if (!name || !imageUrl) return null

  const description = cleanText(
    product?.description || webPage?.description || readMetaContent(source, 'og:description'),
    DESCRIPTION_MAX_CHARS,
  )
  const { score, scoreLabel } = readExpertScore(source)
  const canonicalUrl = cleanText(readMetaContent(source, 'og:url')) || pageUrl

  return {
    name,
    url: canonicalUrl,
    imageUrl,
    description: description || '',
    score,
    scoreLabel,
  }
}

function slugTokens(slug) {
  return slug.split('-').filter(Boolean)
}

function tokenOverlap(a, b) {
  const setA = new Set(slugTokens(a))
  return slugTokens(b).filter(token => setA.has(token)).length
}

function findSearchShoeSlug(html, querySlug) {
  const queryTokens = slugTokens(querySlug)
  const numericToken = queryTokens.find(token => /^\d+$/.test(token))
  const candidates = []
  const pattern = /href=["'](\/[a-z0-9][a-z0-9\-]*)["']/gi
  for (const match of String(html || '').matchAll(pattern)) {
    const slug = match[1].slice(1)
    const firstSegment = slug.split('/')[0]
    if (['catalog', 'guides', 'news', 'search'].includes(firstSegment)) continue
    if (NON_SHOE_PATHS.has(slug) || candidates.includes(slug)) continue
    candidates.push(slug)
  }
  // En iyi aday: sorguyla en çok ortak belirteç içeren (tercihen sayı içeren) bağlantı.
  let best = null
  let bestScore = 0
  for (const slug of candidates) {
    const overlap = tokenOverlap(slug, querySlug)
    const score = overlap * 2 + (numericToken && slugTokens(slug).includes(numericToken) ? 1 : 0)
    if (score > bestScore) {
      best = slug
      bestScore = score
    }
  }
  return bestScore >= 3 ? best : null
}

async function fetchText(fetchImpl, url) {
  const response = await fetchImpl(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' },
    signal: AbortSignal.timeout(10000),
  })
  if (!response.ok) {
    const error = new Error(`RunRepeat HTTP ${response.status}.`)
    error.status = response.status
    throw error
  }
  const contentLength = Number(response.headers?.get?.('content-length') || 0)
  if (contentLength > MAX_RESPONSE_BYTES) throw new Error('RunRepeat yanıtı boyut sınırını aştı.')
  const text = await response.text()
  if (Buffer.byteLength(text, 'utf8') > MAX_RESPONSE_BYTES) throw new Error('RunRepeat yanıtı boyut sınırını aştı.')
  return { text, finalUrl: response.url || url }
}

function copyInfo(info) {
  return info ? { ...info } : null
}

export function createRunRepeatService({
  baseUrl = DEFAULT_BASE_URL,
  fetchImpl = globalThis.fetch,
  now = Date.now,
  cacheTtlMs = CACHE_TTL_MS,
} = {}) {
  const cache = new Map()
  const base = String(baseUrl).replace(/\/+$/, '')

  async function fetchShoePage(slug, expectedSlug) {
    const { text, finalUrl } = await fetchText(fetchImpl, `${base}/${slug}`)
    const info = parseRunRepeatShoePage(text, finalUrl)
    if (!info) return null
    // Yanlış eşleşmeyi engelle: sayfa başlığı istenen orijinal ayakkabıyla aynı olmalı.
    // expectedSlug, arama sonucu gelen slug (matchSlug) yerine, Strava'dan gelen
    // orijinal ayakkabı isminin slug'ıdır (ör: "adidas-terrex-speed").
    // Bu sayede "terrex speed ultra" gibi farklı modeller engellenir.
    const validateAgainst = expectedSlug || slug
    return slugifyShoeName(info.name) === validateAgainst ? info : null
  }

  return async function getRunRepeatShoeInfo(name) {
    if (typeof fetchImpl !== 'function') throw new Error('RunRepeat incelemesi için fetch desteği gerekli.')
    const shoeName = String(name || '').trim()
    const slug = slugifyShoeName(shoeName)
    if (!slug) return null

    const currentTime = now()
    const cached = cache.get(slug)
    if (cached && currentTime < cached.expiresAt) return copyInfo(cached.value)

    let info = null
    try {
      info = await fetchShoePage(slug, slug)
    } catch (error) {
      if (error.status !== 404) throw new Error('RunRepeat incelemesine ulaşılamadı.')
    }

    if (!info) {
      try {
        const { text } = await fetchText(fetchImpl, `${base}/search?q=${encodeURIComponent(shoeName)}`)
        const matchSlug = findSearchShoeSlug(text, slug)
        if (matchSlug) info = await fetchShoePage(matchSlug, slug)
      } catch {
        info = null
      }
    }

    cache.set(slug, { value: copyInfo(info), expiresAt: currentTime + cacheTtlMs })
    return copyInfo(info)
  }
}

export const getRunRepeatShoeInfo = createRunRepeatService()
