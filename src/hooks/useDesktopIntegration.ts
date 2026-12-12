import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUiStore } from '@/stores/ui'
import { useSettingsStore } from '@/stores/settings'
import { todayKey } from '@/lib/date/service'
import { APP_VERSION } from '@/version'
import { usePomodoroStore } from '@/stores/pomodoro'

/**
 * Connects the native Windows menu to the app. Without this the menu items are
 * inert and the only way to reach quick-add or search is the in-page shortcut,
 * which is not discoverable from the menu bar every other desktop app has.
 */
export function useDesktopIntegration() {
  const navigate = useNavigate()
  const theme = useSettingsStore((s) => s.theme)
  const minimizeToTray = useSettingsStore((s) => s.minimizeToTray)
  const launchAtLogin = useSettingsStore((s) => s.launchAtLogin)

  useEffect(() => {
    const off = window.desktop?.onMenuCommand?.((command) => {
      const ui = useUiStore.getState()
      switch (command) {
        case 'menu:quick-add':
          ui.openQuickAdd(todayKey())
          break
        case 'menu:search':
          ui.setCommandOpen(false)
          ui.setSearchOpen(true)
          break
        case 'menu:command-palette':
          ui.setSearchOpen(false)
          // toggle, so a second Ctrl+K dismisses it the way it does on the web
          ui.setCommandOpen(!ui.commandOpen)
          break
        case 'menu:settings':
          navigate('/settings')
          break
        case 'menu:shortcuts':
          ui.pushToast(
            'میان‌برهای صفحه‌کلید',
            'N افزودن · P تمرکز · T خانه · C تقویم · / جستجو · Ctrl+K دستورات · Esc بستن',
          )
          break
        case 'menu:about':
          ui.pushToast('سامان — برنامه‌ریز فارسی', `نسخهٔ ${APP_VERSION} · داده‌ها فقط روی همین دستگاه ذخیره می‌شوند.`)
          break
        case 'menu:start-focus':
          usePomodoroStore.getState().startFocus()
          ui.setFocusModeOpen(true)
          break
      }
    })
    return off
  }, [navigate])

  // mirror the theme so the next launch opens on the right background colour
  useEffect(() => {
    window.desktop?.setTheme?.(theme)
  }, [theme])

  useEffect(() => {
    void window.desktop?.preferences.setRuntime({ minimizeToTray, launchAtLogin }).catch(() => {
      useUiStore.getState().pushToast('تنظیم ویندوز ذخیره نشد', 'یک‌بار برنامه را دوباره باز و تلاش کن.', 'danger')
    })
  }, [launchAtLogin, minimizeToTray])
}
