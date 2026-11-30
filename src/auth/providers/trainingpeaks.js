import crypto from 'node:crypto'

const TP_AUTH_URL = 'https://api.trainingpeaks.com/oauth/authorize'
const TP_TOKEN_URL = 'https://api.trainingpeaks.com/oauth/token'
const TP_API_BASE = 'https://api.trainingpeaks.com/v2'

export function createTPProvider({ clientId, clientSecret, redirectUri, store } = {}) {
  if (!clientId || !redirectUri) {
    throw new TypeError('clientId and redirectUri are required')
  }

  let codeVerifier = null
  let codeChallenge = null

  function generateCodeVerifier() {
    return crypto.randomBytes(32).toString('base64url')
  }

  function generateCodeChallenge(verifier) {
    const hash = crypto.createHash('sha256').update(verifier).digest()
    return hash.toString('base64url')
  }

  function getAuthUrl() {
    codeVerifier = generateCodeVerifier()
    codeChallenge = generateCodeChallenge(codeVerifier)

    const params = new URLSearchParams({
      client_id: String(clientId),
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'athlete:read',
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    })

    return `${TP_AUTH_URL}?${params.toString()}`
  }

  async function handleCallback(code) {
    if (!code) throw new Error('Authorization code is required')
    if (!codeVerifier) throw new Error('PKCE verifier not found. Start auth flow first.')

    const params = new URLSearchParams({
      client_id: String(clientId),
      client_secret: String(clientSecret || ''),
      code,
      grant_type: 'authorization_code',
      code_verifier: codeVerifier,
      redirect_uri: redirectUri,
    })

    const response = await fetch(TP_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({}))
      throw new Error(`TrainingPeaks token exchange failed: ${error.message || response.statusText}`)
    }

    const data = await response.json()

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
      athleteId: String(data.athlete_id || data.user_id || 'unknown'),
    }
  }

  async function refreshToken(refreshToken) {
    if (!refreshToken) throw new Error('Refresh token is required')

    const params = new URLSearchParams({
      client_id: String(clientId),
      client_secret: String(clientSecret || ''),
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    })

    const response = await fetch(TP_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({}))
      throw new Error(`TrainingPeaks token refresh failed: ${error.message || response.statusText}`)
    }

    const data = await response.json()

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token || refreshToken,
      expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
    }
  }

  async function fetchWorkouts({ accessToken } = {}) {
    if (!accessToken) throw new Error('Access token is required')
    // TODO: Implement when TP API v2 is available and documented
    // For now, return empty array as stub
    return []
  }

  async function fetchWellness({ accessToken } = {}) {
    if (!accessToken) throw new Error('Access token is required')
    // TODO: Implement when TP API v2 wellness endpoints are documented
    return []
  }

  return {
    getAuthUrl,
    handleCallback,
    refreshToken,
    fetchWorkouts,
    fetchWellness,
  }
}