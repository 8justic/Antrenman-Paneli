import fs from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'

const FILE_VERSION = 2

// Electron safeStorage wrapper - works in both Electron main and renderer (via preload)
// In server context, falls back to AES-256-GCM with key file
async function createSafeStorageEncryptDecrypt({ keyFilePath, logger = console, testMode = false } = {}) {
  // Test mode: simple base64 encoding (not real encryption, but works for tests)
  if (testMode) {
    logger?.info?.('Using test mode encryption (base64)')
    return {
      encrypt: async (value) => Buffer.from(String(value)).toString('base64'),
      decrypt: async (value) => Buffer.from(String(value), 'base64').toString('utf8'),
    }
  }

  // Try Electron safeStorage first
  let safeStorage = null
  try {
    const { createRequire } = await import('node:module')
    const require = createRequire(import.meta.url)
    safeStorage = require('electron').safeStorage
  } catch {
    // Not in Electron context
  }

  if (safeStorage && await safeStorage.isAsyncEncryptionAvailable()) {
    logger?.info?.('Using Electron safeStorage (DPAPI) for credential encryption')
    return {
      encrypt: async (value) => {
        const encrypted = await safeStorage.encryptStringAsync(value)
        return encrypted.toString('base64')
      },
      decrypt: async (value) => {
        const decrypted = await safeStorage.decryptStringAsync(Buffer.from(value, 'base64'))
        return decrypted.result
      },
    }
  }

  // Fallback: AES-256-GCM with key file (server context)
  if (!keyFilePath) {
    throw new TypeError('Sifreleme anahtari dosya yolu gerekir (non-Electron context).')
  }

  const ALGORITHM = 'aes-256-gcm'
  const KEY_BYTES = 32
  const IV_BYTES = 12
  const PAYLOAD_VERSION = 'v1'

  function parseEncryptionKey(value) {
    const text = String(value || '').trim()
    if (!text) return null
    const normalized = text.startsWith('base64:') ? text.slice('base64:'.length).trim() : text
    if (/^[a-f0-9]{64}$/i.test(normalized)) {
      return Buffer.from(normalized, 'hex')
    }
    const decoded = Buffer.from(normalized, 'base64')
    if (decoded.length === KEY_BYTES) {
      return decoded
    }
    throw new TypeError('CREDENTIAL_ENCRYPTION_KEY 64 haneli hex veya 32 baytlik base64 olmalidir.')
  }

  let keyPromise = null

  async function readStoredKey() {
    const stored = (await fs.readFile(keyFilePath, 'utf8')).trim()
    const key = parseEncryptionKey(stored)
    if (!key) throw new Error('Sifreleme anahtari dosyasi bos.')
    return key
  }

  async function loadKey() {
    const envKey = parseEncryptionKey(process.env.CREDENTIAL_ENCRYPTION_KEY)
    if (envKey) {
      return { key: envKey, source: 'env' }
    }

    try {
      return { key: await readStoredKey(), source: 'file' }
    } catch (error) {
      if (error.code !== 'ENOENT') {
        console.warn?.(`Sifreleme anahtari okunamadi: ${error.message}`)
      }
    }

    await fs.mkdir(path.dirname(keyFilePath), { recursive: true })
    const generated = crypto.randomBytes(KEY_BYTES)
    try {
      await fs.writeFile(keyFilePath, generated.toString('base64'), {
        encoding: 'utf8',
        mode: 0o600,
        flag: 'wx',
      })
      return { key: generated, source: 'file' }
    } catch (error) {
      if (error.code !== 'EEXIST') throw error
      return { key: await readStoredKey(), source: 'file' }
    }
  }

  function getKey() {
    keyPromise ||= loadKey()
    return keyPromise
  }

  async function encrypt(plaintext) {
    const { key } = await getKey()
    const iv = crypto.randomBytes(IV_BYTES)
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv)
    const ciphertext = Buffer.concat([
      cipher.update(String(plaintext), 'utf8'),
      cipher.final(),
    ])
    const tag = cipher.getAuthTag()
    return [
      PAYLOAD_VERSION,
      iv.toString('base64'),
      tag.toString('base64'),
      ciphertext.toString('base64'),
    ].join('.')
  }

  async function decrypt(payload) {
    const parts = String(payload || '').split('.')
    if (parts.length !== 4 || parts[0] !== PAYLOAD_VERSION) {
      throw new Error('Sifreli kimlik bicimi gecersiz.')
    }

    const { key } = await getKey()
    const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(parts[1], 'base64'))
    decipher.setAuthTag(Buffer.from(parts[2], 'base64'))
    return Buffer.concat([
      decipher.update(Buffer.from(parts[3], 'base64')),
      decipher.final(),
    ]).toString('utf8')
  }

  return { encrypt, decrypt }
}

export function createMultiProviderStore({
  filePath,
  legacyFilePath = '',
  keyFilePath,
  logger = console,
  // Test mode: uses a simple in-memory encryption for testing
  testMode = false,
} = {}) {
  if (typeof filePath !== 'string' || !filePath) {
    throw new TypeError('Kimlik dosyasi yolu gerekli.')
  }

  let encryption = null
  let migrationDone = false

  async function initEncryption() {
    if (!encryption) {
      encryption = await createSafeStorageEncryptDecrypt({ 
        keyFilePath, 
        logger,
        testMode,
      })
    }
  }

  async function encryptValue(value) {
    if (!value) return value
    // Encrypt individual string values
    return encryption.encrypt(String(value))
  }

  async function decryptValue(value) {
    if (!value) return value
    try {
      return await encryption.decrypt(String(value))
    } catch {
      return value // Return as-is if decryption fails (might be unencrypted)
    }
  }

  async function encryptProvider(provider) {
    const encrypted = { ...provider }
    for (const key of Object.keys(provider)) {
      if (typeof provider[key] === 'string' && provider[key] && !['provider', 'source'].includes(key)) {
        encrypted[key] = await encryptValue(provider[key])
      }
    }
    return encrypted
  }

  async function decryptProvider(provider) {
    const decrypted = { ...provider }
    for (const key of Object.keys(provider)) {
      if (typeof provider[key] === 'string' && provider[key] && !['provider', 'source'].includes(key)) {
        decrypted[key] = await decryptValue(provider[key])
      }
    }
    return decrypted
  }

  async function loadFromFile() {
    let raw
    try {
      raw = await fs.readFile(filePath, 'utf8')
    } catch (error) {
      if (error.code !== 'ENOENT') {
        logger.warn?.(`Kimlik dosyasi okunamadi: ${error.message}`)
      }
      return null
    }

    try {
      const parsed = JSON.parse(raw)
      if (parsed.version !== FILE_VERSION) {
        logger.warn?.(`Kimlik dosyasi versiyon uyusmazligi: ${parsed.version} vs ${FILE_VERSION}`)
      }

      const providers = {}
      for (const [providerName, providerData] of Object.entries(parsed.providers || {})) {
        providers[providerName] = await decryptProvider(providerData)
      }

      return {
        version: parsed.version,
        providers,
        activeProvider: parsed.activeProvider || null,
        lastSync: parsed.lastSync || {},
      }
    } catch (error) {
      logger.warn?.(`Kimlik dosyasi gecersiz: ${error.message}`)
      return null
    }
  }

  async function saveToFile(data) {
    await fs.mkdir(path.dirname(filePath), { recursive: true })
    
    const providers = {}
    for (const [providerName, providerData] of Object.entries(data.providers || {})) {
      providers[providerName] = await encryptProvider(providerData)
    }

    const payload = {
      version: FILE_VERSION,
      providers,
      activeProvider: data.activeProvider || null,
      lastSync: data.lastSync || {},
    }

    const temporaryPath = `${filePath}.tmp`
    await fs.writeFile(temporaryPath, JSON.stringify(payload, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    })
    await fs.rename(temporaryPath, filePath)
    try {
      await fs.chmod(filePath, 0o600)
    } catch {
      // Windows'ta chmod desteklenmez
    }
  }

  async function migrateV1ToV2() {
    if (migrationDone || !legacyFilePath) return false

    let raw
    try {
      raw = await fs.readFile(legacyFilePath, 'utf8')
    } catch (error) {
      if (error.code !== 'ENOENT') {
        logger.warn?.(`Eski kimlik dosyasi okunamadi: ${error.message}`)
      }
      return false
    }

    try {
      const parsed = JSON.parse(raw)
      // v1 format: { apiKey, athleteId, encrypted: true, source }
      if (parsed?.encrypted !== true) return false

      const apiKey = String(parsed?.apiKey || '').trim()
      const athleteId = String(parsed?.athleteId || '').trim()
      if (!apiKey || !athleteId) return false

      // Check if v2 file already exists and has data
      const existing = await loadFromFile()
      if (existing && existing.providers.intervals) {
        // Already migrated
        migrationDone = true
        return existing
      }

      await initEncryption()
      
      const data = {
        version: FILE_VERSION,
        providers: {
          intervals: {
            provider: 'intervals',
            source: parsed.source || 'file',
            apiKey,
            athleteId,
            connectedAt: new Date().toISOString(),
          },
        },
        activeProvider: 'intervals',
        lastSync: {},
      }

      await saveToFile(data)
      migrationDone = true
      
      // Update cached data so subsequent calls see migrated data
      cachedData = data
      
      logger.info?.('Eski kimlik dosyasi v2 formatina tasindi (intervals.icu provider olarak).')
      
      // Legacy dosyasini sil (basarili tasima sonrasi)
      try {
        await fs.rm(legacyFilePath, { force: true })
      } catch (e) {
        logger.warn?.(`Eski kimlik dosyasi silinemedi: ${e.message}`)
      }
      
      return data
    } catch (error) {
      logger.warn?.(`v1->v2 tasinma hatasi: ${error.message}`)
      return null
    }
  }

  let cachedData = null
  let loaded = false

  async function getData() {
    if (!loaded) {
      // Once: initialize encryption and attempt migration
      await initEncryption()
      const migratedData = await migrateV1ToV2()
      
      if (migratedData) {
        cachedData = migratedData
      } else {
        cachedData = await loadFromFile() || {
          version: FILE_VERSION,
          providers: {},
          activeProvider: null,
          lastSync: {},
        }
      }
      loaded = true
    }
    return cachedData
  }

  async function get(providerName) {
    const data = await getData()
    return data.providers[providerName] || null
  }

  async function set(providerName, credentials) {
    await initEncryption()
    const data = await getData()
    
    const providerData = {
      provider: providerName,
      source: credentials.source || 'oauth',
      connectedAt: credentials.connectedAt || new Date().toISOString(),
      ...credentials,
    }
    
    data.providers[providerName] = providerData
    await saveToFile(data)
    cachedData = data
    return toPublic(providerData)
  }

  async function deleteProvider(providerName) {
    const data = await getData()
    delete data.providers[providerName]
    if (data.activeProvider === providerName) {
      data.activeProvider = null
    }
    delete data.lastSync[providerName]
    await saveToFile(data)
    cachedData = data
  }

  async function setActive(providerName) {
    const data = await getData()
    if (!data.providers[providerName]) {
      throw new Error(`Provider bulunamadi: ${providerName}`)
    }
    data.activeProvider = providerName
    await saveToFile(data)
    cachedData = data
  }

  async function updateLastSync(providerName, timestamp = new Date().toISOString()) {
    const data = await getData()
    data.lastSync[providerName] = timestamp
    await saveToFile(data)
    cachedData = data
  }

  async function getAll() {
    const data = await getData()
    const result = {}
    for (const [name, provider] of Object.entries(data.providers)) {
      result[name] = toPublic(provider)
    }
    return result
  }

  function toPublic(provider) {
    if (!provider) return null
    return {
      configured: true,
      athleteId: provider.athleteId || '',
      source: provider.source || '',
      connectedAt: provider.connectedAt || '',
      // Token'lar maskelenir
      hasAccessToken: Boolean(provider.accessToken),
      hasRefreshToken: Boolean(provider.refreshToken),
      hasApiKey: Boolean(provider.apiKey),
    }
  }

  async function info() {
    const data = await getData()
    const providers = {}
    for (const [name, provider] of Object.entries(data.providers)) {
      providers[name] = toPublic(provider)
    }
    return {
      version: data.version,
      providers,
      activeProvider: data.activeProvider,
      lastSync: data.lastSync,
    }
  }

  return {
    filePath,
    get,
    set,
    delete: deleteProvider,
    setActive,
    updateLastSync,
    getAll,
    info,
    // Migration helper for server
    migrateV1ToV2: async () => {
      await initEncryption()
      return migrateV1ToV2()
    },
  }
}