import test from 'node:test'
import assert from 'node:assert/strict'
import { createStravaProvider } from '../src/auth/providers/strava.js'

test('generates PKCE auth URL with correct params', () => {
  const provider = createStravaProvider({ clientId: '123', clientSecret: 'secret', redirectUri: 'http://localhost:3000/callback' })
  const url = provider.getAuthUrl()
  assert.ok(url.includes('response_type=code'))
  assert.ok(url.includes('client_id=123'))
  assert.ok(url.includes('redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fcallback'))
  assert.ok(url.includes('scope=read%2Cactivity%3Aread'))
  assert.ok(new URL(url).searchParams.get('state'))
  assert.ok(url.includes('code_challenge='))
  assert.ok(url.includes('code_challenge_method=S256'))
})

test('handles callback and exchanges code for tokens', async () => {
  const provider = createStravaProvider({ clientId: '123', clientSecret: 'secret', redirectUri: 'http://localhost/callback' })
  const url = provider.getAuthUrl() // Generate PKCE pair first
  const state = new URL(url).searchParams.get('state')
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
  const tokens = await provider.handleCallback('auth_code_123', state)
  assert.equal(tokens.accessToken, 'strava_at')
  assert.equal(tokens.refreshToken, 'strava_rt')
  assert.equal(tokens.athleteId, '12345')
})

test('rejects OAuth callbacks with a mismatched state before exchanging the code', async () => {
  const provider = createStravaProvider({ clientId: '123', clientSecret: 'secret', redirectUri: 'http://localhost/callback' })
  provider.getAuthUrl()
  await assert.rejects(
    provider.handleCallback('auth_code_123', 'wrong-state'),
    /state doğrulanamadı/,
  )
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

test('fetches unique gear assigned to running and walking activities', async () => {
  const provider = createStravaProvider({ clientId: '123', clientSecret: 'secret', redirectUri: 'http://localhost/callback' })
  const requestedGear = []
  global.fetch = async url => {
    if (url.includes('/athlete/activities')) {
      return new Response(JSON.stringify([
        { id: 1, type: 'Run', sport_type: 'Run', gear_id: 'g-shoe-1' },
        { id: 2, type: 'Run', sport_type: 'Run', gear_id: 'g-shoe-1' },
        { id: 3, type: 'Ride', sport_type: 'Ride', gear_id: 'b-bike-1' },
        { id: 4, type: 'Walk', sport_type: 'Walk', gear_id: 'g-shoe-2' },
      ]), { status: 200 })
    }

    requestedGear.push(url)
    const gearId = new URL(url).pathname.split('/').pop()
    return new Response(JSON.stringify({
      id: gearId,
      name: `Shoe ${gearId}`,
      distance: 12500,
    }), { status: 200 })
  }

  const shoes = await provider.fetchShoes({ accessToken: 'test_token' })
  assert.deepEqual(shoes.map(shoe => shoe.id), ['g-shoe-1', 'g-shoe-2'])
  assert.equal(shoes[0].distance, 12500)
  assert.equal(requestedGear.length, 2)
})

test('skips gear records Strava can no longer find instead of failing the whole list', async () => {
  // Strava keeps gear_id references on old activities even after the gear was
  // deleted; /gear/{id} then answers 404 "Record Not Found". One stale gear
  // must not break the shoe list for all remaining shoes.
  const provider = createStravaProvider({ clientId: '123', clientSecret: 'secret', redirectUri: 'http://localhost/callback' })
  global.fetch = async url => {
    if (url.includes('/athlete/activities')) {
      return new Response(JSON.stringify([
        { id: 1, type: 'Run', sport_type: 'Run', gear_id: 'g-shoe-1' },
        { id: 2, type: 'Run', sport_type: 'Run', gear_id: 'g-deleted' },
        { id: 3, type: 'Walk', sport_type: 'Walk', gear_id: 'g-shoe-2' },
      ]), { status: 200 })
    }
    const gearId = new URL(url).pathname.split('/').pop()
    if (gearId === 'g-deleted') {
      return new Response(JSON.stringify({ message: 'Record Not Found', errors: [] }), { status: 404 })
    }
    return new Response(JSON.stringify({ id: gearId, name: `Shoe ${gearId}`, distance: 42000 }), { status: 200 })
  }

  const shoes = await provider.fetchShoes({ accessToken: 'test_token' })
  assert.deepEqual(shoes.map(shoe => shoe.id), ['g-shoe-1', 'g-shoe-2'])
})

test('stops paginating when Strava answers the page after the last one with 404', async () => {
  // Reproduces the production failure: an athlete with exactly 200 activities
  // fills page 1 completely, so the client asks for page 2. Strava does not
  // answer with an empty list there - it answers 404 "Record Not Found",
  // which used to abort the whole shoe list.
  const provider = createStravaProvider({ clientId: '123', clientSecret: 'secret', redirectUri: 'http://localhost/callback' })
  const requestedPages = []
  global.fetch = async url => {
    if (url.includes('/athlete/activities')) {
      const page = new URL(url).searchParams.get('page')
      requestedPages.push(page)
      if (page === '1') {
        const activities = Array.from({ length: 200 }, (_, index) => ({
          id: index + 1,
          type: 'Run',
          sport_type: 'Run',
          gear_id: index === 0 ? 'g-shoe-1' : null,
        }))
        return new Response(JSON.stringify(activities), { status: 200 })
      }
      return new Response(JSON.stringify({ message: 'Record Not Found', errors: [] }), { status: 404 })
    }
    const gearId = new URL(url).pathname.split('/').pop()
    return new Response(JSON.stringify({ id: gearId, name: `Shoe ${gearId}`, distance: 42000 }), { status: 200 })
  }

  const shoes = await provider.fetchShoes({ accessToken: 'test_token' })
  assert.deepEqual(shoes.map(shoe => shoe.id), ['g-shoe-1'])
  assert.deepEqual(requestedPages, ['1', '2'])
})

test('still reports a real activities failure instead of hiding it as an empty shoe list', async () => {
  const provider = createStravaProvider({ clientId: '123', clientSecret: 'secret', redirectUri: 'http://localhost/callback' })
  global.fetch = async url => {
    if (url.includes('/athlete/activities')) {
      return new Response(JSON.stringify({ message: 'Server Error', errors: [] }), { status: 500 })
    }
    return new Response(JSON.stringify({ id: 'g-1', name: 'Shoe', distance: 1 }), { status: 200 })
  }

  await assert.rejects(provider.fetchShoes({ accessToken: 'test_token' }), /Strava API error/)
})

test('allows creating a provider before Strava app credentials are configured', () => {
  const provider = createStravaProvider({ redirectUri: 'http://localhost/callback' })
  assert.throws(() => provider.getAuthUrl(), /STRAVA_CLIENT_ID/)
})

test('generates unique code_verifier and code_challenge per auth', () => {
  const provider = createStravaProvider({ clientId: '123', clientSecret: 'secret', redirectUri: 'http://localhost/callback' })
  const url1 = provider.getAuthUrl()
  const url2 = provider.getAuthUrl()
  // Each call should generate a new PKCE pair
  const challenge1 = url1.match(/code_challenge=([^&]+)/)[1]
  const challenge2 = url2.match(/code_challenge=([^&]+)/)[1]
  assert.notEqual(challenge1, challenge2)
})