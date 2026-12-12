import assert from 'node:assert/strict'
import test from 'node:test'
import { startDashboardServer, closeServer } from '../server/start.js'

test('Strava OAuth callback is reachable without the desktop app token and forwards state', async t => {
  const calls = []
  const started = await startDashboardServer({
    credentialStore: {
      get: async () => null,
      info: async () => ({ configured: false, athleteId: '' }),
    },
    authToken: 'desktop-session-token',
    onStravaCallback: async values => calls.push(values),
  })
  t.after(() => closeServer(started.server))

  const response = await fetch(
    `${started.url}/api/auth/strava/callback?code=auth-code&state=oauth-state`,
  )

  assert.equal(response.status, 200)
  assert.match(await response.text(), /Strava connected/)
  assert.deepEqual(calls, [{ code: 'auth-code', state: 'oauth-state' }])
})

test('Strava OAuth callback rejects responses without state', async t => {
  const started = await startDashboardServer({
    credentialStore: {
      get: async () => null,
      info: async () => ({ configured: false, athleteId: '' }),
    },
    authToken: 'desktop-session-token',
    onStravaCallback: async () => assert.fail('callback should not run without state'),
  })
  t.after(() => closeServer(started.server))

  const response = await fetch(`${started.url}/api/auth/strava/callback?code=auth-code`)

  assert.equal(response.status, 400)
})
