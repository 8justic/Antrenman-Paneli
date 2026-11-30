import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { ipcMain } = require('electron')
import { createMultiProviderStore } from '../src/auth/store.js'
import { createStravaProvider } from '../src/auth/providers/strava.js'
import { createIntervalsProvider } from '../src/auth/providers/intervals.js'
import { createTPProvider } from '../src/auth/providers/trainingpeaks.js'
import { createAuthService } from '../src/auth/index.js'
import { mergeActivities } from '../src/activities/merge.js'
import { normalizeActivity } from '../src/activities/normalize.js'
import { getCredentialPaths } from '../server/appPaths.js'

let authService = null

function getAuthService(appPath) {
  if (!authService) {
    const paths = getCredentialPaths({ rootDir: appPath })
    const store = createMultiProviderStore({ 
      filePath: paths.filePath,
      legacyFilePath: paths.legacyFilePath,
      keyFilePath: paths.keyPath,
    })
    const providers = {
      strava: createStravaProvider({ 
        clientId: process.env.VITE_STRAVA_CLIENT_ID || '123', 
        clientSecret: process.env.VITE_STRAVA_CLIENT_SECRET || 'secret',
        redirectUri: `http://localhost:3000/callback`,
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

export function setupAuthIpc(app) {
  const appPath = app.getAppPath()
  
  ipcMain.handle('auth:login', async (_event, providerName) => {
    const service = getAuthService(appPath)
    return service.login(providerName)
  })
  
  ipcMain.handle('auth:handle-callback', async (_event, providerName, code) => {
    const service = getAuthService(appPath)
    return service.handleCallback(providerName, code)
  })
  
  ipcMain.handle('auth:logout', async (_event, providerName) => {
    const service = getAuthService(appPath)
    return service.logout(providerName)
  })
  
  ipcMain.handle('auth:set-active', async (_event, providerName) => {
    const service = getAuthService(appPath)
    return service.setActiveProvider(providerName)
  })
  
  ipcMain.handle('auth:get-active', async () => {
    const service = getAuthService(appPath)
    return service.getActiveProvider()
  })
  
  ipcMain.handle('auth:sync', async () => {
    const service = getAuthService(appPath)
    return service.syncActiveProvider()
  })
  
  ipcMain.handle('auth:get-activities', async () => {
    const service = getAuthService(appPath)
    return service.getActivities()
  })
  
  ipcMain.handle('auth:get-wellness', async () => {
    const service = getAuthService(appPath)
    return service.getWellness()
  })
  
  ipcMain.handle('auth:get-info', async () => {
    const service = getAuthService(appPath)
    const info = await service.getActiveProvider()
    return info
  })
  
  ipcMain.handle('auth:on-change', (_event, callback) => {
    const service = getAuthService(appPath)
    // Note: This is a simplified version - real implementation would need
    // to handle the callback properly across IPC boundaries
    return () => {}
  })
}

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