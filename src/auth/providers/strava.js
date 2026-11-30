import crypto from 'node:crypto'

const STRAVA_AUTH_URL = 'https://www.strava.com/oauth/authorize'
const STRAVA_TOKEN_URL = 'https://www.strava.com/oauth/token'
const STRAVA_API_BASE = 'https://www.strava.com/api/v3'

// MVP scope - activity:read_all requires featured app approval
const DEFAULT_SCOPE = 'read,activity:read'

function generateCodeVerifier() {
  // 43-128 characters, URL-safe base64
  return crypto.randomBytes(32).toString('base64url')
}

function generateCodeChallenge(verifier) {
  // SHA256 of verifier, base64url encoded
  const hash = crypto.createHash('sha256').update(verifier).digest()
  return hash.toString('base64url')
}

export function createStravaProvider({ clientId, clientSecret, redirectUri, store } = {}) {
  if (!clientId || !redirectUri) {
    throw new TypeError('clientId and redirectUri are required')
  }

  let codeVerifier = null
  let codeChallenge = null

  function getAuthUrl() {
    codeVerifier = generateCodeVerifier()
    codeChallenge = generateCodeChallenge(codeVerifier)

    const params = new URLSearchParams({
      client_id: String(clientId),
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: DEFAULT_SCOPE,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      approval_prompt: 'auto',
    })

    return `${STRAVA_AUTH_URL}?${params.toString()}`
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
    })

    const response = await fetch(STRAVA_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({}))
      throw new Error(`Strava token exchange failed: ${error.message || response.statusText}`)
    }

    const data = await response.json()

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: Date.now() + (data.expires_in || 21600) * 1000,
      athleteId: String(data.athlete?.id),
      scope: data.scope,
    }
  }

  async function refreshToken(refreshToken) {
    if (!refreshToken) throw new Error('Refresh token is required')
    if (!clientSecret) throw new Error('clientSecret is required for token refresh')

    const params = new URLSearchParams({
      client_id: String(clientId),
      client_secret: String(clientSecret),
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    })

    const response = await fetch(STRAVA_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({}))
      throw new Error(`Strava token refresh failed: ${error.message || response.statusText}`)
    }

    const data = await response.json()

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token || refreshToken,
      expiresAt: Date.now() + (data.expires_in || 21600) * 1000,
      athleteId: String(data.athlete?.id),
    }
  }

  async function fetchWithAuth(url, accessToken, options = {}) {
    const response = await fetch(`${STRAVA_API_BASE}${url}`, {
      ...options,
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Accept': 'application/json',
        ...options.headers,
      },
    })

    if (!response.ok) {
      if (response.status === 401) {
        throw new Error('UNAUTHORIZED')
      }
      const error = await response.json().catch(() => ({}))
      throw new Error(`Strava API error: ${error.message || response.statusText}`)
    }

    return response.json()
  }

  async function fetchActivities({ accessToken, after, before, page = 1, perPage = 200 } = {}) {
    if (!accessToken) throw new Error('Access token is required')

    const params = new URLSearchParams({ page: String(page), per_page: String(perPage) })
    if (after) params.set('after', String(after))
    if (before) params.set('before', String(before))

    let allActivities = []
    let currentPage = page

    while (true) {
      params.set('page', String(currentPage))
      const activities = await fetchWithAuth(`/athlete/activities?${params.toString()}`, accessToken)

      if (!activities.length) break

      allActivities.push(...activities)
      
      if (activities.length < perPage) break
      currentPage++
    }

    return allActivities.map(normalizeStravaActivity)
  }

  async function fetchActivity(id, accessToken) {
    if (!accessToken) throw new Error('Access token is required')
    return normalizeStravaActivity(await fetchWithAuth(`/activities/${id}`, accessToken))
  }

  return {
    getAuthUrl,
    handleCallback,
    refreshToken,
    fetchActivities,
    fetchActivity,
    // Expose for testing
    _generateCodeVerifier: generateCodeVerifier,
    _generateCodeChallenge: generateCodeChallenge,
  }
}

function normalizeStravaActivity(raw) {
  return {
    id: `strava_${raw.id}`,
    externalId: String(raw.id),
    provider: 'strava',
    name: raw.name || '',
    type: raw.type || 'Unknown',
    startDateLocal: raw.start_date_local || raw.start_date,
    distance: raw.distance || 0,
    movingTime: raw.moving_time || 0,
    elapsedTime: raw.elapsed_time || 0,
    averageHeartrate: raw.average_heartrate || null,
    maxHeartrate: raw.max_heartrate || null,
    averageSpeed: raw.average_speed || null,
    maxSpeed: raw.max_speed || null,
    averageWatts: raw.average_watts || null,
    kilojoules: raw.kilojoules || null,
    elevationGain: raw.total_elevation_gain || 0,
    // Strava-specific fields preserved for merge
    _strava: { ...raw },
  }
}

export { normalizeStravaActivity }