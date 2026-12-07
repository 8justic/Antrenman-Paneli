import { mergeActivities } from '../activities/merge.js'
import { normalizeActivity } from '../activities/normalize.js'

export function createAuthService({ store, providers, merge = mergeActivities, normalize = (raw, p) => raw } = {}) {
  let authChangeCallbacks = []

  function notifyAuthChange() {
    authChangeCallbacks.forEach(cb => cb())
  }

  async function handleCallback(providerName, code) {
    const provider = providers[providerName]
    if (!provider || !provider.handleCallback) {
      throw new Error(`Provider ${providerName} does not support OAuth callback`)
    }

    const credentials = await provider.handleCallback(code)
    await store.set(providerName, credentials)
    await store.setActive(providerName)
    notifyAuthChange()
    return credentials
  }

  async function login(providerName) {
    const provider = providers[providerName]
    if (!provider || !provider.getAuthUrl) {
      throw new Error(`Provider ${providerName} does not support OAuth login`)
    }
    return provider.getAuthUrl()
  }

  async function logout(providerName) {
    await store.deleteProvider(providerName)
    notifyAuthChange()
  }

  async function setActiveProvider(name) {
    await store.setActive(name)
    notifyAuthChange()
  }

  function getActiveProvider() {
    return store.info().then(info => info.activeProvider)
  }

  async function syncActiveProvider() {
    const info = await store.info()
    const activeProvider = info.activeProvider
    const connectedProviders = Object.keys(info.providers)

    if (!activeProvider || !connectedProviders.includes(activeProvider)) {
      throw new Error('No active provider set')
    }

    const allActivities = []
    
    for (const providerName of connectedProviders) {
      const provider = providers[providerName]
      const credentials = await store.get(providerName)
      if (!credentials || !provider || !provider.fetchActivities) continue

      try {
        const activities = await provider.fetchActivities(credentials)
        const normalized = activities.map(a => normalize(a, providerName))
        allActivities.push(...normalized)
        
        await store.updateLastSync(providerName)
      } catch (error) {
        console.error(`Failed to sync ${providerName}:`, error)
        // Continue with other providers
      }
    }

    const merged = mergeActivities(allActivities)
    return merged
  }

  async function getActivities() {
    const info = await store.info()
    const connectedProviders = Object.keys(info.providers)
    
    const allActivities = []
    for (const providerName of connectedProviders) {
      const provider = providers[providerName]
      const credentials = await store.get(providerName)
      if (!credentials || !provider || !provider.fetchActivities) continue

      try {
        const activities = await provider.fetchActivities(credentials)
        const normalized = activities.map(a => normalize(a, providerName))
        allActivities.push(...normalized)
      } catch (error) {
        console.error(`Failed to fetch activities from ${providerName}:`, error)
      }
    }

    return mergeActivities(allActivities)
  }

  async function getWellness() {
    const info = await store.info()
    const connectedProviders = Object.keys(info.providers)

    const allWellness = []
    for (const providerName of connectedProviders) {
      const provider = providers[providerName]
      const credentials = await store.get(providerName)
      if (!credentials || !provider || !provider.fetchWellness) continue

      try {
        const wellness = await provider.fetchWellness(credentials)
        allWellness.push(...wellness)
      } catch (error) {
        console.error(`Failed to fetch wellness from ${providerName}:`, error)
      }
    }

    return allWellness
  }

  function onAuthChange(callback) {
    authChangeCallbacks.push(callback)
    return () => {
      authChangeCallbacks = authChangeCallbacks.filter(cb => cb !== callback)
    }
  }

  return {
    login,
    handleCallback,
    logout,
    getActiveProvider,
    setActiveProvider,
    syncActiveProvider,
    getActivities,
    getWellness,
    onAuthChange,
  }
}