/**
 * System Tray Widget for Electron Desktop App
 * Shows CTL/TSB, allows quick sync, shows notifications
 */

import { Tray, Menu, nativeImage, Notification, app } from 'electron'
import path from 'node:path'
import fs from 'node:fs'

let tray = null
let authToken = ''
let syncCallback = null
let lastMetrics = { ctl: null, atl: null, tsb: null, lastSync: null }
let syncInterval = null
let syncIntervalMinutes = 60 // default 1 hour

const ICON_PATH = path.join(app.getAppPath(), 'build', 'icon.png')

function buildTooltip(metrics) {
  const { ctl, atl, tsb, lastSync } = metrics
  const lines = ['Antrenman Paneli']
  if (ctl !== null) lines.push(`Fitness (CTL): ${Math.round(ctl)}`)
  if (atl !== null) lines.push(`Yorgunluk (ATL): ${Math.round(atl)}`)
  if (tsb !== null) {
    const tsbStr = tsb >= 0 ? `+${Math.round(tsb)}` : `${Math.round(tsb)}`
    lines.push(`Form (TSB): ${tsbStr} ${tsb >= 0 ? '🟢' : '🔴'}`)
  }
  if (lastSync) {
    const diff = Date.now() - new Date(lastSync).getTime()
    const mins = Math.floor(diff / 60000)
    const hours = Math.floor(mins / 60)
    const timeAgo = hours > 0 ? `${hours}sa önce` : `${mins}dk önce`
    lines.push(`Son senkron: ${timeAgo}`)
  }
  return lines.join('\n')
}

function buildContextMenu(onOpen, onSettings, onQuit) {
  const tsb = lastMetrics.tsb
  const tsbStatus = tsb !== null && tsb < -20 ? '⚠️ Yüksek yorgunluk' : tsb !== null && tsb < 0 ? '⚡ Yorgun' : '🟢 Formda'

  return Menu.buildFromTemplate([
    {
      label: tsbStatus,
      enabled: false,
    },
    { type: 'separator' },
    {
      label: `Fitness (CTL): ${lastMetrics.ctl !== null ? Math.round(lastMetrics.ctl) : '—'}`,
      enabled: false,
    },
    {
      label: `Yorgunluk (ATL): ${lastMetrics.atl !== null ? Math.round(lastMetrics.atl) : '—'}`,
      enabled: false,
    },
    { type: 'separator' },
    {
      label: '🔄 Şimdi Senkronize Et',
      click: async () => {
        if (syncCallback) {
          try {
            await syncCallback()
            showNotification('Senkronizasyon tamamlandı', 'Verileriniz güncellendi')
          } catch (err) {
            showNotification('Senkronizasyon hatası', err.message)
          }
        }
      },
    },
    { type: 'separator' },
    {
      label: '📊 Paneli Aç',
      click: onOpen,
    },
    {
      label: '⚙️ Ayarlar',
      click: onSettings,
    },
    { type: 'separator' },
    {
      label: 'Çıkış',
      click: onQuit,
    },
  ])
}

function showNotification(title, body) {
  if (Notification.isSupported()) {
    new Notification({ title, body }).show()
  }
}

export function createTray({
  token,
  onSync,
  onOpen,
  onSettings,
  onQuit,
  getMetrics,
  syncIntervalMins = 60,
}) {
  authToken = token
  syncCallback = onSync
  syncIntervalMinutes = syncIntervalMins

  // Initial metrics
  if (getMetrics) {
    lastMetrics = getMetrics() || {}
  }

  const icon = nativeImage.createFromPath(ICON_PATH).resize({ width: 16, height: 16 })
  tray = new Tray(icon)
  tray.setToolTip(buildTooltip(lastMetrics))
  tray.setContextMenu(buildContextMenu(onOpen, onSettings, onQuit))

  // Double-click to open
  tray.on('double-click', onOpen)

  // Start auto-sync interval
  startAutoSync()

  return tray
}

function startAutoSync() {
  if (syncInterval) clearInterval(syncInterval)
  syncInterval = setInterval(async () => {
    if (syncCallback) {
      try {
        await syncCallback()
      } catch (err) {
        console.error('[Tray] Auto-sync failed:', err.message)
      }
    }
  }, syncIntervalMinutes * 60 * 1000)
}

export function updateTrayMetrics(metrics) {
  lastMetrics = { ...lastMetrics, ...metrics }
  if (tray) {
    tray.setToolTip(buildTooltip(lastMetrics))
    // Context menu will be rebuilt on next click
  }
}

export function setSyncInterval(minutes) {
  syncIntervalMinutes = minutes
  startAutoSync()
}

export function destroyTray() {
  if (syncInterval) {
    clearInterval(syncInterval)
    syncInterval = null
  }
  if (tray) {
    tray.destroy()
    tray = null
  }
}

export function getTray() {
  return tray
}