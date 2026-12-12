import { invoke, isTauri } from '@tauri-apps/api/core'
import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from '@tauri-apps/plugin-notification'
import { listen } from '@tauri-apps/api/event'
import { getCurrentWindow } from '@tauri-apps/api/window'
import type { CalendarYearData } from '@/types'
import type { MenuCommand, UpdaterState } from '@/types/desktop'

/**
 * Serves `window.desktop` from the Tauri runtime.
 *
 * The whole app talks to the shell through that one object — seven files, one
 * interface — so the move off Electron is a matter of supplying the same shape
 * from a different host. No feature code changes.
 *
 * Two deliberate differences from the Electron preload:
 *
 *   - `menuOwnsCommandPalette` is absent. Electron carried Ctrl+K on its native
 *     menu, so the renderer had to stand down or the key would fire twice and
 *     the palette would open and close in the same tick. There is no native menu
 *     here, so the renderer keeps the binding.
 *   - `updater` reports `disabled`, which is exactly what the Electron build
 *     reported whenever no release channel was configured — and none is.
 */

/** Tauri passes command arguments as camelCase and converts them for Rust. */
function bridge(): NonNullable<Window['desktop']> {
  const appWindow = getCurrentWindow()

  return {
    // the rest of the app compares against Electron's spelling of the platform
    platform: 'win32',
    isDesktop: true,

    app: {
      getInfo: () => invoke('app_info'),
    },

    preferences: {
      getRuntime: () => invoke('preferences_get'),
      setRuntime: (patch) => invoke('preferences_set', { patch }),
    },

    calendar: {
      getCachedYear: (year: number) => invoke<CalendarYearData | null>('calendar_cached_year', { year }),
      refreshYear: (year: number) => invoke<CalendarYearData>('calendar_refresh_year', { year }),
    },

    backup: {
      list: () => invoke('backup_list'),
      save: (payload: string, reason?: 'manual' | 'before-restore' | 'automatic') =>
        invoke('backup_save', { payload, reason }),
      read: (name: string) => invoke('backup_read', { name }),
    },

    updater: {
      getState: () => invoke<UpdaterState>('updater_state'),
      check: () => invoke<UpdaterState>('updater_state'),
      download: () => invoke<UpdaterState>('updater_state'),
      install: async () => {},
      // nothing ever changes while no channel is configured, so there is no
      // stream to subscribe to — but the caller still needs an unsubscribe
      onStatus: () => () => {},
    },

    window: {
      minimise: () => void appWindow.minimize(),
      toggleMaximise: () => void appWindow.toggleMaximize(),
      // close goes through the window's close request so the main process can
      // hide to the tray instead of quitting, exactly as it did before
      close: () => void appWindow.close(),
      isMaximised: () => appWindow.isMaximized(),
      onMaximised: (handler) => {
        const pending = appWindow.onResized(() => {
          void appWindow.isMaximized().then(handler)
        })
        let stop: (() => void) | undefined
        let cancelled = false
        void pending.then((unlisten) => {
          if (cancelled) unlisten()
          else stop = unlisten
        })
        return () => {
          cancelled = true
          stop?.()
        }
      },
    },

    overlay: {
      open: () => invoke<boolean>('overlay_open'),
      close: () => invoke<boolean>('overlay_close'),
      isOpen: () => invoke<boolean>('overlay_is_open'),
    },

    // the window is painted by the app itself and the product is single-theme,
    // so there is no native appearance to mirror
    setTheme: () => {},

    onMenuCommand: (handler: (command: MenuCommand) => void) => {
      const pending = listen<string>('menu', (event) => handler(event.payload as MenuCommand))
      let stop: (() => void) | undefined
      let cancelled = false
      void pending.then((unlisten) => {
        if (cancelled) unlisten()
        else stop = unlisten
      })
      return () => {
        cancelled = true
        stop?.()
      }
    },
  }
}


/**
 * A Web Notification API backed by the native notifier.
 *
 * WebView2 does not implement `window.Notification` at all, so the reminder and
 * pomodoro code — which calls `new Notification(...)` and reads
 * `Notification.permission` — would fail silently: no error, no notification,
 * a feature that simply never fires. Rather than rewrite three call sites and a
 * settings toggle around a Tauri-specific API, the standard interface is
 * supplied on top of the plugin.
 *
 * `permission` has to be a synchronous property to match the web API, while the
 * native check is async, so the answer is cached and refreshed whenever it is
 * asked for or granted.
 */
function installNotificationShim(): void {
  let permission: NotificationPermission = 'default'

  const refresh = async () => {
    try {
      permission = (await isPermissionGranted()) ? 'granted' : 'default'
    } catch {
      permission = 'denied'
    }
  }
  void refresh()

  class TauriNotification {
    static get permission(): NotificationPermission {
      return permission
    }

    static async requestPermission(): Promise<NotificationPermission> {
      try {
        if (await isPermissionGranted()) {
          permission = 'granted'
          return permission
        }
        permission = (await requestPermission()) === 'granted' ? 'granted' : 'denied'
      } catch {
        permission = 'denied'
      }
      return permission
    }

    constructor(title: string, options?: { body?: string }) {
      try {
        sendNotification({ title, body: options?.body })
      } catch {
        /* a refused notification must never take down the caller */
      }
    }
  }

  window.Notification = TauriNotification as unknown as typeof Notification
}

/** Call before rendering, so the first paint already sees the desktop surface. */
export function installTauriBridge(): void {
  if (typeof window === 'undefined' || !isTauri() || window.desktop) return
  window.desktop = bridge()
  installNotificationShim()
}
