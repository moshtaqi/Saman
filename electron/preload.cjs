const { contextBridge, ipcRenderer } = require('electron')

const MENU_CHANNELS = [
  'menu:quick-add',
  'menu:search',
  'menu:command-palette',
  'menu:settings',
  'menu:shortcuts',
  'menu:about',
  'menu:start-focus',
]

contextBridge.exposeInMainWorld('desktop', {
  platform: process.platform,
  isDesktop: true,
  // the native menu below owns Ctrl+K, so the renderer must not bind it too
  menuOwnsCommandPalette: true,
  app: {
    getInfo: () => ipcRenderer.invoke('app:get-info'),
  },
  preferences: {
    getRuntime: () => ipcRenderer.invoke('preferences:get-runtime'),
    setRuntime: (patch) => ipcRenderer.invoke('preferences:set-runtime', patch),
  },
  calendar: {
    getCachedYear: (year) => ipcRenderer.invoke('calendar:get-cached-year', year),
    refreshYear: (year) => ipcRenderer.invoke('calendar:refresh-year', year),
  },
  backup: {
    list: () => ipcRenderer.invoke('backup:list'),
    save: (payload, reason) => ipcRenderer.invoke('backup:save', payload, reason),
    read: (name) => ipcRenderer.invoke('backup:read', name),
  },
  updater: {
    getState: () => ipcRenderer.invoke('updater:get-state'),
    check: () => ipcRenderer.invoke('updater:check'),
    download: () => ipcRenderer.invoke('updater:download'),
    install: () => ipcRenderer.invoke('updater:install'),
    onStatus: (handler) => {
      const listener = (_event, state) => handler(state)
      ipcRenderer.on('updater:status', listener)
      return () => ipcRenderer.removeListener('updater:status', listener)
    },
  },
  /** drives the custom title bar's controls */
  window: {
    minimise: () => ipcRenderer.send('window:minimise'),
    toggleMaximise: () => ipcRenderer.send('window:toggle-maximise'),
    close: () => ipcRenderer.send('window:close'),
    isMaximised: () => ipcRenderer.invoke('window:is-maximised'),
    onMaximised: (handler) => {
      const listener = (_event, value) => handler(Boolean(value))
      ipcRenderer.on('window:maximised', listener)
      return () => ipcRenderer.removeListener('window:maximised', listener)
    },
  },
  /** mirrors the renderer's theme choice so the next launch paints the right colour */
  setTheme: (theme) => ipcRenderer.send('appearance:set-theme', theme),
  /**
   * Subscribes to native menu commands. The channel list is fixed here so the
   * renderer cannot listen on arbitrary IPC channels.
   */
  onMenuCommand: (handler) => {
    const listeners = MENU_CHANNELS.map((channel) => {
      const listener = () => handler(channel)
      ipcRenderer.on(channel, listener)
      return () => ipcRenderer.removeListener(channel, listener)
    })
    return () => listeners.forEach((off) => off())
  },
})
