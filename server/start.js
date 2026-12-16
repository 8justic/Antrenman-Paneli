import http from 'node:http'
import { createDashboardApp } from './app.js'

export function startDashboardServer({
  credentialStore,
  authToken = '',
  staticDir = '',
  allowedOrigins = [],
  allowedHostPort = null,
  intervalsApiBaseUrl = 'https://intervals.icu/api/v1',
  rateLimitWindowMs = 60000,
  rateLimitMax = 240,
  verifyCredentials,
  onStravaCallback,
  coachConfigStore = null,
  coachChatStore = null,
  coachLlm,
  logger = console,
  port = 0,
  host = '127.0.0.1',
} = {}) {
  const app = createDashboardApp({
    credentialStore,
    authToken,
    staticDir,
    allowedOrigins,
    allowedHostPort,
    intervalsApiBaseUrl,
    rateLimitWindowMs,
    rateLimitMax,
    verifyCredentials,
    onStravaCallback,
    coachConfigStore,
    coachChatStore,
    coachLlm,
    logger,
  })

  return new Promise((resolve, reject) => {
    const server = http.createServer(app)
    server.once('error', reject)
    server.listen(port, host, () => {
      server.off('error', reject)
      const address = server.address()
      const activePort = address && typeof address === 'object' ? address.port : port
      resolve({
        server,
        port: activePort,
        url: `http://${host}:${activePort}`,
      })
    })
  })
}

export function closeServer(server) {
  return new Promise(resolve => {
    if (!server || !server.listening) return resolve()
    server.close(() => resolve())
  })
}