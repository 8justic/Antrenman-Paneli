/**
 * Strava API istemcisi
 * OAuth2 yetkilendirme ve aktivite verileri çekme
 * Referans: repos/FitTrackee-main
 */

const STRAVA_API_BASE = 'https://www.strava.com/api/v3';
const STRAVA_AUTH_URL = 'https://www.strava.com/oauth/authorize';
const STRAVA_TOKEN_URL = 'https://www.strava.com/oauth/token';

/**
 * Strava OAuth yetkilendirme URL'sini oluşturur
 * @param {Object} params - { clientId, redirectUri, scope, state }
 * @returns {string} Yetkilendirme URL'si
 */
export function getStravaAuthUrl(params = {}) {
  const {
    clientId,
    redirectUri,
    scope = 'read_all,activity:read_all',
    state = ''
  } = params;

  const query = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope,
    state,
    approval_prompt: 'force'
  });

  return `${STRAVA_AUTH_URL}?${query.toString()}`;
}

/**
 * Yetkilendirme kodunu erişim jetonuna dönüştürür
 * @param {Object} params - { clientId, clientSecret, code }
 * @returns {Promise<Object>} { accessToken, refreshToken, expiresAt, athlete }
 */
export async function exchangeCodeForToken(params = {}) {
  const { clientId, clientSecret, code } = params;

  const response = await fetch(STRAVA_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      grant_type: 'authorization_code'
    })
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || 'Strava kimlik doğrulama hatası');
  }

  return response.json();
}

/**
 * Erişim jetonunu yeniler
 * @param {Object} params - { clientId, clientSecret, refreshToken }
 * @returns {Promise<Object>} { accessToken, refreshToken, expiresAt }
 */
export async function refreshAccessToken(params = {}) {
  const { clientId, clientSecret, refreshToken } = params;

  const response = await fetch(STRAVA_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'refresh_token',
      refresh_token: refreshToken
    })
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || 'Token yenileme hatası');
  }

  return response.json();
}

/**
 * Sporcu profilini getirir
 * @param {string} accessToken - Erişim jetonu
 * @returns {Promise<Object>} Sporcu profili
 */
export async function getAthlete(accessToken) {
  const response = await fetch(`${STRAVA_API_BASE}/athlete`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });

  if (!response.ok) {
    throw new Error(`Sporcu profili alınamadı: ${response.status}`);
  }

  return response.json();
}

/**
 * Sporcunun aktivitelerini getirir
 * @param {Object} params - { accessToken, before, after, perPage, page }
 * @returns {Promise<Array>} Aktivite listesi
 */
export async function getActivities(params = {}) {
  const {
    accessToken,
    before,
    after,
    perPage = 30,
    page = 1
  } = params;

  const query = new URLSearchParams({
    per_page: perPage,
    page,
    ...(before ? { before: Math.floor(before / 1000) } : {}),
    ...(after ? { after: Math.floor(after / 1000) } : {})
  });

  const response = await fetch(`${STRAVA_API_BASE}/athlete/activities?${query}`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });

  if (!response.ok) {
    throw new Error(`Aktiviteler alınamadı: ${response.status}`);
  }

  return response.json();
}

/**
 * Tek bir aktiviteyi detaylı getirir
 * @param {Object} params - { accessToken, activityId }
 * @returns {Promise<Object>} Aktivite detayı
 */
export async function getActivity(params = {}) {
  const { accessToken, activityId } = params;

  const response = await fetch(`${STRAVA_API_BASE}/activities/${activityId}`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });

  if (!response.ok) {
    throw new Error(`Aktivite detayı alınamadı: ${response.status}`);
  }

  return response.json();
}

/**
 * Strava aktivitesini Fitness Dashboard formatına dönüştürür
 * @param {Object} stravaActivity - Strava API'den gelen aktivite
 * @returns {Object} Dashboard formatındaki aktivite
 */
export function stravaToDashboardFormat(stravaActivity) {
  return {
    id: `strava_${stravaActivity.id}`,
    name: stravaActivity.name || 'Strava Aktivite',
    type: stravaActivity.type || 'Unknown',
    start_date_local: stravaActivity.start_date_local,
    distance: stravaActivity.distance || 0, // metre
    moving_time: stravaActivity.moving_time || 0, // saniye
    elapsed_time: stravaActivity.elapsed_time || 0,
    average_heartrate: stravaActivity.average_heartrate,
    max_heartrate: stravaActivity.max_heartrate,
    average_speed: stravaActivity.average_speed,
    max_speed: stravaActivity.max_speed,
    total_elevation_gain: stravaActivity.total_elevation_gain || 0,
    icu_training_load: stravaActivity.suffer_score || 0,
    source: 'strava',
    strava_id: stravaActivity.id,
    polyline: stravaActivity.map?.polyline,
    location_city: stravaActivity.location_city,
    location_state: stravaActivity.location_state,
    location_country: stravaActivity.location_country,
    start_latlng: stravaActivity.start_latlng,
    end_latlng: stravaActivity.end_latlng,
    device_name: stravaActivity.device_name,
    upload_id: stravaActivity.upload_id
  };
}

/**
 * Çoklu aktiviteleri dönüştürür
 * @param {Array} stravaActivities - Strava aktiviteleri
 * @returns {Array} Dashboard formatındaki aktiviteler
 */
export function stravaActivitiesToDashboardFormat(stravaActivities = []) {
  return stravaActivities.map(activity => stravaToDashboardFormat(activity));
}

/**
 * Token süresinin dolup dolmadığını kontrol eder
 * @param {number} expiresAt - Unix timestamp (saniye)
 * @param {number} bufferMinutes - Güvenlik marjı (dakika)
 * @returns {boolean}
 */
export function isTokenExpired(expiresAt, bufferMinutes = 5) {
  const expiryTime = expiresAt - bufferMinutes * 60;
  return Date.now() / 1000 >= expiryTime;
}

/**
 * Token süresinin kalan süresini hesaplar (dakika)
 * @param {number} expiresAt - Unix timestamp (saniye)
 * @returns {number} Kalan dakika
 */
export function getTokenExpiryMinutes(expiresAt) {
  return Math.max(0, Math.floor((expiresAt - Date.now() / 1000) / 60));
}