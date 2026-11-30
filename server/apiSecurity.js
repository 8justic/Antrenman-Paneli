const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])
const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]'])

export function isLocalOrigin(origin) {
  const value = String(origin || '').trim()
  if (!value) return false

  let url
  try {
    url = new URL(value)
  } catch {
    return false
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false
  return LOCAL_HOSTNAMES.has(url.hostname.toLowerCase())
}

export function isAllowedHost(hostHeader, port) {
  const value = String(hostHeader || '').trim().toLowerCase()
  if (!value) return false

  let hostname
  let hostPort
  if (value.startsWith('[')) {
    const closingBracket = value.indexOf(']')
    if (closingBracket === -1) return false
    hostname = value.slice(0, closingBracket + 1)
    const remainder = value.slice(closingBracket + 1)
    if (remainder && !remainder.startsWith(':')) return false
    hostPort = remainder.slice(1)
  } else {
    const colonIndex = value.lastIndexOf(':')
    if (colonIndex === -1) {
      hostname = value
      hostPort = ''
    } else {
      hostname = value.slice(0, colonIndex)
      hostPort = value.slice(colonIndex + 1)
    }
  }

  if (!LOCAL_HOSTNAMES.has(hostname)) return false
  if (!hostPort) return true
  if (port === null) return true
  return /^\d+$/.test(hostPort) && Number(hostPort) === Number(port)
}

export function createRateLimiter({
  windowMs = 60000,
  max = 240,
  now = Date.now,
  keyGenerator = request => request.ip || request.socket?.remoteAddress || 'unknown',
} = {}) {
  if (!Number.isFinite(windowMs) || windowMs <= 0) {
    throw new TypeError('Rate limit penceresi pozitif olmalidir.')
  }
  if (!Number.isFinite(max) || max <= 0) {
    throw new TypeError('Rate limit ust siniri pozitif olmalidir.')
  }

  const buckets = new Map()

  return (request, response, next) => {
    const key = keyGenerator(request)
    const timestamp = now()
    let bucket = buckets.get(key)
    if (!bucket || bucket.resetAt <= timestamp) {
      bucket = { count: 0, resetAt: timestamp + windowMs }
      buckets.set(key, bucket)
    }

    bucket.count += 1
    if (bucket.count > max) {
      response.set('Retry-After', String(Math.max(1, Math.ceil((bucket.resetAt - timestamp) / 1000))))
      return response.status(429).json({
        error: 'Çok fazla istek gönderildi. Lütfen biraz sonra tekrar deneyin.',
      })
    }

    next()
  }
}

export function requireCsrfHeader(request, response, next) {
  if (SAFE_METHODS.has(request.method)) return next()
  const header = String(request.get('X-Requested-With') || '').trim().toLowerCase()
  if (header === 'xmlhttprequest') return next()
  return response.status(403).json({
    error: 'İstek doğrulanamadı. X-Requested-With başlığı gerekli.',
  })
}

export function isValidApiKey(value) {
  return typeof value === 'string' && /^[\x21-\x7e]{8,256}$/.test(value)
}
