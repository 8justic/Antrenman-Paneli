/// <reference types="@types/workbox-window" />

/**
 * Service Worker Registration and Offline Support
 * Uses Workbox for caching strategies
 */

import { registerSW } from 'virtual:pwa-register'

declare global {
  interface Window {
    __WB_MANIFEST: any[]
  }
}

// Register service worker with custom logic
export function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    // Use vite-plugin-pwa's virtual module
    const updateSW = registerSW({
      onNeedRefresh() {
        // Show update notification
        if (confirm('Yeni bir sürüm mevcut. Güncellemek için sayfayı yenileyin?')) {
          updateSW(true)
        }
      },
      onOfflineReady() {
        console.log('Uygulama offline kullanıma hazır')
        showOfflineNotification()
      },
      onRegistered(swRegistration) {
        console.log('Service Worker kayıtlı:', swRegistration.scope)
        setupBackgroundSync(swRegistration)
      },
      onRegisterError(error) {
        console.error('Service Worker kayıt hatası:', error)
      },
    })

    return updateSW
  }
  return null
}

function showOfflineNotification() {
  // Could dispatch custom event for UI to show "offline ready" badge
  window.dispatchEvent(new CustomEvent('offline-ready'))
}

function setupBackgroundSync(swRegistration) {
  if ('sync' in swRegistration) {
    // Listen for background sync events
    swRegistration.addEventListener('sync', (event) => {
      if (event.tag === 'sync-mutations') {
        event.waitUntil(syncPendingMutations())
      }
    })
  }
}

async function syncPendingMutations() {
  // This would process queued mutations from IndexedDB
  // For now, just trigger a data refresh
  try {
    const response = await fetch('/api/dashboard')
    if (response.ok) {
      const data = await response.json()
      // Cache fresh data
      if ('caches' in window) {
        const cache = await caches.open('dashboard-data')
        await cache.put('/api/dashboard', new Response(JSON.stringify(data)))
      }
    }
  } catch (err) {
    console.error('Background sync failed:', err)
  }
}

// Cache-first strategy for static assets
export async function cacheStaticAssets() {
  if ('caches' in window) {
    const cache = await caches.open('static-v1')
    const urlsToCache = [
      '/',
      '/index.html',
      '/manifest.webmanifest',
      // Add critical CSS/JS - these will be added by Workbox
    ]

    try {
      await cache.addAll(urlsToCache)
      console.log('Static assets cached')
    } catch (err) {
      console.error('Static caching failed:', err)
    }
  }
}

// Network-first with fallback for API calls
export async function fetchWithOfflineFallback(url, options = {}) {
  try {
    const response = await fetch(url, options)
    if (response.ok) {
      // Cache successful responses
      const cache = await caches.open('api-cache')
      cache.put(url, response.clone())
    }
    return response
  } catch (err) {
    // Try cache
    const cache = await caches.open('api-cache')
    const cached = await cache.match(url)
    if (cached) {
      return cached
    }
    throw err
  }
}

// Check if app is running offline
export function isOffline() {
  return !navigator.onLine
}

// Listen for connectivity changes
export function onConnectivityChange(callback) {
  const handler = () => callback(navigator.onLine)
  window.addEventListener('online', handler)
  window.addEventListener('offline', handler)
  return () => {
    window.removeEventListener('online', handler)
    window.removeEventListener('offline', handler)
  }
}

// Request persistent storage
export async function requestPersistentStorage() {
  if ('storage' in navigator && 'persist' in navigator.storage) {
    const granted = await navigator.storage.persist()
    console.log('Persistent storage granted:', granted)
    return granted
  }
  return false
}

// Get storage estimate
export async function getStorageEstimate() {
  if ('storage' in navigator && 'estimate' in navigator.storage) {
    const estimate = await navigator.storage.estimate()
    return {
      usage: estimate.usage,
      quota: estimate.quota,
      usagePercent: estimate.quota ? (estimate.usage / estimate.quota * 100).toFixed(1) : 0,
    }
  }
  return null
}