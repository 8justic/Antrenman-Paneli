import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { getCredentialPaths } from '../server/appPaths.js'
import { createCredentialEncryption, parseEncryptionKey } from '../server/credentialEncryption.js'
import { createCredentialStore, migrateLegacyCredentials } from '../server/credentialStore.js'

const TEST_KEY = 'a'.repeat(64)
const silentLogger = { warn() {}, info() {}, error() {} }

async function createTempDir(t) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'fitness-dashboard-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  return directory
}

async function exists(filePath) {
  try {
    await fs.access(filePath)
    return true
  } catch {
    return false
  }
}

test('AES-256-GCM encrypts and decrypts without storing the plaintext key', async t => {
  const directory = await createTempDir(t)
  const keyFilePath = path.join(directory, 'credential.key')
  const filePath = path.join(directory, 'credentials.json')
  const encryption = createCredentialEncryption({
    keyFilePath,
    env: { CREDENTIAL_ENCRYPTION_KEY: TEST_KEY },
    logger: silentLogger,
  })
  const store = createCredentialStore({
    filePath,
    encrypt: encryption.encrypt,
    decrypt: encryption.decrypt,
    logger: silentLogger,
  })

  const saved = await store.save({ apiKey: 'super-secret-api-key', athleteId: 'i123456' })
  assert.equal(saved.encrypted, true)
  assert.equal(saved.configured, true)

  const raw = await fs.readFile(filePath, 'utf8')
  assert.equal(raw.includes('super-secret-api-key'), false)
  const parsed = JSON.parse(raw)
  assert.equal(parsed.encrypted, true)
  assert.match(parsed.apiKey, /^v1\./)

  const credentials = await store.get()
  assert.equal(credentials.apiKey, 'super-secret-api-key')
  assert.equal(credentials.athleteId, 'i123456')
  assert.equal(credentials.source, 'file')
  assert.equal(credentials.encrypted, true)
  assert.equal(await encryption.getKeySource(), 'env')
})

test('generates a key file and reuses it for later decryptions', async t => {
  const directory = await createTempDir(t)
  const keyFilePath = path.join(directory, 'credential.key')
  const first = createCredentialEncryption({ keyFilePath, env: {}, logger: silentLogger })
  const ciphertext = await first.encrypt('round-trip-secret')

  assert.equal(await exists(keyFilePath), true)
  assert.equal(await first.getKeySource(), 'file')
  assert.equal(await first.decrypt(ciphertext), 'round-trip-secret')

  const second = createCredentialEncryption({ keyFilePath, env: {}, logger: silentLogger })
  assert.equal(await second.decrypt(ciphertext), 'round-trip-secret')
})

test('migrates a legacy plaintext credentials file and deletes it after verification', async t => {
  const directory = await createTempDir(t)
  const legacyFilePath = path.join(directory, 'legacy', 'credentials.json')
  const filePath = path.join(directory, 'appdata', 'credentials.json')
  await fs.mkdir(path.dirname(legacyFilePath), { recursive: true })
  await fs.writeFile(legacyFilePath, JSON.stringify({
    version: 1,
    encrypted: false,
    apiKey: 'legacy-secret-key',
    athleteId: 'i777777',
  }), 'utf8')

  const encryption = createCredentialEncryption({
    keyFilePath: path.join(directory, 'credential.key'),
    env: { CREDENTIAL_ENCRYPTION_KEY: TEST_KEY },
    logger: silentLogger,
  })
  const store = createCredentialStore({
    filePath,
    legacyFilePath,
    encrypt: encryption.encrypt,
    decrypt: encryption.decrypt,
    logger: silentLogger,
  })

  assert.equal(await migrateLegacyCredentials({ legacyFilePath, store, logger: silentLogger }), true)
  assert.equal(await exists(legacyFilePath), false)
  assert.equal(await exists(filePath), true)

  const raw = await fs.readFile(filePath, 'utf8')
  assert.equal(raw.includes('legacy-secret-key'), false)
  assert.equal(JSON.parse(raw).encrypted, true)

  const credentials = await store.get()
  assert.equal(credentials.apiKey, 'legacy-secret-key')
  assert.equal(credentials.athleteId, 'i777777')
  assert.equal(credentials.source, 'file')
})

test('keeps the legacy file when the encrypted target cannot be written', async t => {
  const directory = await createTempDir(t)
  const legacyFilePath = path.join(directory, 'legacy', 'credentials.json')
  await fs.mkdir(path.dirname(legacyFilePath), { recursive: true })
  await fs.writeFile(legacyFilePath, JSON.stringify({
    encrypted: false,
    apiKey: 'legacy-secret-key',
    athleteId: 'i777777',
  }), 'utf8')

  const blockedParent = path.join(directory, 'blocked-parent')
  await fs.writeFile(blockedParent, 'not a directory', 'utf8')

  const encryption = createCredentialEncryption({
    keyFilePath: path.join(directory, 'credential.key'),
    env: { CREDENTIAL_ENCRYPTION_KEY: TEST_KEY },
    logger: silentLogger,
  })
  const store = createCredentialStore({
    filePath: path.join(blockedParent, 'credentials.json'),
    legacyFilePath,
    encrypt: encryption.encrypt,
    decrypt: encryption.decrypt,
    logger: silentLogger,
  })

  assert.equal(await migrateLegacyCredentials({ legacyFilePath, store, logger: silentLogger }), false)
  assert.equal(await exists(legacyFilePath), true)
})

test('tampered ciphertext is rejected without crashing the store', async t => {
  const directory = await createTempDir(t)
  const filePath = path.join(directory, 'credentials.json')
  const encryption = createCredentialEncryption({
    keyFilePath: path.join(directory, 'credential.key'),
    env: { CREDENTIAL_ENCRYPTION_KEY: TEST_KEY },
    logger: silentLogger,
  })
  const store = createCredentialStore({
    filePath,
    encrypt: encryption.encrypt,
    decrypt: encryption.decrypt,
    logger: silentLogger,
    env: {}, // Mock env to avoid picking up system INTERVALS_API_KEY
  })
  await store.save({ apiKey: 'secret-key-value', athleteId: 'i123456' })

  const parsed = JSON.parse(await fs.readFile(filePath, 'utf8'))
  parsed.apiKey = `${parsed.apiKey.slice(0, -4)}AAAA`
  await fs.writeFile(filePath, JSON.stringify(parsed), 'utf8')

  const freshStore = createCredentialStore({
    filePath,
    encrypt: encryption.encrypt,
    decrypt: encryption.decrypt,
    logger: silentLogger,
    env: {}, // Mock env to avoid picking up system INTERVALS_API_KEY
  })
  assert.equal(await freshStore.get(), null)
})

test('clear removes both the encrypted file and the legacy file', async t => {
  const directory = await createTempDir(t)
  const filePath = path.join(directory, 'appdata', 'credentials.json')
  const legacyFilePath = path.join(directory, 'legacy', 'credentials.json')
  await fs.mkdir(path.dirname(legacyFilePath), { recursive: true })
  await fs.writeFile(legacyFilePath, JSON.stringify({
    encrypted: false,
    apiKey: 'legacy-secret-key',
    athleteId: 'i777777',
  }), 'utf8')

  const encryption = createCredentialEncryption({
    keyFilePath: path.join(directory, 'credential.key'),
    env: { CREDENTIAL_ENCRYPTION_KEY: TEST_KEY },
    logger: silentLogger,
  })
  const store = createCredentialStore({
    filePath,
    legacyFilePath,
    encrypt: encryption.encrypt,
    decrypt: encryption.decrypt,
    logger: silentLogger,
    env: {}, // Mock env to avoid picking up system INTERVALS_API_KEY
  })
  await store.save({ apiKey: 'new-secret-key', athleteId: 'i123456' })

  await store.clear()
  assert.equal(await exists(filePath), false)
  assert.equal(await exists(legacyFilePath), false)
  assert.deepEqual(await store.info(), {
    configured: false,
    athleteId: '',
    source: '',
    encrypted: false,
  })
})

test('app paths use an isolated override and disable legacy migration', () => {
  const overridden = getCredentialPaths({
    rootDir: path.join('C:', 'app'),
    platform: 'win32',
    env: { FITNESS_DASHBOARD_DATA_DIR: path.join('C:', 'temp', 'fitness-data') },
  })
  assert.equal(overridden.filePath, path.join('C:', 'temp', 'fitness-data', 'credentials.json'))
  assert.equal(overridden.legacyFilePath, '')

  const windowsDefault = getCredentialPaths({
    rootDir: path.join('C:', 'app'),
    platform: 'win32',
    env: { APPDATA: path.join('C:', 'Users', 'test', 'AppData', 'Roaming') },
  })
  assert.equal(
    windowsDefault.filePath,
    path.join('C:', 'Users', 'test', 'AppData', 'Roaming', 'fitness-dashboard', 'credentials.json'),
  )
  assert.equal(windowsDefault.legacyFilePath, path.join('C:', 'app', '.local', 'credentials.json'))
})

test('parseEncryptionKey rejects malformed keys', () => {
  assert.throws(() => parseEncryptionKey('not-a-key'), /64 haneli hex|32 bayt/)
  assert.equal(parseEncryptionKey(TEST_KEY).length, 32)
  assert.equal(parseEncryptionKey(Buffer.alloc(32, 7).toString('base64')).length, 32)
})

test('credential files are written with restrictive permissions', async t => {
  const directory = await createTempDir(t)
  const keyFilePath = path.join(directory, 'credential.key')
  const filePath = path.join(directory, 'credentials.json')
  const encryption = createCredentialEncryption({
    keyFilePath,
    env: {},
    logger: silentLogger,
  })
  const store = createCredentialStore({
    filePath,
    encrypt: encryption.encrypt,
    decrypt: encryption.decrypt,
    logger: silentLogger,
  })
  await store.save({ apiKey: 'secret-key-value', athleteId: 'i123456' })
  assert.equal(await exists(keyFilePath), true)
  assert.equal(await exists(filePath), true)
  if (process.platform !== 'win32') {
    const keyStat = await fs.stat(keyFilePath)
    const fileStat = await fs.stat(filePath)
    assert.equal(keyStat.mode & 0o777, 0o600)
    assert.equal(fileStat.mode & 0o777, 0o600)
  }
})
