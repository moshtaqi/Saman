const { app, BrowserWindow, ipcMain, Menu, nativeImage, nativeTheme, net, screen, session, shell, Tray } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const fsPromises = require('node:fs/promises')
const { pathToFileURL } = require('node:url')
const { createCalendarService } = require('./calendar-service.cjs')
const { createBackupService } = require('./backup-service.cjs')
const { createUpdater } = require('./updater.cjs')
const { createWindowState } = require('./window-state.cjs')
const { buildAppMenu, attachContextMenu } = require('./menu.cjs')

const APP_ID = 'com.saman.persianplanner'
const BACKGROUND = '#090909'
const DEFAULT_RUNTIME_PREFERENCES = Object.freeze({ minimizeToTray: false, launchAtLogin: false })
const IS_E2E = process.env.SAMAN_E2E === '1'

app.setAppUserModelId(APP_ID)
if (IS_E2E) app.setPath('userData', path.join(app.getPath('temp'), `saman-e2e-${process.pid}`))
if (!IS_E2E && !app.requestSingleInstanceLock()) app.quit()

let mainWindow = null
let tray = null
let isQuitting = false
let runtimePreferences = { ...DEFAULT_RUNTIME_PREFERENCES }

/**
 * The window and taskbar icon.
 *
 * electron-builder stamps the packaged executable, so the installed app has
 * always been right - but an unpackaged run (`npm run desktop`, or plain
 * `electron .`) inherits electron.exe's own icon, which is why development
 * showed the Electron atom. Setting it on the window covers both cases.
 *
 * The .ico is preferred over the .png because it carries every size Windows
 * asks for, including the 16-24px entries drawn from the simplified mark.
 */
function resolveAppIcon() {
  for (const name of ['icon.ico', 'icon.png']) {
    const candidate = path.join(__dirname, '..', 'build', name)
    if (fs.existsSync(candidate)) return candidate
  }
  return undefined
}

const rendererEntryPath = path.resolve(__dirname, '..', 'dist', 'index.html')
const rendererEntryUrl = pathToFileURL(rendererEntryPath).href

function runtimePreferencesPath() {
  return path.join(app.getPath('userData'), 'runtime-preferences.json')
}

function readRuntimePreferences() {
  try {
    const parsed = JSON.parse(fs.readFileSync(runtimePreferencesPath(), 'utf8'))
    return {
      minimizeToTray: parsed?.minimizeToTray === true,
      launchAtLogin: parsed?.launchAtLogin === true,
    }
  } catch {
    return { ...DEFAULT_RUNTIME_PREFERENCES }
  }
}

async function writeRuntimePreferences(next) {
  const target = runtimePreferencesPath()
  const temporary = `${target}.${process.pid}.tmp`
  await fsPromises.mkdir(path.dirname(target), { recursive: true })
  await fsPromises.writeFile(temporary, JSON.stringify(next), 'utf8')
  await fsPromises.rename(temporary, target)
}

function isAllowedExternalUrl(value) {
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

function isTrustedRenderer(event) {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) return false
  if (event.senderFrame !== event.sender.mainFrame) return false
  return event.senderFrame.url.split('#')[0] === rendererEntryUrl
}

function trustedHandle(channel, handler) {
  ipcMain.handle(channel, async (event, ...args) => {
    if (!isTrustedRenderer(event)) throw new Error('IPC request rejected')
    return handler(...args)
  })
}

function trustedOn(channel, handler) {
  ipcMain.on(channel, (event, ...args) => {
    if (isTrustedRenderer(event)) handler(...args)
  })
}

function reportMaximised() {
  if (!mainWindow || mainWindow.isDestroyed()) return
  mainWindow.webContents.send('window:maximised', mainWindow.isMaximized())
}

function send(channel, value) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel, value)
}

function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow()
    return
  }
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
}

function updateTray() {
  if (!runtimePreferences.minimizeToTray) {
    tray?.destroy()
    tray = null
    return
  }
  if (tray) return
  // the full mark's offset plates are sub-pixel at tray size, so a simplified
  // raster is drawn for it rather than downsampling detail that cannot survive
  const trayIcon = path.join(__dirname, '..', 'build', 'tray.png')
  const source = fs.existsSync(trayIcon) ? trayIcon : path.join(__dirname, '..', 'build', 'icon.png')
  const image = nativeImage.createFromPath(source).resize({ width: 20, height: 20 })
  tray = new Tray(image)
  tray.setToolTip('سامان — برنامه‌ریز فارسی')
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'بازکردن سامان', click: showMainWindow },
    { label: 'افزودن کار', click: () => { showMainWindow(); send('menu:quick-add') } },
    { label: 'شروع تمرکز', click: () => { showMainWindow(); send('menu:start-focus') } },
    { type: 'separator' },
    { label: 'خروج کامل', click: () => { isQuitting = true; app.quit() } },
  ]))
  tray.on('double-click', showMainWindow)
}

function applyLoginPreference() {
  if (!app.isPackaged) return
  app.setLoginItemSettings({ openAtLogin: runtimePreferences.launchAtLogin, path: process.execPath })
}

function createWindow() {
  const { state, track } = createWindowState(app, screen, {
    defaultWidth: 1400,
    defaultHeight: 900,
    minWidth: 420,
    minHeight: 600,
  })

  mainWindow = new BrowserWindow({
    width: state.width,
    height: state.height,
    x: state.x,
    y: state.y,
    minWidth: 420,
    minHeight: 600,
    show: false,
    icon: resolveAppIcon(),
    // the renderer paints its own title bar; a native one in a different visual
    // language sat on top of a design built entirely from ruled slabs
    frame: false,
    autoHideMenuBar: true,
    backgroundColor: BACKGROUND,
    title: 'سامان — برنامه‌ریز فارسی',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
      backgroundThrottling: false,
    },
  })

  nativeTheme.themeSource = 'dark'
  if (state.isMaximized) mainWindow.maximize()
  track(mainWindow)
  // the custom bar renders its own restore/maximise glyph, so it needs the state
  mainWindow.on('maximize', reportMaximised)
  mainWindow.on('unmaximize', reportMaximised)
  mainWindow.on('enter-full-screen', reportMaximised)
  mainWindow.on('leave-full-screen', reportMaximised)
  mainWindow.once('ready-to-show', () => mainWindow.show())
  mainWindow.on('page-title-updated', (event) => event.preventDefault())
  mainWindow.on('close', (event) => {
    if (!isQuitting && runtimePreferences.minimizeToTray) {
      event.preventDefault()
      mainWindow.hide()
    }
  })
  mainWindow.on('closed', () => { mainWindow = null })

  attachContextMenu(mainWindow.webContents)
  buildAppMenu((channel) => send(channel))

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedExternalUrl(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url.split('#')[0] === rendererEntryUrl) return
    event.preventDefault()
    if (isAllowedExternalUrl(url)) void shell.openExternal(url)
  })
  void mainWindow.loadFile(rendererEntryPath)
}

app.on('second-instance', showMainWindow)
app.on('before-quit', () => { isQuitting = true })

app.whenReady().then(() => {
  runtimePreferences = readRuntimePreferences()
  nativeTheme.themeSource = 'dark'

  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    const trusted = mainWindow && webContents === mainWindow.webContents && webContents.getURL().split('#')[0] === rendererEntryUrl
    callback(Boolean(trusted && permission === 'notifications'))
  })
  session.defaultSession.setPermissionCheckHandler((webContents, permission) => {
    const trusted = mainWindow && webContents === mainWindow.webContents && webContents.getURL().split('#')[0] === rendererEntryUrl
    return Boolean(trusted && permission === 'notifications')
  })

  const calendarService = createCalendarService(app, net)
  const backupService = createBackupService(app)
  const updater = createUpdater(app, send)

  trustedHandle('app:get-info', () => ({ version: app.getVersion(), packaged: app.isPackaged, platform: process.platform }))
  trustedHandle('preferences:get-runtime', () => runtimePreferences)
  trustedHandle('preferences:set-runtime', async (patch) => {
    runtimePreferences = {
      minimizeToTray: patch?.minimizeToTray === undefined ? runtimePreferences.minimizeToTray : patch.minimizeToTray === true,
      launchAtLogin: patch?.launchAtLogin === undefined ? runtimePreferences.launchAtLogin : patch.launchAtLogin === true,
    }
    await writeRuntimePreferences(runtimePreferences)
    applyLoginPreference()
    updateTray()
    return runtimePreferences
  })
  trustedHandle('calendar:get-cached-year', (year) => calendarService.getCachedYear(year))
  trustedHandle('calendar:refresh-year', (year) => calendarService.refreshYear(year))
  trustedHandle('backup:list', () => backupService.list())
  trustedHandle('backup:save', (payload, reason) => backupService.save(payload, reason))
  trustedHandle('backup:read', (name) => backupService.read(name))
  trustedHandle('updater:get-state', () => updater.getState())
  trustedHandle('updater:check', () => updater.check())
  trustedHandle('updater:download', () => updater.download())
  trustedHandle('updater:install', () => updater.install())
  // window controls for the custom title bar
  trustedOn('window:minimise', () => mainWindow && !mainWindow.isDestroyed() && mainWindow.minimize())
  trustedOn('window:toggle-maximise', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return
    if (mainWindow.isMaximized()) mainWindow.unmaximize()
    else mainWindow.maximize()
  })
  trustedOn('window:close', () => mainWindow && !mainWindow.isDestroyed() && mainWindow.close())
  trustedHandle('window:is-maximised', () => Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isMaximized()))

  trustedOn('appearance:set-theme', () => {
    nativeTheme.themeSource = 'dark'
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.setBackgroundColor(BACKGROUND)
  })

  createWindow()
  applyLoginPreference()
  updateTray()
  app.on('activate', showMainWindow)
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && !runtimePreferences.minimizeToTray) app.quit()
})
