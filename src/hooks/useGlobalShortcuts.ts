import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { anyOverlayOpen, useUiStore } from '@/stores/ui'
import { usePomodoroStore } from '@/stores/pomodoro'
import { todayKey } from '@/lib/date/service'
import { NAV_SHORTCUTS } from '@/lib/shortcuts'

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable
}

/**
 * Global shortcuts, driven by the same table the on-screen chips print from.
 *
 * The letters are navigation and nothing else. Actions that used to squat on them
 * — `n` opening quick-add, `p` starting a pomodoro — moved to keys the interface
 * actually advertises, so no chip names one thing and does another.
 */
export function useGlobalShortcuts() {
  const navigate = useNavigate()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const ui = useUiStore.getState()
      const typing = isTypingTarget(e.target)
      const overlay = anyOverlayOpen(ui)

      // Stand down only where a native menu already carries CmdOrCtrl+K: binding
      // it in both places means one keypress runs both handlers, so the menu
      // opens the palette and this toggle closes it again in the same tick.
      // Asking whether a menu owns the key, rather than whether this is a
      // desktop build, keeps the shortcut working on hosts that have no menu.
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        if (window.desktop?.menuOwnsCommandPalette) return
        e.preventDefault()
        ui.setSearchOpen(false)
        ui.setCommandOpen(!ui.commandOpen)
        return
      }

      // F1 opens the palette as the app's help surface — works even while typing
      if (e.key === 'F1') {
        e.preventDefault()
        ui.setSearchOpen(false)
        ui.setCommandOpen(true)
        return
      }

      if (typing || e.ctrlKey || e.metaKey || e.altKey) return

      // Shift+O floats the timer above other windows, or puts it away. Placed
      // ahead of the overlay guard on purpose: the card is a separate window,
      // not a page control, so it should still answer while focus mode is up —
      // which is exactly when you are most likely to want it.
      if (e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault()
        const api = window.desktop?.overlay
        if (api) {
          void api
            .isOpen()
            .then((open) => (open ? api.close() : api.open()))
            .catch(() => ui.pushToast('کارت شناور باز نشد', undefined, 'danger'))
        }
        return
      }

      // While a dialog, the palette or focus mode owns the screen, page keys must
      // not act underneath it — that used to leave the app on another route on close.
      if (overlay) return

      // Insert adds a task; the dashboard's add control prints this key.
      if (e.key === 'Insert') {
        e.preventDefault()
        ui.openQuickAdd(todayKey())
        return
      }

      // Shift+F starts a focus session. Deliberately not F5, which reloads.
      if (e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        usePomodoroStore.getState().startFocus()
        ui.setFocusModeOpen(true)
        return
      }
      if (e.shiftKey) return

      if (e.key === '/') {
        e.preventDefault()
        ui.setCommandOpen(false)
        ui.setSearchOpen(true)
        return
      }

      const pressed = e.key.toLowerCase()
      const nav = NAV_SHORTCUTS.find((s) => s.key === pressed || s.altKeys?.includes(pressed))
      if (nav) {
        e.preventDefault()
        navigate(nav.to)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate])
}
