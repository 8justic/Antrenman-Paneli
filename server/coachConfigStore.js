import fs from 'node:fs/promises'
import path from 'node:path'

const FILE_VERSION = 1

function toPublic(config) {
  return {
    configured: Boolean(config?.endpoint && config?.model),
    endpoint: config?.endpoint || '',
    model: config?.model || '',
    hasApiKey: Boolean(config?.apiKey),
    source: config?.source || '',
  }
}

function readOptionalText(value, label) {
  if (value === undefined) return undefined
  if (typeof value !== 'string') throw new TypeError(`${label} metin olmalı.`)
  return value.trim()
}

/**
 * AI koç LLM yapılandırmasını (endpoint, model, API anahtarı) dosyada tutar.
 * API anahtarı her zaman sağlanan encrypt fonksiyonuyla şifrelenir; istemciye
 * asla geri döndürülmez. Dosya yoksa veya bozuksa depo boş kabul edilir.
 */
export function createCoachConfigStore({
  filePath,
  encrypt,
  decrypt,
  logger = console,
} = {}) {
  if (typeof filePath !== 'string' || !filePath) {
    throw new TypeError('AI koç yapılandırma dosyası yolu gerekir.')
  }

  let cached = null
  let loaded = false

  async function readFromFile() {
    let raw
    try {
      raw = await fs.readFile(filePath, 'utf8')
    } catch (error) {
      if (error.code !== 'ENOENT') {
        logger.warn?.(`AI koç yapılandırması okunamadı: ${error.message}`)
      }
      return null
    }

    try {
      const parsed = JSON.parse(raw)
      const endpoint = String(parsed?.endpoint || '').trim()
      const model = String(parsed?.model || '').trim()
      let apiKey = ''

      if (parsed?.apiKey) {
        if (parsed.encrypted) {
          if (typeof decrypt === 'function') {
            apiKey = String(await decrypt(String(parsed.apiKey)) || '')
          } else {
            logger.warn?.('AI koç API anahtarı şifreli ancak çözücü tanımlı değil.')
          }
        } else {
          apiKey = String(parsed.apiKey)
        }
      }

      if (!endpoint && !model && !apiKey) return null
      return {
        endpoint,
        model,
        apiKey,
        encrypted: Boolean(parsed?.encrypted),
        source: 'file',
      }
    } catch (error) {
      logger.warn?.(`AI koç yapılandırması geçersiz: ${error.message}`)
      return null
    }
  }

  async function get() {
    if (!loaded) {
      cached = await readFromFile()
      loaded = true
    }
    return cached
  }

  async function info() {
    return toPublic(await get())
  }

  async function clear() {
    try {
      await fs.rm(filePath, { force: true })
    } catch (error) {
      logger.warn?.(`AI koç yapılandırması silinemedi: ${error.message}`)
    }
    cached = null
    loaded = true
  }

  async function save({ endpoint, apiKey, model } = {}) {
    const current = await get()
    const nextEndpoint = readOptionalText(endpoint, 'Endpoint')
    const nextModel = readOptionalText(model, 'Model')
    const nextApiKey = readOptionalText(apiKey, 'API anahtarı')

    const mergedEndpoint = nextEndpoint !== undefined ? nextEndpoint : (current?.endpoint || '')
    const mergedModel = nextModel !== undefined ? nextModel : (current?.model || '')
    const mergedApiKey = nextApiKey !== undefined ? nextApiKey : (current?.apiKey || '')

    if (!mergedEndpoint && !mergedModel && !mergedApiKey) {
      await clear()
      return toPublic(null)
    }

    await fs.mkdir(path.dirname(filePath), { recursive: true })
    const payload = {
      version: FILE_VERSION,
      encrypted: Boolean(encrypt),
      endpoint: mergedEndpoint,
      model: mergedModel,
      apiKey: encrypt ? await encrypt(mergedApiKey) : mergedApiKey,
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
      // Windows'ta chmod desteklenmez; dosya kullanıcı profilinde kalır.
    }

    cached = {
      endpoint: mergedEndpoint,
      model: mergedModel,
      apiKey: mergedApiKey,
      encrypted: Boolean(encrypt),
      source: 'file',
    }
    loaded = true
    return toPublic(cached)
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
    info,
  }
}
