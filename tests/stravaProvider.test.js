import test from 'node:test'
import assert from 'node:assert/strict'
import { createStravaProvider } from '../src/auth/providers/strava.js'

test('generates PKCE auth URL with correct params', () => {
  const provider = createStravaProvider({ clientId: '123', redirectUri: 'http://localhost:3000/callback' })
  const url = provider.getAuthUrl()
  console.log('Auth URL:', url)
  assert.ok(url.includes('response_type=code'))
  assert.ok(url.includes('client_id=123'))
  assert.ok(url.includes('redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fcallback'))
  assert.ok(url.includes('scope=read%2Cactivity%3Aread'))
  assert.ok(url.includes('code_challenge='))
  assert.ok(url.includes('code_challenge_method=S256'))
})

test('handles callback and exchanges code for tokens', async () => {
  const provider = createStravaProvider({ clientId: '123', clientSecret: 'secret', redirectUri: 'http://localhost/callback' })
  const url = provider.getAuthUrl() // Generate PKCE pair first
  console.log('Auth URL:', url)
  // Mock fetch for token exchange
  global.fetch = async (url, opts) => {
    if (url.includes('/oauth/token')) {
      return new Response(JSON.stringify({
        access_token: 'strava_at',
        refresh_token: 'strava_rt',
        expires_in: 21600,
        athlete: { id: 12345 }
      }), { status: 200 })
    }
    throw new Error('Unexpected fetch')
  }
  const tokens = await provider.handleCallback('auth_code_123')
  assert.equal(tokens.accessToken, 'strava_at')
  assert.equal(tokens.refreshToken, 'strava_rt')
  assert.equal(tokens.athleteId, '12345')
})

test('refreshes expired access token', async () => {
  const provider = createStravaProvider({ clientId: '123', clientSecret: 'secret', redirectUri: 'http://localhost/callback' })
  global.fetch = async (url) => {
    if (url.includes('/oauth/token')) {
      return new Response(JSON.stringify({ access_token: 'new_at', refresh_token: 'new_rt', expires_in: 21600 }), { status: 200 })
    }
    throw new Error('Unexpected')
  }
  const tokens = await provider.refreshToken('old_rt')
  assert.equal(tokens.accessToken, 'new_at')
})

test('fetches activities with pagination', async () => {
  const provider = createStravaProvider({ clientId: '123', clientSecret: 'secret', redirectUri: 'http://localhost/callback' })
  global.fetch = async (url) => {
    if (url.includes('/athlete/activities')) {
      return new Response(JSON.stringify([{ id: 1, name: 'Run', type: 'Run', start_date_local: '2026-11-13T07:00:00Z', distance: 5000, moving_time: 1800, average_heartrate: 140 }]), { status: 200 })
    }
    throw new Error('Unexpected')
  }
  const activities = await provider.fetchActivities({ accessToken: 'test_token' })
  assert.equal(activities.length, 1)
  assert.equal(activities[0].name, 'Run')
})

test('generates unique code_verifier and code_challenge per auth', () => {
  const provider = createStravaProvider({ clientId: '123', redirectUri: 'http://localhost/callback' })
  const url1 = provider.getAuthUrl()
  const url2 = provider.getAuthUrl()
  // Each call should generate a new PKCE pair
  const challenge1 = url1.match(/code_challenge=([^&]+)/)[1]
  const challenge2 = url2.match(/code_challenge=([^&]+)/)[1]
  assert.notEqual(challenge1, challenge2)
})