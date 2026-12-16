import 'dotenv/config'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { app, BrowserWindow, dialog, ipcMain, safeStorage, shell } = require('electron')
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { createCredentialStore } from '../server/credentialStore.js'
import { createCoachConfigStore } from '../server/coachConfigStore.js'
import { createCoachChatStore } from '../server/coachChatStore.js'
import { startDashboardServer, closeServer } from '../server/start.js'
import { getCredentialPaths } from '../server/appPaths.js'
import { setupAuthIpc, handleStravaCallback } from './auth-store.mjs'
import { loadDesktopEnv } from './envLoader.mjs'

// Uygulama bir terminalden başlatılıp terminal kapatılırsa stdout/stderr borusu
// kopar; console.* yazımı EPIPE fırlatıp ana süreci çökertiyordu ("A JavaScript
// error occurred in the main process"). EPIPE'ı yut, diğer hataları koru.
for (const stream of [process.stdout, process.stderr]) {
  stream?.on?.('error', error => {
    if (error?.code === 'EPIPE') return
    throw error
  })
}

const authToken = crypto.randomBytes(32).toString('hex')
const isSmokeTest = process.argv.includes('--smoke-test')
const devServerUrl = String(process.env.VITE_DEV_SERVER_URL || '').trim()

let mainWindow = null
let dashboardServer = null
let dashboardUrl = ''
let credentialStore = null

async function createStore() {
  const paths = getCredentialPaths({ rootDir: app.getAppPath() })
  
  const encryptionAvailable = await safeStorage.isAsyncEncryptionAvailable()
  if (!encryptionAvailable) {
    throw new Error('Güvenli depolama şifreleme (safeStorage) kullanılamıyor.')
  }
  
  return createCredentialStore({
    filePath: paths.filePath,
    legacyFilePath: paths.legacyFilePath,
    encrypt: async (value) => {
      const encrypted = await safeStorage.encryptStringAsync(value)
      return encrypted.toString('base64')
    },
    decrypt: async (value) => {
      const decrypted = await safeStorage.decryptStringAsync(Buffer.from(value, 'base64'))
      return decrypted.result
    },
  })
}

async function createCoachStore() {
  const paths = getCredentialPaths({ rootDir: app.getAppPath() })
  const encryptionAvailable = await safeStorage.isAsyncEncryptionAvailable()
  if (!encryptionAvailable) {
    throw new Error('Güvenli depolama şifreleme (safeStorage) kullanılamıyor.')
  }

  return createCoachConfigStore({
    filePath: paths.coachConfigPath,
    encrypt: async (value) => {
      const encrypted = await safeStorage.encryptStringAsync(value)
      return encrypted.toString('base64')
    },
    decrypt: async (value) => {
      const decrypted = await safeStorage.decryptStringAsync(Buffer.from(value, 'base64'))
      return decrypted.result
    },
  })
}

async function createCoachChatStore() {
  const paths = getCredentialPaths({ rootDir: app.getAppPath() })
  const encryptionAvailable = await safeStorage.isAsyncEncryptionAvailable()
  if (!encryptionAvailable) {
    throw new Error('Güvenli depolama şifreleme (safeStorage) kullanılamıyor.')
  }

  return createCoachConfigStore({
    filePath: paths.chatPath,
    encrypt: async (value) => {
      const encrypted = await safeStorage.encryptStringAsync(value)
      return encrypted.toString('base64')
    },
    decrypt: async (value) => {
      const decrypted = await safeStorage.decryptStringAsync(Buffer.from(value, 'base64'))
      return decrypted.result
    },
  })
}

function isExternalUrl(url) {
  if (!/^https?:\/\//i.test(url)) return false
  if (!dashboardUrl) return true
  return !(url === dashboardUrl || url.startsWith(`${dashboardUrl}/`))
}

function openExternally(url) {
  if (/^https?:\/\//i.test(url)) shell.openExternal(url).catch(() => {})
}

function createWindow(loadUrl) {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#f6f7f4',
    title: 'Antrenman Paneli',
    webPreferences: {
      preload: path.join(app.getAppPath(), 'electron', 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  mainWindow.once('ready-to-show', () => mainWindow?.show())
  mainWindow.on('closed', () => { mainWindow = null })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isExternalUrl(url)) openExternally(url)
    return { action: 'deny' }
  })

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (isExternalUrl(url)) {
      event.preventDefault()
      openExternally(url)
    }
  })

  mainWindow.loadURL(loadUrl)
}

function resolveStaticDir() {
  const appPath = app.getAppPath()
  // In production (packaged), dist/ is extracted from asar to app.asar.unpacked/dist/
  // app.getAppPath() returns the resources/ directory in packaged apps
  const unpackedDist = path.join(appPath, 'app.asar.unpacked', 'dist')
  try {
    if (fs.existsSync(path.join(unpackedDist, 'index.html'))) {
      return unpackedDist
    }
  } catch {}
  // Development: dist/ is at project root
  return path.join(appPath, 'dist')
}

async function startDesktop() {
  // A packaged install has no project .env next to the executable, so load
  // machine-local fallback values (Strava keys etc.) from the app data dir.
  const credentialPaths = getCredentialPaths({ rootDir: app.getAppPath() })
  loadDesktopEnv([
    path.join(credentialPaths.directory, '.env'),
    path.join(process.resourcesPath || '', '.env'),
    path.join(app.getPath('userData'), '.env'),
  ])
  console.log('[main] startDesktop: creating credential store...')
  credentialStore = await createStore()
  const coachConfigStore = await createCoachStore()
  const coachChatStore = await createCoachChatStore()
  console.log('[main] startDesktop: credential store created, starting dashboard server...')

  const started = await startDashboardServer({
    credentialStore,
    coachConfigStore,
    coachChatStore,
    authToken,
    onStravaCallback: ({ code, state }) => handleStravaCallback(code, state),
    staticDir: resolveStaticDir(),
    allowedOrigins: [],
    allowedHostPort: null,
    host: '127.0.0.1',
    port: 0,
  })

  dashboardServer = started.server
  dashboardUrl = started.url

  ipcMain.handle('app:get-token', () => authToken)

  // Setup auth IPC
  await setupAuthIpc(app, {
    stravaRedirectUri: `${dashboardUrl}/api/auth/strava/callback`,
  })

  if (isSmokeTest) {
    const healthResponse = await fetch(`${dashboardUrl}/api/health`, {
      headers: { 'x-app-token': authToken },
    })
    const health = await healthResponse.json()
    const localOriginResponse = await fetch(`${dashboardUrl}/api/health`, {
      headers: { 'x-app-token': authToken, Origin: 'http://127.0.0.1:59999' },
    })
    const remoteOriginResponse = await fetch(`${dashboardUrl}/api/health`, {
      headers: { 'x-app-token': authToken, Origin: 'https://attacker.example' },
    })
    const unauthorizedResponse = await fetch(`${dashboardUrl}/api/settings`)
    const pageResponse = await fetch(`${dashboardUrl}/`)
    const pageHtml = await pageResponse.text()
    const labResponse = await fetch(`${dashboardUrl}/lab`)
    const yonetimResponse = await fetch(`${dashboardUrl}/yonetim.html`)
    const tokenLeak = JSON.stringify(health).includes(authToken)

    process.stdout.write(`${JSON.stringify({
      smoke: true,
      serverStatus: healthResponse.status,
      originStatus: localOriginResponse.status,
      remoteOriginStatus: remoteOriginResponse.status,
      health,
      unauthorizedStatus: unauthorizedResponse.status,
      pageStatus: pageResponse.status,
      pageLooksLikeApp: pageHtml.includes('<div id="root">'),
      labStatus: labResponse.status,
      yonetimStatus: yonetimResponse.status,
      tokenLeak,
    })}\n`)

    const success = healthResponse.status === 200
      && localOriginResponse.status === 200
      && remoteOriginResponse.status === 403
      && unauthorizedResponse.status === 401
      && pageResponse.status === 200
      && pageHtml.includes('<div id="root">')
      && labResponse.status === 200
      && yonetimResponse.status === 404
      && health.ok
      && !tokenLeak
    await closeServer(dashboardServer)
    app.exit(success ? 0 : 1)
    return
  }

  createWindow(devServerUrl || dashboardUrl)
}

if (!isSmokeTest && !app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
  })

  app.whenReady().then(async () => {
    console.log('[main] App ready, starting desktop...')
    app.setAppUserModelId('com.intervals.fitnessdashboard')
    try {
      await startDesktop()
      console.log('[main] startDesktop completed')
    } catch (error) {
      console.error('Masaüstü uygulaması başlatılamadı:', error)
      if (!isSmokeTest) {
        dialog.showErrorBox(
          'Uygulama başlatılamadı',
          `Yerel sunucu başlatılırken bir hata oluştu.\n\n${error?.message || error}`,
        )
      }
      app.exit(1)
    }
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0 && !isSmokeTest) {
      createWindow(devServerUrl || dashboardUrl)
    }
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })

  app.on('before-quit', () => {
    if (dashboardServer) closeServer(dashboardServer).catch(() => {})
  })
}