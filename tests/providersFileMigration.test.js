import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { migrateProvidersFile } from '../src/auth/providersFileMigration.js'

async function tempDir(t) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'providers-migration-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  return directory
}

test('copies legacy v2 providers out of credentials.json into providers.json', async t => {
  const directory = await tempDir(t)
  const credentialsFilePath = path.join(directory, 'credentials.json')
  const providersFilePath = path.join(directory, 'providers.json')

  const legacy = {
    version: 2,
    providers: { strava: { accessToken: 'v1.AAAA.QQ==.CCCC' } },
    activeProvider: 'strava',
  }
  await fs.writeFile(credentialsFilePath, JSON.stringify(legacy), 'utf8')

  assert.equal(await migrateProvidersFile({ credentialsFilePath, providersFilePath }), true)
  const migrated = JSON.parse(await fs.readFile(providersFilePath, 'utf8'))
  assert.deepEqual(migrated, legacy)

  // Non-destructive: the original v1 file is untouched.
  const original = JSON.parse(await fs.readFile(credentialsFilePath, 'utf8'))
  assert.deepEqual(original, legacy)
})

test('does not overwrite an existing providers.json', async t => {
  const directory = await tempDir(t)
  const credentialsFilePath = path.join(directory, 'credentials.json')
  const providersFilePath = path.join(directory, 'providers.json')

  await fs.writeFile(
    credentialsFilePath,
    JSON.stringify({ version: 2, providers: { strava: { accessToken: 'old' } } }),
    'utf8',
  )
  await fs.writeFile(
    providersFilePath,
    JSON.stringify({ version: 2, providers: { strava: { accessToken: 'current' } } }),
    'utf8',
  )

  assert.equal(await migrateProvidersFile({ credentialsFilePath, providersFilePath }), false)
  const migrated = JSON.parse(await fs.readFile(providersFilePath, 'utf8'))
  assert.equal(migrated.providers.strava.accessToken, 'current')
})

test('ignores a v1 Intervals credential file and missing files', async t => {
  const directory = await tempDir(t)
  const credentialsFilePath = path.join(directory, 'credentials.json')
  const providersFilePath = path.join(directory, 'providers.json')

  await fs.writeFile(credentialsFilePath, JSON.stringify({ version: 1, apiKey: 'x' }), 'utf8')
  assert.equal(await migrateProvidersFile({ credentialsFilePath, providersFilePath }), false)

  assert.equal(
    await migrateProvidersFile({
      credentialsFilePath: path.join(directory, 'missing.json'),
      providersFilePath,
    }),
    false,
  )
})
