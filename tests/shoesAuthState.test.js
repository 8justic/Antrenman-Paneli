import test from 'node:test'
import assert from 'node:assert/strict'
import { getStravaShoes, isStravaConfigured, isStravaConnected } from '../src/services/intervalsApi.js'

// The "Ayakkabılar" tab used to show a generic "connect" button even when no
// Strava API application was configured at all, so pressing it failed with an
// opaque error. These tests pin the three states the view depends on.
test.afterEach(() => {
  delete globalThis.window
})

test('outside the desktop app Strava is neither configured nor connected', async () => {
  globalThis.window = {}
  assert.equal(await isStravaConfigured(), false)
  assert.equal(await isStravaConnected(), false)
  await assert.rejects(() => getStravaShoes(), /masaüstü uygulamasında/)
})

test('reports an unconfigured Strava app without asking the auth service', async () => {
  let asked = false
  globalThis.window = {
    desktopApp: {
      isDesktop: true,
      auth: {
        isStravaConfigured: async () => false,
        isConnected: async () => {
          asked = true
          return false
        },
      },
    },
  }
  assert.equal(await isStravaConfigured(), false)
  assert.equal(asked, false, 'connection state must not be probed when the app is unconfigured')
})

test('reports configured and connected when the desktop bridge says so', async () => {
  globalThis.window = {
    desktopApp: {
      isDesktop: true,
      auth: {
        isStravaConfigured: async () => true,
        isConnected: async provider => provider === 'strava',
        getShoes: async () => [{ id: 'g1', name: 'Pegasus', distance: 120000 }],
      },
    },
  }
  assert.equal(await isStravaConfigured(), true)
  assert.equal(await isStravaConnected(), true)
  assert.deepEqual(await getStravaShoes(), [{ id: 'g1', name: 'Pegasus', distance: 120000 }])
})

test('older preload builds without the configure check are treated as configured', async () => {
  globalThis.window = {
    desktopApp: {
      isDesktop: true,
      auth: {
        isConnected: async () => false,
      },
    },
  }
  assert.equal(await isStravaConfigured(), true)
})
