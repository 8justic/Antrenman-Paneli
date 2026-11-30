import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { createMultiProviderStore } from '../src/auth/store.js'

test('creates empty multi-provider store', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'auth-store-'))
  const filePath = path.join(dir, 'creds.json')
  try {
    const store = createMultiProviderStore({ filePath, testMode: true })
    const info = await store.info()
    assert.deepEqual(info, { version: 2, providers: {}, activeProvider: null, lastSync: {} })
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('stores and retrieves Strava credentials with encryption', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'auth-store-'))
  const filePath = path.join(dir, 'creds.json')
  try {
    const store = createMultiProviderStore({ filePath, testMode: true })
    await store.set('strava', { accessToken: 'strava_at', refreshToken: 'strava_rt', expiresAt: 1234567890, athleteId: '123' })
    const creds = await store.get('strava')
    assert.equal(creds.accessToken, 'strava_at')
    assert.equal(creds.refreshToken, 'strava_rt')
    assert.equal(creds.expiresAt, 1234567890)
    assert.equal(creds.athleteId, '123')
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('sets and gets active provider', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'auth-store-'))
  const filePath = path.join(dir, 'creds.json')
  try {
    const store = createMultiProviderStore({ filePath, testMode: true })
    await store.set('strava', { accessToken: 'a', refreshToken: 'r', expiresAt: 1, athleteId: '1' })
    await store.set('intervals', { apiKey: 'key', athleteId: 'i1' })
    await store.setActive('strava')
    assert.equal((await store.info()).activeProvider, 'strava')
    await store.setActive('intervals')
    assert.equal((await store.info()).activeProvider, 'intervals')
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('migrates v1 intervals credentials to v2 format', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'auth-store-'))
  const v1Path = path.join(dir, 'legacy-v1.json')
  const v2Path = path.join(dir, 'creds.json')
  try {
    // v1 format yaz
    await fs.writeFile(v1Path, JSON.stringify({ apiKey: 'test_key', athleteId: 'i123', encrypted: true, source: 'file' }), 'utf8')
    
    const store = createMultiProviderStore({ filePath: v2Path, legacyFilePath: v1Path, testMode: true })
    const info = await store.info()
    
    assert.equal(info.providers.intervals?.athleteId, 'i123')
    assert.equal(info.providers.intervals?.hasApiKey, true)
    assert.equal(info.activeProvider, 'intervals')
    assert.equal(info.version, 2)
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('deletes a provider and clears active if it was active', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'auth-store-'))
  const filePath = path.join(dir, 'creds.json')
  try {
    const store = createMultiProviderStore({ filePath, testMode: true })
    await store.set('strava', { accessToken: 'a', refreshToken: 'r', expiresAt: 1, athleteId: '1' })
    await store.setActive('strava')
    await store.delete('strava')
    const info = await store.info()
    assert.equal(info.providers.strava, undefined)
    assert.equal(info.activeProvider, null)
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('lastSync tracking works', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'auth-store-'))
  const filePath = path.join(dir, 'creds.json')
  try {
    const store = createMultiProviderStore({ filePath, testMode: true })
    await store.set('strava', { accessToken: 'a', refreshToken: 'r', expiresAt: 1, athleteId: '1' })
    const now = new Date().toISOString()
    await store.updateLastSync('strava', now)
    const info = await store.info()
    assert.equal(info.lastSync.strava, now)
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('credentials are encrypted on disk', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'auth-store-'))
  const filePath = path.join(dir, 'creds.json')
  try {
    const store = createMultiProviderStore({ filePath, testMode: true })
    await store.set('strava', { accessToken: 'secret_token_123', refreshToken: 'secret_rt', expiresAt: 1, athleteId: '123' })
    
    const raw = await fs.readFile(filePath, 'utf8')
    const parsed = JSON.parse(raw)
    // Token'lar şifreli olmalı (düz metin görünmemeli)
    assert.equal(raw.includes('secret_token_123'), false)
    assert.equal(raw.includes('secret_rt'), false)
    // Provider objesi var mı
    assert.ok(parsed.providers?.strava)
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})