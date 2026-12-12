/**
 * Renders the NSIS wizard bitmaps.
 *
 * Run with `npx electron scripts/build-installer-art.cjs`. It is deliberately
 * NOT part of `prebuild`: the output is committed artwork, and making every
 * build spawn a browser to redraw two static images would be slow for no gain.
 * Re-run it when the mark or the palette changes.
 *
 * Electron does the drawing because the brand faces ship as .woff2 inside
 * node_modules; an SVG rasteriser without them installed system-wide silently
 * substitutes Tahoma.
 */
const { app, BrowserWindow } = require('electron')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const ART = path.join(__dirname, 'installer-art.html')
const BUILD = path.join(__dirname, '..', 'build')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// NSIS fixes these dimensions: the wizard scales nothing.
const TARGETS = [
  { id: 'sidebar', width: 164, height: 314, out: ['installer-sidebar.bmp', 'uninstaller-sidebar.bmp'] },
  { id: 'header', width: 150, height: 57, out: ['installer-header.bmp'] },
]

app.disableHardwareAcceleration()

app.whenReady().then(async () => {
  const { pngToBmp24 } = await import('./raster.mjs')

  const win = new BrowserWindow({
    width: 400,
    height: 600,
    show: false,
    webPreferences: { offscreen: true, backgroundThrottling: false },
  })
  await win.loadURL(pathToFileURL(ART).href)
  // webfonts resolve after load; capturing early yields the fallback face
  await win.webContents.executeJavaScript('document.fonts.ready.then(() => document.fonts.size)')
  await sleep(500)

  const report = []
  for (const target of TARGETS) {
    const rect = await win.webContents.executeJavaScript(
      `(() => { const r = document.getElementById('${target.id}').getBoundingClientRect();
        return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) } })()`,
    )
    if (rect.width !== target.width || rect.height !== target.height) {
      throw new Error(`${target.id} laid out at ${rect.width}x${rect.height}, expected ${target.width}x${target.height}`)
    }
    const image = await win.webContents.capturePage(rect)
    const png = image.toPNG()
    for (const name of target.out) {
      const info = await pngToBmp24(png, path.join(BUILD, name))
      report.push(`${name} ${info.width}x${info.height} ${info.bytes}B`)
    }
  }

  console.log('installer art:\n  ' + report.join('\n  '))
  process.exit(0)
})
