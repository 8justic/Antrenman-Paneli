import 'dotenv/config'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { getCredentialPaths } from './appPaths.js'
import { ensureShareTokenSecret } from './shareSecret.js'
import { createCredentialEncryption } from './credentialEncryption.js'
import { createCredentialStore, migrateLegacyCredentials } from './credentialStore.js'
import { createCoachConfigStore } from './coachConfigStore.js'
import { createCoachChatStore } from './coachChatStore.js'
import { createDashboardApp } from './app.js'
import { startDashboardServer } from './start.js'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/**
 * SHARE_TOKEN_SECRET hijyeni (K1) — asıl iş server/shareSecret.js içinde.
 * Burada erken (sunucu kurulmadan önce) çağrılır ki zayıf sır gürültüyle reddedilsin.
 */
ensureShareTokenSecret({ directory: getCredentialPaths({ rootDir }).directory, logger: console, exitOnWeak: true })

const port = Number(process.env.PORT || 8787)
const intervalsApiBaseUrl = String(process.env.INTERVALS_API_BASE_URL || 'https://intervals.icu/api/v1')
  .replace(/\/+$/, '')
const allowedOrigins = (process.env.CLIENT_ORIGIN || [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:3001',
  'http://127.0.0.1:3001',
  'http://localhost:3002',
  'http://127.0.0.1:3002',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
].join(','))
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean)
const rateLimitWindowMs = Number(process.env.RATE_LIMIT_WINDOW_MS || 60000)
const rateLimitMax = Number(process.env.RATE_LIMIT_MAX || 240)

const credentialPaths = getCredentialPaths({ rootDir })
const credentialEncryption = createCredentialEncryption({ keyFilePath: credentialPaths.keyPath })
const credentialStore = createCredentialStore({
  filePath: credentialPaths.filePath,
  legacyFilePath: credentialPaths.legacyFilePath,
  encrypt: credentialEncryption.encrypt,
  decrypt: credentialEncryption.decrypt,
})
// Attach encryption instance to store for key rotation endpoint
credentialStore._encryption = credentialEncryption

const coachConfigStore = createCoachConfigStore({
  filePath: credentialPaths.coachConfigPath,
  encrypt: credentialEncryption.encrypt,
  decrypt: credentialEncryption.decrypt,
})
const coachChatStore = createCoachChatStore({
  filePath: credentialPaths.chatPath,
  encrypt: credentialEncryption.encrypt,
  decrypt: credentialEncryption.decrypt,
})

const app = createDashboardApp({
  credentialStore,
  authToken: '',
  staticDir: '',
  allowedOrigins,
  allowedHostPort: port,
  intervalsApiBaseUrl,
  rateLimitWindowMs,
  rateLimitMax,
  logger: console,
})

async function start() {
  const keySource = await credentialEncryption.getKeySource()
  console.log(`Kimlik şifreleme anahtarı hazır (kaynak: ${keySource === 'env' ? 'ortam değişkeni' : 'yerel anahtar dosyası'}).`)
  await migrateLegacyCredentials({
    legacyFilePath: credentialPaths.legacyFilePath,
    store: credentialStore,
  })

  const started = await startDashboardServer({
    credentialStore,
    coachConfigStore,
    coachChatStore,
    authToken: '',
    staticDir: '',
    allowedOrigins,
    allowedHostPort: port,
    intervalsApiBaseUrl,
    rateLimitWindowMs,
    rateLimitMax,
    logger: console,
    port,
    host: '127.0.0.1',
  })

  const server = started.server

  console.log(`Intervals dashboard API listening on http://localhost:${port}`)
  const info = await credentialStore.info()
  if (!info.configured) {
    console.warn('Intervals.icu kimlik bilgileri yok. Panelden bağlantı ayarlarını girin.')
  } else {
    console.log(`Intervals.icu yapılandırıldı: ${info.athleteId} (kaynak: ${info.source})`)
  }

  server.on('error', error => {
    console.error('API sunucusu başlatılamadı:', error.message)
    process.exitCode = 1
  })

  const shutdown = signal => {
    console.log(`${signal} alındı; API kapatılıyor.`)
    server.close(() => process.exit(0))
    setTimeout(() => process.exit(1), 5000).unref()
  }
  process.once('SIGINT', () => shutdown('SIGINT'))
  process.once('SIGTERM', () => shutdown('SIGTERM'))

  return server
}

start().catch(error => {
  console.error('API başlatılamadı:', error.message)
  process.exitCode = 1
})