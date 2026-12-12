const { autoUpdater } = require('electron-updater')
const fs = require('node:fs')
const path = require('node:path')

function configuredFeedUrl() {
  if (process.env.SAMAN_UPDATE_URL?.trim()) return process.env.SAMAN_UPDATE_URL.trim()
  try {
    const config = JSON.parse(fs.readFileSync(path.join(process.resourcesPath, 'update-config.json'), 'utf8'))
    return typeof config.url === 'string' && /^https:\/\//.test(config.url) ? config.url : undefined
  } catch {
    return undefined
  }
}

function createUpdater(app, send) {
  const feedUrl = configuredFeedUrl()
  let state = {
    configured: Boolean(feedUrl),
    status: feedUrl ? 'idle' : 'disabled',
    currentVersion: app.getVersion(),
  }

  const publish = (patch) => {
    state = { ...state, ...patch }
    send('updater:status', state)
    return state
  }

  if (feedUrl) {
    autoUpdater.autoDownload = false
    autoUpdater.autoInstallOnAppQuit = false
    autoUpdater.disableWebInstaller = true
    autoUpdater.setFeedURL({ provider: 'generic', url: feedUrl })
    autoUpdater.on('checking-for-update', () => publish({ status: 'checking', error: undefined }))
    autoUpdater.on('update-available', (info) => publish({ status: 'available', availableVersion: info.version }))
    autoUpdater.on('update-not-available', () => publish({ status: 'current', availableVersion: undefined }))
    autoUpdater.on('download-progress', (progress) => publish({ status: 'downloading', percent: Math.round(progress.percent) }))
    autoUpdater.on('update-downloaded', (info) => publish({ status: 'downloaded', availableVersion: info.version, percent: 100 }))
    autoUpdater.on('error', (error) => publish({ status: 'error', error: error?.message || 'Update failed' }))
  }

  function requireConfigured() {
    if (!feedUrl) throw new Error('کانال انتشار هنوز پیکربندی نشده است.')
  }

  return {
    getState: () => state,
    check: async () => {
      requireConfigured()
      await autoUpdater.checkForUpdates()
      return state
    },
    download: async () => {
      requireConfigured()
      await autoUpdater.downloadUpdate()
      return state
    },
    install: () => {
      requireConfigured()
      autoUpdater.quitAndInstall(false, true)
    },
  }
}

module.exports = { createUpdater }
