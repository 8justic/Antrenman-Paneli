/**
 * Coach/Team Read-Only Share Links
 * Generates signed JWT tokens for time-limited dashboard access
 */

import jwt from 'jwt-simple'

const DEFAULT_EXPIRY_DAYS = 30
export const MAX_EXPIRY_DAYS = 90

/**
 * İmzalama sırrı YALNIZCA sunucuda çözülür.
 * - Sır, tarayıcı paketine hiçbir şekilde gömülmez (VITE_* okuması bilinçli olarak yok).
 * - Bilinen/örnek değerler reddedilir; zayıf sır "çalışan ama taklit edilebilir" bir
 *   oturuma değil, anlaşılır bir hataya dönüşür.
 * - Sır hiç ayarlanmamışsa süreç başına RASTGELE bir sır üretilir: üretilen linkler
 *   yeniden başlatınca geçersiz olur. Bilinen bir varsayılanın yerini almaz.
 */
export const MIN_SECRET_LENGTH = 32

const WEAK_SECRETS = new Set([
  'dev-secret-change-in-production',
  'your_strong_random_secret_here',
  'your_super_secret_random_string_here_min_32_chars',
  'test-secret-for-ci-only-32chars!!',
  'your_64_hex_or_base64_key_here',
])

let explicitSecret = null
let ephemeralSecret = null

function randomSecretHex() {
  const bytes = new Uint8Array(32)
  globalThis.crypto.getRandomValues(bytes)
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
}

export function assertStrongSecret(secret) {
  const value = String(secret || '').trim()
  if (!value) throw new Error('SHARE_TOKEN_SECRET boş olamaz.')
  if (WEAK_SECRETS.has(value) || value.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `SHARE_TOKEN_SECRET zayıf veya çok kısa (en az ${MIN_SECRET_LENGTH} karakter, bilinen varsayılan kabul edilmez). `
      + 'Yeni sır: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"',
    )
  }
  return value
}

function resolveTokenSecret() {
  if (explicitSecret) return explicitSecret
  const fromEnv = typeof process !== 'undefined' ? String(process.env?.SHARE_TOKEN_SECRET || '').trim() : ''
  if (fromEnv) return assertStrongSecret(fromEnv)

  const isServer = typeof window === 'undefined'
  const isProduction = typeof process !== 'undefined' && process.env?.NODE_ENV === 'production'
  if (isServer && isProduction) {
    throw new Error('SHARE_TOKEN_SECRET ortam değişkeni production ortamında zorunludur. Lütfen .env dosyasında veya sistem ortam değişkenlerinde tanımlayın.')
  }
  // Geliştirme: kalıcı olmayan, süreç başına rastgele sır.
  ephemeralSecret ||= randomSecretHex()
  return ephemeralSecret
}

/**
 * Generate a share token for read-only dashboard access
 * @param {Object} params - { athleteId, allowedRoutes, expiresInDays, label }
 * @returns {Object} { token, url, expiresAt, label }
 */
export function generateShareToken(params = {}) {
  const {
    athleteId,
    allowedRoutes = ['/api/dashboard', '/api/activities', '/api/wellness', '/api/fitness', '/api/races', '/api/shared/*'],
    expiresInDays = DEFAULT_EXPIRY_DAYS,
    label = 'Paylaşım Linki',
  } = params

  if (!athleteId) throw new Error('athleteId gerekli')

  // Süresiz/aşırı uzun ömürlü link üretilemez: kaçırılan bir linkin ömrü sınırlı kalır.
  if (!Number.isInteger(expiresInDays) || expiresInDays < 1 || expiresInDays > MAX_EXPIRY_DAYS) {
    throw new Error(`expiresInDays 1-${MAX_EXPIRY_DAYS} arasında bir tam sayı olmalıdır.`)
  }

  const now = Math.floor(Date.now() / 1000)
  const expiresAt = now + expiresInDays * 24 * 60 * 60

  const payload = {
    sub: 'share',
    athleteId,
    allowedRoutes,
    label,
    iat: now,
    exp: expiresAt,
    // Nonce for uniqueness
    nonce: Array.from(crypto.getRandomValues(new Uint8Array(16)))
      .map(b => b.toString(16).padStart(2, '0'))
      .join(''),
  }

  const token = jwt.encode(payload, resolveTokenSecret(), 'HS256')
  const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'
  const url = `${baseUrl}/shared/${token}`

  return {
    token,
    url,
    expiresAt: new Date(expiresAt * 1000).toISOString(),
    expiresInDays,
    label,
    athleteId,
    allowedRoutes,
  }
}

/**
 * Verify and decode a share token
 * @param {string} token - JWT token
 * @returns {Object|null} Decoded payload or null if invalid/expired
 */
export function verifyShareToken(token) {
  try {
    const payload = jwt.decode(token, resolveTokenSecret(), false, 'HS256')
    const now = Math.floor(Date.now() / 1000)

    // Süresiz token kabul edilmez: iptal mekanizması olmadığı için tek sınırlama süredir.
    if (!payload.exp) {
      return { valid: false, error: 'Token süresiz olamaz' }
    }

    if (payload.exp < now) {
      return { valid: false, error: 'Token süresi dolmuş' }
    }
    if (payload.sub !== 'share') {
      return { valid: false, error: 'Geçersiz token türü' }
    }

    // Token iptal listesini kontrol et (tarayıcı tarafında)
    if (typeof window !== 'undefined' && isTokenRevoked(token)) {
      return { valid: false, error: 'Token iptal edilmiştir.' }
    }

    return { valid: true, payload }
  } catch (err) {
    return { valid: false, error: err.message || 'Token doğrulanamadı' }
  }
}

/**
 * Check if token allows access to a route
 * @param {Object} payload - Decoded token payload
 * @param {string} route - Requested route
 * @returns {boolean}
 */
export function checkRouteAllowed(payload, route) {
  if (!payload.allowedRoutes) return false
  return payload.allowedRoutes.some(allowed => {
    // Exact match or prefix match
    if (allowed === route) return true
    if (route.startsWith(allowed.replace(/\*$/, ''))) return true
    return false
  })
}

/**
 * Get share token info without full verification (for UI)
 */
export function getShareTokenInfo(token) {
  try {
    const payload = jwt.decode(token, resolveTokenSecret(), false, 'HS256')
    return {
      athleteId: payload.athleteId,
      label: payload.label,
      expiresAt: payload.exp ? new Date(payload.exp * 1000).toISOString() : null,
      allowedRoutes: payload.allowedRoutes,
      isExpired: payload.exp ? payload.exp < Math.floor(Date.now() / 1000) : false,
    }
  } catch {
    return null
  }
}

/**
 * Create a share link for coach/team
 * @param {Object} params - { athleteId, label, expiresInDays, routes }
 * @returns {Object} Share link object
 */
export function createCoachShareLink(params = {}) {
  const { athleteId, label = 'Koç Paylaşımı', expiresInDays = 90, routes } = params
  
  const allowedRoutes = routes || [
    '/api/dashboard',
    '/api/activities',
    '/api/wellness',
    '/api/fitness',
    '/api/races',
    '/api/activities/*/analysis',
  ]

  return generateShareToken({ athleteId, allowedRoutes, expiresInDays, label })
}

/**
 * Create a share link for athlete (self-share)
 * @param {Object} params - { athleteId, label, expiresInDays }
 * @returns {Object} Share link object
 */
export function createAthleteShareLink(params = {}) {
  const { athleteId, label = 'Sporcu Paylaşımı', expiresInDays = 30 } = params
  
  return generateShareToken({ 
    athleteId, 
    allowedRoutes: ['/api/dashboard', '/api/activities', '/api/wellness', '/api/fitness'], 
    expiresInDays, 
    label 
  })
}

/**
 * Parse share token from URL
 * @param {string} url - Full share URL
 * @returns {string|null} Token or null
 */
export function parseShareTokenFromUrl(url) {
  try {
    const urlObj = new URL(url)
    const match = urlObj.pathname.match(/\/shared\/([^\/]+)/)
    return match ? match[1] : null
  } catch {
    return null
  }
}

/**
 * Test/iç kullanım: imzalama sırrını açıkça atar.
 * Sır ASLA tarayıcıda kalıcı depolanmaz (localStorage'a yazılmaz) — yazılırsa
 * imzalama anahtarı kullanıcı profilinden okunabilir hâle gelir.
 */
export function setShareTokenSecret(secret) {
  const value = String(secret ?? '').trim()
  if (!value) {
    throw new Error('Paylaşım token secret boş olamaz')
  }
  explicitSecret = assertStrongSecret(value)
  return explicitSecret
}

/**
 * Revoke a share token (by adding to revocation list)
 * In production, this would be stored server-side
 */
export function revokeShareToken(token) {
  if (typeof window !== 'undefined') {
    const revoked = JSON.parse(localStorage.getItem('revoked_share_tokens') || '[]')
    revoked.push(token)
    localStorage.setItem('revoked_share_tokens', JSON.stringify(revoked))
  }
}

/**
 * Check if token is revoked
 */
export function isTokenRevoked(token) {
  if (typeof window !== 'undefined') {
    const revoked = JSON.parse(localStorage.getItem('revoked_share_tokens') || '[]')
    return revoked.includes(token)
  }
  return false
}