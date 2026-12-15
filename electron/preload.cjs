const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('desktopApp', {
  isDesktop: true,
  getAuthToken: () => ipcRenderer.invoke('app:get-token'),
  // Auth IPC methods
  auth: {
    login: (providerName) => ipcRenderer.invoke('auth:login', providerName),
    handleCallback: (providerName, code) => ipcRenderer.invoke('auth:handle-callback', providerName, code),
    logout: (providerName) => ipcRenderer.invoke('auth:logout', providerName),
    setActive: (providerName) => ipcRenderer.invoke('auth:set-active', providerName),
    getActive: () => ipcRenderer.invoke('auth:get-active'),
    sync: () => ipcRenderer.invoke('auth:sync'),
    getActivities: () => ipcRenderer.invoke('auth:get-activities'),
    getWellness: () => ipcRenderer.invoke('auth:get-wellness'),
    isConnected: (providerName) => ipcRenderer.invoke('auth:is-connected', providerName),
    isStravaConfigured: () => ipcRenderer.invoke('auth:strava-configured'),
    getShoes: () => ipcRenderer.invoke('auth:get-shoes'),
    getInfo: () => ipcRenderer.invoke('auth:get-info'),
  }
})