import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'

const ALGORITHM = 'aes-256-gcm'
const KEY_BYTES = 32
const IV_BYTES = 12
const PAYLOAD_VERSION = 'v1'

export function parseEncryptionKey(value) {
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

export function createCredentialEncryption({ keyFilePath, env = process.env, logger = console } = {}) {
  if (typeof keyFilePath !== 'string' || !keyFilePath) {
    throw new TypeError('Sifreleme anahtari dosya yolu gerekir.')
  }

  let keyPromise = null

  async function readStoredKey() {
    const stored = (await fs.readFile(keyFilePath, 'utf8')).trim()
    const key = parseEncryptionKey(stored)
    if (!key) throw new Error('Sifreleme anahtari dosyasi bos.')
    return key
  }

  async function loadKey() {
    const envKey = parseEncryptionKey(env?.CREDENTIAL_ENCRYPTION_KEY)
    if (envKey) {
      return { key: envKey, source: 'env' }
    }

    try {
      return { key: await readStoredKey(), source: 'file' }
    } catch (error) {
      if (error.code !== 'ENOENT') {
        logger.warn?.(`Sifreleme anahtari okunamadi: ${error.message}`)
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

  return {
    encrypt,
    decrypt,
    getKeySource: async () => (await getKey()).source,
    // Key rotation: generates a new key, writes it to the key file, and resets the cached key.
    // The caller is responsible for re-encrypting existing data with the new key.
    async rotateKey() {
      await fs.mkdir(path.dirname(keyFilePath), { recursive: true })
      const newKey = crypto.randomBytes(KEY_BYTES)
      await fs.writeFile(keyFilePath, newKey.toString('base64'), {
        encoding: 'utf8',
        mode: 0o600,
      })
      // Reset the cached key promise so the new key is loaded on next use
      keyPromise = null
      logger?.info?.('Sifreleme anahtari basariyla degistirildi (rotated).')
      return { key: newKey, source: 'file' }
    },
  }
}
