import crypto from 'node:crypto'

const STRAVA_AUTH_URL = 'https://www.strava.com/oauth/authorize'
const STRAVA_TOKEN_URL = 'https://www.strava.com/oauth/token'
const STRAVA_API_BASE = 'https://www.strava.com/api/v3'

const DEFAULT_SCOPE = 'read,activity:read'
const RUNNING_SPORT_TYPES = new Set(['Run', 'TrailRun', 'VirtualRun', 'Walk', 'Hike'])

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
  if (!redirectUri) {
    throw new TypeError('redirectUri is required')
  }

  let codeVerifier = null
  let codeChallenge = null
  let oauthState = null

  function getAuthUrl() {
    if (!clientId || !clientSecret) {
      throw new Error('Strava bağlantısı için STRAVA_CLIENT_ID ve STRAVA_CLIENT_SECRET ayarlanmalı.')
    }

    codeVerifier = generateCodeVerifier()
    codeChallenge = generateCodeChallenge(codeVerifier)
    oauthState = crypto.randomBytes(32).toString('base64url')

    const params = new URLSearchParams({
      client_id: String(clientId),
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: DEFAULT_SCOPE,
      state: oauthState,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      approval_prompt: 'auto',
    })

    return `${STRAVA_AUTH_URL}?${params.toString()}`
  }

  async function handleCallback(code, state) {
    if (!code) throw new Error('Authorization code is required')
    if (!clientId || !clientSecret) {
      throw new Error('Strava bağlantısı için STRAVA_CLIENT_ID ve STRAVA_CLIENT_SECRET ayarlanmalı.')
    }
    if (!codeVerifier || !oauthState || state !== oauthState) {
      throw new Error('Strava OAuth state doğrulanamadı. Bağlantıyı yeniden başlatın.')
    }

    const verifier = codeVerifier
    codeVerifier = null
    codeChallenge = null
    oauthState = null

    const params = new URLSearchParams({
      client_id: String(clientId),
      client_secret: String(clientSecret || ''),
      code,
      grant_type: 'authorization_code',
      code_verifier: verifier,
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
      const apiError = new Error(`Strava API error: ${error.message || response.statusText}`)
      // Callers need the HTTP status to tell "there is no such page" apart from
      // a genuine upstream failure.
      apiError.status = response.status
      throw apiError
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
      let activities
      try {
        activities = await fetchWithAuth(`/athlete/activities?${params.toString()}`, accessToken)
      } catch (error) {
        // When the previous page was completely full, the next page is past the
        // last one and Strava answers 404 "Record Not Found" instead of an
        // empty list. Stop paginating and keep what was already collected.
        // Any other failure (401, 5xx, ...) is a real problem and must surface.
        if (error?.status === 404 && allActivities.length > 0) break
        throw error
      }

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

  async function fetchShoes(credentials = {}) {
    if (!credentials.accessToken) throw new Error('Strava access token is required')

    const activities = await fetchActivities(credentials)
    const gearIds = [...new Set(
      activities
        .filter(activity => RUNNING_SPORT_TYPES.has(
          activity._strava?.sport_type || activity._strava?.type,
        ))
        .map(activity => activity._strava?.gear_id)
        .filter(gearId => typeof gearId === 'string' && gearId.length > 0),
    )]

    // Old activities can reference gear that was deleted from the athlete's
    // profile; Strava answers those with 404 "Record Not Found". Skip such
    // gear instead of failing the whole shoe list.
    const results = await Promise.allSettled(
      gearIds.map(gearId => fetchWithAuth(`/gear/${encodeURIComponent(gearId)}`, credentials.accessToken)),
    )

    const shoes = results
      .filter(result => result.status === 'fulfilled')
      .map(result => result.value)

    return shoes.map(gear => ({
      id: String(gear.id),
      name: String(gear.name || '').trim() || 'İsimsiz ayakkabı',
      distance: Number.isFinite(Number(gear.distance)) ? Number(gear.distance) : 0,
    }))
  }

  return {
    getAuthUrl,
    handleCallback,
    refreshToken,
    fetchActivities,
    fetchActivity,
    fetchShoes,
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