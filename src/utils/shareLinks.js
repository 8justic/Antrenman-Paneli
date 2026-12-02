/**
 * Coach/Team Read-Only Share Links
 * Generates signed JWT tokens for time-limited dashboard access
 */

import jwt from 'jwt-simple'

const DEFAULT_EXPIRY_DAYS = 30

/**
 * Resolve share token secret from environment.
 * - Browser (Vite): import.meta.env.VITE_SHARE_TOKEN_SECRET
 * - Server (Node.js): process.env.SHARE_TOKEN_SECRET
 * - Fallback (dev only): 'dev-secret-change-in-production'
 * Production'da bu değeri mutlaka ortam değişkeni olarak ayarlayın.
 */
const getTokenSecret = () => {
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SHARE_TOKEN_SECRET) {
    return import.meta.env.VITE_SHARE_TOKEN_SECRET
  }
  if (typeof process !== 'undefined' && process.env?.SHARE_TOKEN_SECRET) {
    return process.env.SHARE_TOKEN_SECRET
  }
  if (typeof window !== 'undefined' && localStorage.getItem('share_token_secret')) {
    return localStorage.getItem('share_token_secret')
  }
  const isProduction = typeof process !== 'undefined' && process.env?.NODE_ENV === 'production'
  if (isProduction) {
    throw new Error('SHARE_TOKEN_SECRET ortam değişkeni production ortamında zorunludur. Lütfen .env dosyasında veya sistem ortam değişkenlerinde tanımlayın.')
  }
  return 'dev-secret-change-in-production'
}

let TOKEN_SECRET = getTokenSecret()

if (TOKEN_SECRET === 'dev-secret-change-in-production') {
  const where = typeof window !== 'undefined' ? 'tarayıcı' : 'sunucu'
  console.warn(`[shareLinks] UYARI: SHARE_TOKEN_SECRET ayarlanmamış (${where}). Geliştirme amaçlı varsayılan değer kullanılıyor. Production'da ortam değişkeni olarak ayarlayın.`)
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

  const token = jwt.encode(payload, TOKEN_SECRET, 'HS256')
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
    const payload = jwt.decode(token, TOKEN_SECRET, false, 'HS256')
    const now = Math.floor(Date.now() / 1000)
    
    if (payload.exp && payload.exp < now) {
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
    const payload = jwt.decode(token, TOKEN_SECRET, false, 'HS256')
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
 * Set custom token secret at runtime (also persisted in the browser).
 * Replaces the module-level secret so subsequent sign/verify calls use it.
 */
export function setShareTokenSecret(secret) {
  if (typeof secret !== 'string' || !secret.trim()) {
    throw new Error('Paylaşım token secret boş olamaz')
  }
  TOKEN_SECRET = secret
  if (typeof window !== 'undefined') {
    localStorage.setItem('share_token_secret', secret)
  }
  return secret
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