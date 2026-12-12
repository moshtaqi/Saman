const fs = require('node:fs')
const path = require('node:path')

/**
 * Remembers window geometry between launches. A desktop app that reopens at a
 * fixed 1400×900 in the middle of the screen every time — ignoring the size and
 * monitor the user left it on — reads as a web page in a frame.
 */
function createWindowState(app, screen, { defaultWidth, defaultHeight, minWidth, minHeight }) {
  const file = path.join(app.getPath('userData'), 'window-state.json')

  function read() {
    try {
      const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
      if (typeof raw !== 'object' || raw === null) return null
      return raw
    } catch {
      return null
    }
  }

  /** Drops a saved position that no longer lands on a connected display. */
  function visibleOn(bounds) {
    if (!Number.isFinite(bounds.x) || !Number.isFinite(bounds.y)) return false
    return screen.getAllDisplays().some((display) => {
      const a = display.workArea
      return (
        bounds.x < a.x + a.width &&
        bounds.x + bounds.width > a.x &&
        bounds.y < a.y + a.height &&
        bounds.y + bounds.height > a.y
      )
    })
  }

  const saved = read()

  const state = {
    width: Math.max(minWidth, Number(saved?.width) || defaultWidth),
    height: Math.max(minHeight, Number(saved?.height) || defaultHeight),
    x: undefined,
    y: undefined,
    isMaximized: Boolean(saved?.isMaximized),
  }

  if (saved && visibleOn({ x: saved.x, y: saved.y, width: state.width, height: state.height })) {
    state.x = saved.x
    state.y = saved.y
  }

  function write(window) {
    if (!window || window.isDestroyed()) return
    // getNormalBounds is the restored geometry, so maximizing does not overwrite
    // the size the window should return to
    const bounds = window.getNormalBounds()
    try {
      fs.writeFileSync(
        file,
        JSON.stringify({ ...bounds, isMaximized: window.isMaximized() }),
        'utf8',
      )
    } catch {
      /* a planner should not fail to close because its layout file is unwritable */
    }
  }

  /** Saves on the trailing edge so a drag-resize does not write on every frame. */
  function track(window) {
    let timer = null
    const schedule = () => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => write(window), 400)
    }
    for (const event of ['resize', 'move']) window.on(event, schedule)
    window.on('close', () => {
      if (timer) clearTimeout(timer)
      write(window)
    })
  }

  return { state, track }
}

module.exports = { createWindowState }
