/**
 * Offline-First Cache with IndexedDB
 * Caches dashboard data, activities, wellness for offline access
 */

import { openDB } from 'idb'

const DB_NAME = 'fitness-dashboard-offline'
const DB_VERSION = 1
const STORES = {
  dashboard: 'dashboard',
  activities: 'activities',
  wellness: 'wellness',
  fitness: 'fitness',
  races: 'races',
  settings: 'settings',
  pendingMutations: 'pendingMutations',
}

let dbPromise = null

function getDB() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        Object.values(STORES).forEach(storeName => {
          if (!db.objectStoreNames.contains(storeName)) {
            db.createObjectStore(storeName, { keyPath: 'id' })
          }
        })
        // Indexes for activities
        if (db.objectStoreNames.contains('activities')) {
          const store = db.transaction.objectStore('activities')
          store.createIndex('date', 'start_date_local')
          store.createIndex('type', 'type')
        }
        // Indexes for wellness
        if (db.objectStoreNames.contains('wellness')) {
          const store = db.transaction.objectStore('wellness')
          store.createIndex('date', 'date')
        }
      },
    })
  }
  return dbPromise
}

/**
 * Save dashboard data to cache
 */
export async function cacheDashboardData(data) {
  const db = await getDB()
  const tx = db.transaction(STORES.dashboard, 'readwrite')
  const store = tx.objectStore(STORES.dashboard)
  await store.put({ id: 'latest', data, cachedAt: Date.now() })
  await tx.done
}

/**
 * Get cached dashboard data
 */
export async function getCachedDashboardData() {
  const db = await getDB()
  const result = await db.get(STORES.dashboard, 'latest')
  return result?.data || null
}

/**
 * Cache activities
 */
export async function cacheActivities(activities) {
  const db = await getDB()
  const tx = db.transaction(STORES.activities, 'readwrite')
  const store = tx.objectStore(STORES.activities)
  for (const activity of activities) {
    await store.put({ id: activity.id, ...activity })
  }
  await tx.done
}

/**
 * Get cached activities with optional filters
 */
export async function getCachedActivities({ startDate, endDate, type, limit = 1000 } = {}) {
  const db = await getDB()
  let activities

  if (startDate || endDate) {
    const index = db.transaction(STORES.activities).objectStore(STORES.activities).index('date')
    const range = IDBKeyRange.bound(
      startDate || '',
      endDate || '\uffff',
      !startDate,
      !endDate
    )
    activities = await index.getAll(range)
  } else {
    activities = await db.getAll(STORES.activities)
  }

  if (type) {
    activities = activities.filter(a => a.type === type)
  }

  return activities
    .sort((a, b) => new Date(b.start_date_local) - new Date(a.start_date_local))
    .slice(0, limit)
}

/**
 * Cache wellness data
 */
export async function cacheWellness(wellness) {
  const db = await getDB()
  const tx = db.transaction(STORES.wellness, 'readwrite')
  const store = tx.objectStore(STORES.wellness)
  for (const w of wellness) {
    await store.put({ id: w.date || w.id, ...w })
  }
  await tx.done
}

/**
 * Get cached wellness
 */
export async function getCachedWellness({ startDate, endDate, limit = 365 } = {}) {
  const db = await getDB()
  let wellness

  if (startDate || endDate) {
    const index = db.transaction(STORES.wellness).objectStore(STORES.wellness).index('date')
    const range = IDBKeyRange.bound(
      startDate || '',
      endDate || '\uffff',
      !startDate,
      !endDate
    )
    wellness = await index.getAll(range)
  } else {
    wellness = await db.getAll(STORES.wellness)
  }

  return wellness
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, limit)
}

/**
 * Cache fitness data
 */
export async function cacheFitness(fitness) {
  const db = await getDB()
  const tx = db.transaction(STORES.fitness, 'readwrite')
  const store = tx.objectStore(STORES.fitness)
  for (const f of fitness) {
    await store.put({ id: f.date || f.id, ...f })
  }
  await tx.done
}

/**
 * Get cached fitness
 */
export async function getCachedFitness({ startDate, endDate } = {}) {
  const db = await getDB()
  let fitness

  if (startDate || endDate) {
    // No index on date for fitness, filter manually
    const all = await db.getAll(STORES.fitness)
    fitness = all.filter(f => {
      const d = f.date || f.id
      if (startDate && d < startDate) return false
      if (endDate && d > endDate) return false
      return true
    })
  } else {
    fitness = await db.getAll(STORES.fitness)
  }

  return fitness.sort((a, b) => new Date(b.date || b.id) - new Date(a.date || a.id))
}

/**
 * Cache races
 */
export async function cacheRaces(races) {
  const db = await getDB()
  const tx = db.transaction(STORES.races, 'readwrite')
  const store = tx.objectStore(STORES.races)
  for (const race of races) {
    await store.put({ id: race.id, ...race })
  }
  await tx.done
}

/**
 * Get cached races
 */
export async function getCachedRaces() {
  const db = await getDB()
  const races = await db.getAll(STORES.races)
  return races.sort((a, b) => new Date(a.date) - new Date(b.date))
}

/**
 * Save settings
 */
export async function cacheSettings(settings) {
  const db = await getDB()
  await db.put(STORES.settings, { id: 'app', ...settings })
}

/**
 * Get settings
 */
export async function getCachedSettings() {
  const db = await getDB()
  return await db.get(STORES.settings, 'app')
}

/**
 * Queue a mutation for background sync
 */
export async function queueMutation(mutation) {
  const db = await getDB()
  const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`
  await db.add(STORES.pendingMutations, { id, ...mutation, createdAt: Date.now() })
}

/**
 * Get pending mutations
 */
export async function getPendingMutations() {
  const db = await getDB()
  return await db.getAll(STORES.pendingMutations)
}

/**
 * Remove processed mutation
 */
export async function removeMutation(id) {
  const db = await getDB()
  await db.delete(STORES.pendingMutations, id)
}

/**
 * Clear all cache (for logout/reset)
 */
export async function clearAllCache() {
  const db = await getDB()
  const tx = db.transaction(Object.values(STORES), 'readwrite')
  await Promise.all(Object.values(STORES).map(store => tx.objectStore(store).clear()))
  await tx.done
}

/**
 * Get cache info (size, last updated)
 */
export async function getCacheInfo() {
  const db = await getDB()
  const info = {}
  for (const storeName of Object.values(STORES)) {
    const count = await db.count(storeName)
    info[storeName] = count
  }
  return info
}

/**
 * Preload critical data for offline use
 */
export async function preloadOfflineData(apiClient) {
  try {
    // Fetch and cache all critical data
    const [dashboard, activities, wellness, fitness, races] = await Promise.allSettled([
      apiClient.getDashboard(),
      apiClient.getActivities({ limit: 500 }),
      apiClient.getWellness({ limit: 365 }),
      apiClient.getFitness({ limit: 180 }),
      apiClient.getRaces(),
    ])

    if (dashboard.status === 'fulfilled') await cacheDashboardData(dashboard.value)
    if (activities.status === 'fulfilled') await cacheActivities(activities.value)
    if (wellness.status === 'fulfilled') await cacheWellness(wellness.value)
    if (fitness.status === 'fulfilled') await cacheFitness(fitness.value)
    if (races.status === 'fulfilled') await cacheRaces(races.value)

    return { success: true }
  } catch (err) {
    console.error('Offline preload failed:', err)
    return { success: false, error: err.message }
  }
}

/**
 * Check if we're online
 */
export function isOnline() {
  return navigator.onLine
}

/**
 * Listen for online/offline events
 */
export function onOnlineChange(callback) {
  window.addEventListener('online', () => callback(true))
  window.addEventListener('offline', () => callback(false))
  return () => {
    window.removeEventListener('online', () => callback(true))
    window.removeEventListener('offline', () => callback(false))
  }
}