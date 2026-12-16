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
  'shoe-pipeline',
  'size-charts',
  'testing-methodology',
  'legal-disclaimer',
  'privacy-policy',
  'sitemap',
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
  return String(slug || '')
    .split('-')
    .filter(Boolean)
    .flatMap(token => token.split(/(?<=[a-z])(?=[0-9])|(?<=[0-9])(?=[a-z])/i))
    .filter(Boolean)
}

function isOrderedSubset(subset, superset) {
  let index = 0
  for (const token of superset) {
    if (index < subset.length && token === subset[index]) index += 1
  }
  return index === subset.length
}

function longestCommonSubsequenceLength(a, b) {
  const previous = new Array(b.length + 1).fill(0)
  for (let i = 1; i <= a.length; i += 1) {
    let diagonal = 0
    for (let j = 1; j <= b.length; j += 1) {
      const saved = previous[j]
      previous[j] = a[i - 1] === b[j - 1]
        ? diagonal + 1
        : Math.max(previous[j], previous[j - 1])
      diagonal = saved
    }
  }
  return previous[b.length]
}

/**
 * RunRepeat ürün adı ile Strava ekipman adını karşılaştırır.
 *
 * Strava ekipman adları serbest metindir; kullanıcılar modele kişisel etiket
 * ekleyebiliyor ("Adidas Boston 12 Gray My Super Hero"). RunRepeat ürün adı ise
 * markanın teknoloji adını da içerebiliyor ("adidas Adizero Boston 12").
 * Bu yüzden tam eşitlik yerine model belirteçleri karşılaştırılır:
 * - son sayısal belirteç (model numarası/sürümü) mutlaka eşleşmeli,
 * - ondan sonra gelen varyant belirteçleri (GTX gibi) ekipman adında olmalı,
 * - modelden önceki teknoloji belirteçleri (Adizero, FuelCell) atlanabilir,
 * - sayısal model yoksa ürün belirteçleri ekipman adının sıralı alt kümesi olmalı.
 */
export function isRunRepeatNameMatch(productName, gearName) {
  const product = slugTokens(slugifyShoeName(productName))
  const gear = slugTokens(slugifyShoeName(gearName))
  if (product.length === 0 || gear.length === 0) return false
  if (product.join('-') === gear.join('-')) return true

  let anchorIndex = -1
  for (let index = 0; index < product.length; index += 1) {
    if (/^[0-9]+$/.test(product[index])) anchorIndex = index
  }

  if (anchorIndex >= 0) {
    const anchor = product[anchorIndex]
    const anchorGearIndex = gear.indexOf(anchor)
    if (anchorGearIndex === -1) return false

    // Model numarasından SONRA gelen belirteçler varyanttır (GTX, 2, ...);
    // ekipman adında da bulunmalılar. Modelden ÖNCEKİ teknoloji belirteçleri
    // (Adizero, FuelCell) atlanabilir.
    let gearCursor = anchorGearIndex
    for (const token of product.slice(anchorIndex + 1)) {
      const found = gear.indexOf(token, gearCursor + 1)
      if (found === -1) return false
      gearCursor = found
    }

    const beforeAnchor = product.slice(0, anchorIndex)
    if (beforeAnchor.length === 0) return true
    if (!gear.includes(beforeAnchor[beforeAnchor.length - 1])) return false
    return longestCommonSubsequenceLength(beforeAnchor, gear) + 1 >= 2
  }

  if (isOrderedSubset(product, gear)) return true
  // Ekipman adı markayı atlamış olabilir: "Pegasus 41" ~ "Nike Pegasus 41".
  if (
    product.length > 2
    && !gear.includes(product[0])
    && isOrderedSubset(product.slice(1), gear)
  ) {
    return true
  }
  return false
}

function collectSearchShoeSlugs(html) {
  const candidates = new Set()
  const pattern = /href=["'](\/[a-z0-9][a-z0-9\-]*)["']/gi
  for (const match of String(html || '').matchAll(pattern)) {
    const slug = match[1].slice(1)
    const firstSegment = slug.split('/')[0]
    if (['catalog', 'guides', 'news', 'search'].includes(firstSegment)) continue
    if (NON_SHOE_PATHS.has(slug)) continue
    candidates.add(slug)
  }
  return [...candidates]
}

function rankSearchShoeSlugs(candidates, gearSlug) {
  const gear = slugTokens(gearSlug)
  return candidates
    .filter(candidate => isRunRepeatNameMatch(candidate, gearSlug))
    .map(candidate => {
      const product = slugTokens(candidate)
      const overlap = longestCommonSubsequenceLength(product, gear)
      return { candidate, score: overlap * 10 - (product.length - overlap) }
    })
    .sort((a, b) => b.score - a.score || a.candidate.length - b.candidate.length)
    .map(entry => entry.candidate)
}

function buildSearchQueries(slug) {
  const tokens = String(slug || '').split('-').filter(Boolean)
  if (tokens.length === 0) return []

  let lastModelIndex = -1
  const limit = Math.min(tokens.length, 6)
  for (let index = 0; index < limit; index += 1) {
    if (/[0-9]/.test(tokens[index])) lastModelIndex = index
  }

  // Kişisel etiketler modelden sonra gelir; aramayı model numarasında kes.
  const queries = []
  if (lastModelIndex >= 1) queries.push(tokens.slice(0, lastModelIndex + 1).join(' '))
  if (tokens.length >= 3) queries.push(tokens.slice(0, 3).join(' '))
  queries.push(tokens.join(' '))
  return [...new Set(queries)]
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

  async function fetchShoePage(slug, expectedName) {
    const { text, finalUrl } = await fetchText(fetchImpl, `${base}/${slug}`)
    const info = parseRunRepeatShoePage(text, finalUrl)
    if (!info) return null
    // Yanlış eşleşmeyi engelle: ürün adı, Strava'dan gelen ekipman adıyla
    // model düzeyinde eşleşmeli. expectedName, arama sonucu gelen slug yerine
    // orijinal ekipman adıdır; kişisel etiketler ve teknoloji önekleri göz ardı
    // edilir (bkz. isRunRepeatNameMatch).
    return isRunRepeatNameMatch(info.name, expectedName || slug) ? info : null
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
      const candidates = new Set()
      for (const query of buildSearchQueries(slug)) {
        try {
          const { text } = await fetchText(fetchImpl, `${base}/search?q=${encodeURIComponent(query)}`)
          for (const candidate of collectSearchShoeSlugs(text)) candidates.add(candidate)
        } catch {
          // Bir arama isteği başarısız olursa diğer sorguları denemeye devam et.
        }
      }
      for (const candidate of rankSearchShoeSlugs([...candidates], slug).slice(0, 3)) {
        try {
          info = await fetchShoePage(candidate, slug)
        } catch {
          info = null
        }
        if (info) break
      }
    }

    cache.set(slug, { value: copyInfo(info), expiresAt: currentTime + cacheTtlMs })
    return copyInfo(info)
  }
}

export const getRunRepeatShoeInfo = createRunRepeatService()
