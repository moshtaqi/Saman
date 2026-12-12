const { Menu, MenuItem, shell } = require('electron')

/**
 * Electron ships an English File/Edit/View menu by default. `autoHideMenuBar`
 * only hides it — pressing Alt still drops an English menu into a fully Persian
 * RTL app, and the standard accelerators it carries are the only reason those
 * shortcuts work at all. This replaces it with the same accelerators under
 * Persian labels.
 */
function buildAppMenu(send) {
  const template = [
    {
      label: 'پرونده',
      submenu: [
        {
          label: 'کار جدید',
          accelerator: 'CmdOrCtrl+N',
          click: () => send('menu:quick-add'),
        },
        {
          label: 'جستجو',
          accelerator: 'CmdOrCtrl+F',
          click: () => send('menu:search'),
        },
        {
          label: 'پالت دستورات',
          accelerator: 'CmdOrCtrl+K',
          click: () => send('menu:command-palette'),
        },
        { type: 'separator' },
        { label: 'تنظیمات', accelerator: 'CmdOrCtrl+,', click: () => send('menu:settings') },
        { type: 'separator' },
        { label: 'خروج', accelerator: 'CmdOrCtrl+Q', role: 'quit' },
      ],
    },
    {
      label: 'ویرایش',
      submenu: [
        { label: 'واگرد', accelerator: 'CmdOrCtrl+Z', role: 'undo' },
        { label: 'از نو', accelerator: 'CmdOrCtrl+Y', role: 'redo' },
        { type: 'separator' },
        { label: 'برش', accelerator: 'CmdOrCtrl+X', role: 'cut' },
        { label: 'کپی', accelerator: 'CmdOrCtrl+C', role: 'copy' },
        { label: 'چسباندن', accelerator: 'CmdOrCtrl+V', role: 'paste' },
        { label: 'انتخاب همه', accelerator: 'CmdOrCtrl+A', role: 'selectAll' },
      ],
    },
    {
      label: 'نما',
      submenu: [
        { label: 'بارگذاری دوباره', accelerator: 'CmdOrCtrl+R', role: 'reload' },
        { type: 'separator' },
        { label: 'بزرگ‌نمایی بیشتر', accelerator: 'CmdOrCtrl+Plus', role: 'zoomIn' },
        { label: 'بزرگ‌نمایی کمتر', accelerator: 'CmdOrCtrl+-', role: 'zoomOut' },
        { label: 'اندازهٔ اصلی', accelerator: 'CmdOrCtrl+0', role: 'resetZoom' },
        { type: 'separator' },
        { label: 'تمام‌صفحه', accelerator: 'F11', role: 'togglefullscreen' },
      ],
    },
    {
      label: 'راهنما',
      submenu: [
        {
          label: 'میان‌برهای صفحه‌کلید',
          click: () => send('menu:shortcuts'),
        },
        {
          label: 'دربارهٔ سامان',
          click: () => send('menu:about'),
        },
      ],
    },
  ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

/**
 * Electron gives a renderer no context menu at all, so right-clicking a field in
 * a note or a task title does nothing — no copy, no paste, no spelling suggestions.
 */
function attachContextMenu(webContents) {
  webContents.on('context-menu', (_event, params) => {
    const menu = new Menu()
    const { editFlags, isEditable, selectionText, misspelledWord, dictionarySuggestions, linkURL } = params

    for (const suggestion of dictionarySuggestions ?? []) {
      menu.append(
        new MenuItem({
          label: suggestion,
          click: () => webContents.replaceMisspelling(suggestion),
        }),
      )
    }
    if (misspelledWord) {
      menu.append(new MenuItem({ type: 'separator' }))
    }

    if (isEditable) {
      menu.append(new MenuItem({ label: 'واگرد', role: 'undo', enabled: editFlags.canUndo }))
      menu.append(new MenuItem({ label: 'از نو', role: 'redo', enabled: editFlags.canRedo }))
      menu.append(new MenuItem({ type: 'separator' }))
      menu.append(new MenuItem({ label: 'برش', role: 'cut', enabled: editFlags.canCut }))
    }
    if (isEditable || selectionText) {
      menu.append(new MenuItem({ label: 'کپی', role: 'copy', enabled: editFlags.canCopy }))
    }
    if (isEditable) {
      menu.append(new MenuItem({ label: 'چسباندن', role: 'paste', enabled: editFlags.canPaste }))
      menu.append(new MenuItem({ label: 'انتخاب همه', role: 'selectAll' }))
    }

    if (linkURL && /^https?:\/\//.test(linkURL)) {
      if (menu.items.length) menu.append(new MenuItem({ type: 'separator' }))
      menu.append(
        new MenuItem({ label: 'باز کردن پیوند در مرورگر', click: () => void shell.openExternal(linkURL) }),
      )
      menu.append(
        new MenuItem({ label: 'کپی نشانی پیوند', click: () => webContents.copyLinkURL?.() }),
      )
    }

    if (menu.items.length) menu.popup()
  })
}

module.exports = { buildAppMenu, attachContextMenu }
