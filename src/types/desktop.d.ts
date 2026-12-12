import type { CalendarYearData } from '@/types'

export type MenuCommand =
  | 'menu:quick-add'
  | 'menu:search'
  | 'menu:command-palette'
  | 'menu:settings'
  | 'menu:shortcuts'
  | 'menu:about'
  | 'menu:start-focus'

export interface UpdaterState {
  configured: boolean
  status: 'disabled' | 'idle' | 'checking' | 'current' | 'available' | 'downloading' | 'downloaded' | 'error'
  currentVersion: string
  availableVersion?: string
  percent?: number
  error?: string
}

declare global {
  interface Window {
    desktop?: {
      platform: string
      isDesktop: true
      /**
       * True when a native menu already carries Ctrl+K. Electron's menu did, so
       * the renderer had to stand down or one keypress ran both handlers and the
       * palette opened and closed in the same tick. Tauri has no such menu, so
       * it leaves this unset and the renderer keeps the binding.
       */
      menuOwnsCommandPalette?: boolean
      app: {
        getInfo: () => Promise<{ version: string; packaged: boolean; platform: string }>
      }
      preferences: {
        getRuntime: () => Promise<{ minimizeToTray: boolean; launchAtLogin: boolean }>
        setRuntime: (patch: Partial<{ minimizeToTray: boolean; launchAtLogin: boolean }>) => Promise<{ minimizeToTray: boolean; launchAtLogin: boolean }>
      }
      calendar: {
        getCachedYear: (year: number) => Promise<CalendarYearData | null>
        refreshYear: (year: number) => Promise<CalendarYearData>
      }
      backup: {
        list: () => Promise<Array<{ name: string; createdAt: number; size: number }>>
        save: (payload: string, reason?: 'manual' | 'before-restore' | 'automatic') => Promise<{ name: string; createdAt: number; size: number }>
        read: (name: string) => Promise<string>
      }
      updater: {
        getState: () => Promise<UpdaterState>
        check: () => Promise<UpdaterState>
        download: () => Promise<UpdaterState>
        install: () => Promise<void>
        onStatus: (handler: (state: UpdaterState) => void) => () => void
      }
      /** window controls for the custom title bar */
      window?: {
        minimise: () => void
        toggleMaximise: () => void
        close: () => void
        isMaximised: () => Promise<boolean>
        /** returns an unsubscribe function */
        onMaximised: (handler: (maximised: boolean) => void) => () => void
      }
      /** the always-on-top timer card; absent on hosts that cannot float a window */
      overlay?: {
        open: () => Promise<boolean>
        close: () => Promise<boolean>
        isOpen: () => Promise<boolean>
      }
      setTheme?: (theme: 'light' | 'dark' | 'system') => void
      /** returns an unsubscribe function */
      onMenuCommand?: (handler: (command: MenuCommand) => void) => () => void
    }
  }
}

export {}
