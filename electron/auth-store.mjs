import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { ipcMain } = require('electron')
import { createMultiProviderStore } from '../src/auth/store.js'
import { migrateProvidersFile } from '../src/auth/providersFileMigration.js'
import { createStravaProvider } from '../src/auth/providers/strava.js'
import { createIntervalsProvider } from '../src/auth/providers/intervals.js'
import { createTPProvider } from '../src/auth/providers/trainingpeaks.js'
import { createAuthService } from '../src/auth/index.js'
import { mergeActivities } from '../src/activities/merge.js'
import { normalizeActivity } from '../src/activities/normalize.js'
import { getCredentialPaths } from '../server/appPaths.js'

let authService = null

function getAuthService(appPath, stravaRedirectUri) {
  if (!authService) {
    const paths = getCredentialPaths({ rootDir: appPath })
    const store = createMultiProviderStore({ 
      filePath: paths.multiFilePath,
      legacyFilePath: paths.legacyFilePath,
      keyFilePath: paths.keyPath,
    })
    const providers = {
      strava: createStravaProvider({ 
        clientId: process.env.STRAVA_CLIENT_ID || process.env.VITE_STRAVA_CLIENT_ID || '',
        clientSecret: process.env.STRAVA_CLIENT_SECRET || process.env.VITE_STRAVA_CLIENT_SECRET || '',
        redirectUri: stravaRedirectUri || process.env.STRAVA_REDIRECT_URI || 'http://127.0.0.1:3000/api/auth/strava/callback',
      }),
      intervals: createIntervalsProvider({}),
      trainingpeaks: createTPProvider({ 
        clientId: process.env.VITE_TP_CLIENT_ID || '123', 
        clientSecret: process.env.VITE_TP_CLIENT_SECRET || 'secret',
        redirectUri: `http://localhost:3000/callback`,
      }),
    }
    authService = createAuthService({ store, providers, merge: mergeActivities, normalize: normalizeActivity })
  }
  return authService
}

export async function setupAuthIpc(app, { stravaRedirectUri } = {}) {
  const appPath = app.getAppPath()
  const paths = getCredentialPaths({ rootDir: appPath })
  await migrateProvidersFile({
    credentialsFilePath: paths.filePath,
    providersFilePath: paths.multiFilePath,
  })
  const getService = () => getAuthService(appPath, stravaRedirectUri)
  
  ipcMain.handle('auth:login', async (_event, providerName) => {
    return getService().login(providerName)
  })
  
  ipcMain.handle('auth:handle-callback', async (_event, providerName, code, state) => {
    return getService().handleCallback(providerName, code, state)
  })
  
  ipcMain.handle('auth:logout', async (_event, providerName) => {
    return getService().logout(providerName)
  })
  
  ipcMain.handle('auth:set-active', async (_event, providerName) => {
    return getService().setActiveProvider(providerName)
  })
  
  ipcMain.handle('auth:get-active', async () => {
    return getService().getActiveProvider()
  })
  
  ipcMain.handle('auth:sync', async () => {
    return getService().syncActiveProvider()
  })
  
  ipcMain.handle('auth:get-activities', async () => {
    return getService().getActivities()
  })
  
  ipcMain.handle('auth:get-wellness', async () => {
    return getService().getWellness()
  })

  ipcMain.handle('auth:is-connected', async (_event, providerName) => {
    return getService().isConnected(providerName)
  })

  ipcMain.handle('auth:strava-configured', async () => {
    const clientId = process.env.STRAVA_CLIENT_ID || process.env.VITE_STRAVA_CLIENT_ID || ''
    const clientSecret = process.env.STRAVA_CLIENT_SECRET || process.env.VITE_STRAVA_CLIENT_SECRET || ''
    return Boolean(clientId && clientSecret)
  })

  ipcMain.handle('auth:get-shoes', async () => {
    return getService().getShoes()
  })
  
  ipcMain.handle('auth:get-info', async () => {
    return getService().getActiveProvider()
  })
  
  ipcMain.handle('auth:on-change', (_event, callback) => {
    getService()
    // Note: This is a simplified version - real implementation would need
    // to handle the callback properly across IPC boundaries
    return () => {}
  })
}

// Placement of migrateProvidersFile moved to src/auth/providersFileMigration.js
// so it can be unit-tested without Electron.

export function createAuthServiceForTest() {
  const store = createMultiProviderStore({ testMode: true })
  const providers = {
    strava: createStravaProvider({ 
      clientId: '123', 
      clientSecret: 'secret',
      redirectUri: 'http://localhost:3000/callback',
    }),
    intervals: createIntervalsProvider({}),
    trainingpeaks: createTPProvider({ 
      clientId: '123', 
      clientSecret: 'secret',
      redirectUri: 'http://localhost:3000/callback',
    }),
  }
  return createAuthService({ store, providers, merge: mergeActivities, normalize: normalizeActivity })
}

export async function handleStravaCallback(code, state) {
  if (!authService) throw new Error('Strava OAuth servisi başlatılmadı.')
  return authService.handleCallback('strava', code, state)
}