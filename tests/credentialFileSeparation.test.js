import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { getCredentialPaths } from '../server/appPaths.js'
import { createCredentialStore } from '../server/credentialStore.js'
import { createMultiProviderStore } from '../src/auth/store.js'

const silentLogger = { warn() {}, info() {}, error() {} }

// The desktop app runs two credential stores against the same app-data
// directory: the embedded server keeps Intervals.icu credentials in v1 form,
// while the auth layer keeps multi-provider (Strava) tokens in v2 form. If they
// pointed at the same file, saving one would wipe the other and the "Ayakkabılar"
// tab would report "Strava hesabı bağlı değil" after any settings save.
test('Intervals (v1) and multi-provider (v2) stores use separate files', async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'fitness-creds-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))

  const paths = getCredentialPaths({
    platform: 'win32',
    env: { APPDATA: directory, FITNESS_DASHBOARD_DATA_DIR: directory },
    homeDir: directory,
    rootDir: '',
  })

  assert.equal(typeof paths.multiFilePath, 'string', 'appPaths must expose multiFilePath')
  assert.notEqual(paths.multiFilePath, paths.filePath, 'stores must not share a file')

  const encryption = {
    encrypt: async value => `v1.AAAA.${Buffer.from(String(value)).toString('base64')}.CCCC`,
    decrypt: async value => Buffer.from(String(value).split('.')[2] || '', 'base64').toString(),
  }

  const intervals = createCredentialStore({
    filePath: paths.filePath,
    encrypt: encryption.encrypt,
    decrypt: encryption.decrypt,
    logger: silentLogger,
  })
  const providers = createMultiProviderStore({
    filePath: paths.multiFilePath,
    keyFilePath: paths.keyPath,
    testMode: true,
    logger: silentLogger,
  })

  await intervals.save({ apiKey: 'INTERVALS_SECRET', athleteId: 'i123456' })
  await providers.set('strava', {
    accessToken: 'AT',
    refreshToken: 'RT',
    expiresAt: Date.now() + 3_600_000,
    athleteId: '999',
  })

  // Saving Strava must not destroy the Intervals credentials.
  const reloadedIntervals = createCredentialStore({
    filePath: paths.filePath,
    encrypt: encryption.encrypt,
    decrypt: encryption.decrypt,
    logger: silentLogger,
  })
  const intervalsCreds = await reloadedIntervals.get()
  assert.equal(intervalsCreds?.athleteId, 'i123456')
  assert.equal(intervalsCreds?.apiKey, 'INTERVALS_SECRET')

  // Saving Intervals settings must not destroy the Strava tokens.
  await reloadedIntervals.save({ apiKey: 'INTERVALS_SECRET_2', athleteId: 'i123456' })
  const reloadedProviders = createMultiProviderStore({
    filePath: paths.multiFilePath,
    keyFilePath: paths.keyPath,
    testMode: true,
    logger: silentLogger,
  })
  const strava = await reloadedProviders.get('strava')
  assert.equal(strava?.accessToken, 'AT', 'Strava tokens must survive an Intervals settings save')
})
