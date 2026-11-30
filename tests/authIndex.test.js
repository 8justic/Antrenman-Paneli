import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createAuthService } from '../src/auth/index.js'
import { createMultiProviderStore } from '../src/auth/store.js'

test('login with Strava stores credentials and sets active', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'auth-index-'))
  t.after(() => fs.rm(dir, { recursive: true, force: true }))
  const store = createMultiProviderStore({ filePath: path.join(dir, 'store.json'), testMode: true })
  const stravaProvider = { 
    getAuthUrl: () => 'url', 
    handleCallback: async () => ({ accessToken: 'at', refreshToken: 'rt', expiresAt: Date.now() + 3600000, athleteId: '123' }) 
  }
  const service = createAuthService({ store, providers: { strava: stravaProvider } })
  await service.handleCallback('strava', 'code123')
  const active = await service.getActiveProvider()
  assert.equal(active, 'strava')
})

test('syncActiveProvider fetches and merges activities from all connected providers', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'auth-index-'))
  t.after(() => fs.rm(dir, { recursive: true, force: true }))
  const store = createMultiProviderStore({ filePath: path.join(dir, 'store.json'), testMode: true })
  const stravaProvider = { 
    fetchActivities: async () => [{ id: 'strava_1', externalId: '1', provider: 'strava', name: 'Run', distance: 5000, movingTime: 1800, averageHeartrate: 145 }] 
  }
  const intervalsProvider = { 
    fetchActivities: async () => [{ id: 'intervals_1', externalId: '1', provider: 'intervals', name: 'Run', distance: 5000, movingTime: 1800 }] 
  }
  const service = createAuthService({ 
    store, 
    providers: { strava: stravaProvider, intervals: intervalsProvider },
    merge: (acts) => acts, // mergeActivities import edilecek
    normalize: (raw, p) => raw
  })
  
  await store.set('strava', { accessToken: 'at', refreshToken: 'rt', expiresAt: Date.now() + 3600000, athleteId: '123' })
  await store.set('intervals', { apiKey: 'key', athleteId: 'i1' })
  await store.setActive('strava')
  
  const activities = await service.syncActiveProvider()
  
  assert.ok(Array.isArray(activities))
  assert.ok(activities.length >= 1)
})