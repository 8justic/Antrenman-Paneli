import fs from 'node:fs/promises'
import path from 'node:path'

const FILE_VERSION = 1

export function createCredentialStore({
  filePath,
  legacyFilePath = '',
  encrypt,
  decrypt,
  env = process.env,
  logger = console,
} = {}) {
  if (typeof filePath !== 'string' || !filePath) {
    throw new TypeError('Kimlik dosyası yolu gerekir.')
  }

  let cached = null
  let loaded = false

  async function readFromFile() {
    let raw
    try {
      raw = await fs.readFile(filePath, 'utf8')
    } catch (error) {
      if (error.code !== 'ENOENT') {
        logger.warn?.(`Kimlik dosyası okunamadı: ${error.message}`)
      }
      return null
    }

    try {
      const parsed = JSON.parse(raw)
      const apiKey = parsed?.encrypted
        ? decrypt
          ? await decrypt(String(parsed?.apiKey || ''))
          : ''
        : String(parsed?.apiKey || '')
      const athleteId = String(parsed?.athleteId || '').trim()

      if (!apiKey || !athleteId) {
        return null
      }

      return {
        apiKey,
        athleteId,
        source: 'file',
        encrypted: Boolean(parsed.encrypted),
      }
    } catch (error) {
      logger.warn?.(`Kimlik dosyası geçersiz: ${error.message}`)
      return null
    }
  }

  function readFromEnv() {
    const apiKey = String(env?.INTERVALS_API_KEY || '').trim()
    const athleteId = String(env?.INTERVALS_ATHLETE_ID || '').trim()
    return apiKey && athleteId
      ? { apiKey, athleteId, source: 'env', encrypted: false }
      : null
  }

  async function get() {
    if (!loaded) {
      cached = (await readFromFile()) || readFromEnv()
      loaded = true
    }
    return cached
  }

  async function save({ apiKey, athleteId } = {}) {
    const key = String(apiKey || '').trim()
    const athlete = String(athleteId || '').trim()

    if (!key || !athlete) {
      throw new TypeError('API anahtarı ve sporcu ID gerekir.')
    }

    await fs.mkdir(path.dirname(filePath), { recursive: true })
    const payload = encrypt
      ? { version: FILE_VERSION, encrypted: true, apiKey: await encrypt(key), athleteId: athlete }
      : { version: FILE_VERSION, encrypted: false, apiKey: key, athleteId: athlete }
    const temporaryPath = `${filePath}.tmp`

    await fs.writeFile(temporaryPath, JSON.stringify(payload, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    })
    await fs.rename(temporaryPath, filePath)
    try {
      await fs.chmod(filePath, 0o600)
    } catch {
      // Windows'ta chmod desteklenmez; dosya kullanıcı profilinde kalır.
    }

    cached = { apiKey: key, athleteId: athlete, source: 'file', encrypted: Boolean(encrypt) }
    loaded = true
    return toPublic(cached)
  }

  async function clear() {
    for (const targetPath of [filePath, legacyFilePath].filter(Boolean)) {
      try {
        await fs.rm(targetPath, { force: true })
      } catch (error) {
        logger.warn?.(`Kimlik dosyası silinemedi: ${error.message}`)
      }
    }
    // Ortam değişkenleri varsa onlar yeniden devreye girer.
    cached = readFromEnv()
    loaded = true
  }

  async function reload() {
    cached = null
    loaded = false
  }

  return {
    filePath,
    get,
    save,
    clear,
    reload,
    info: async () => toPublic(await get()),
    // Re-encrypt stored credentials with a new encryption key.
    // Call this after rotating the encryption key.
    async reEncrypt() {
      const current = await get()
      if (!current || current.source !== 'file') {
        return { reencrypted: false, reason: 'no_file_credentials' }
      }
      // Save with the new encryption (encrypt function will use the new key)
      await save({ apiKey: current.apiKey, athleteId: current.athleteId })
      return { reencrypted: true, athleteId: current.athleteId }
    },
  }
}

export async function migrateLegacyCredentials({ legacyFilePath, store, logger = console } = {}) {
  if (!legacyFilePath || !store) return false

  let raw
  try {
    raw = await fs.readFile(legacyFilePath, 'utf8')
  } catch (error) {
    if (error.code !== 'ENOENT') {
      logger.warn?.(`Eski kimlik dosyası okunamadı: ${error.message}`)
    }
    return false
  }

  try {
    const parsed = JSON.parse(raw)
    if (parsed?.encrypted === true) return false

    const apiKey = String(parsed?.apiKey || '').trim()
    const athleteId = String(parsed?.athleteId || '').trim()
    if (!apiKey || !athleteId) return false

    const targetExists = await pathExists(store.filePath)
    if (!targetExists) {
      await store.save({ apiKey, athleteId })
      await store.reload()
      const saved = await store.get()
      if (!saved || saved.source !== 'file' || saved.apiKey !== apiKey || saved.athleteId !== athleteId) {
        throw new Error('Yeni şifreli kimlik dosyası doğrulanamadı.')
      }
    } else {
      await store.reload()
      const current = await store.get()
      if (!current || current.source !== 'file' || !current.apiKey || !current.athleteId) {
        throw new Error('Mevcut şifreli kimlik dosyası okunamadı.')
      }
    }

    await fs.rm(legacyFilePath, { force: true })
    logger.info?.('Eski düz metin kimlik dosyası şifrelenerek taşındı ve silindi.')
    return true
  } catch (error) {
    logger.warn?.(`Eski kimlik dosyası taşınamadı: ${error.message}`)
    return false
  }
}

async function pathExists(filePath) {
  try {
    await fs.access(filePath)
    return true
  } catch {
    return false
  }
}

export function toPublic(credentials) {
  return {
    configured: Boolean(credentials?.apiKey && credentials?.athleteId),
    athleteId: credentials?.athleteId || '',
    source: credentials?.source || '',
    encrypted: Boolean(credentials?.encrypted),
  }
}