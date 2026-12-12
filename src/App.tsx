import { useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { AppShell } from '@/features/shell/AppShell'
import { Dashboard } from '@/features/dashboard/Dashboard'
import { CalendarPage } from '@/features/calendar/CalendarPage'
import { PlannerPage } from '@/features/planner/PlannerPage'
import { FocusPage } from '@/features/pomodoro/FocusPage'
import { FocusOverlay } from '@/features/pomodoro/FocusOverlay'
import { PhaseAlert } from '@/features/pomodoro/PhaseAlert'
import { startPomodoroSync } from '@/features/pomodoro/crossWindowSync'
import { StatsPage } from '@/features/statistics/StatsPage'
import { NotesPage } from '@/features/notes/NotesPage'
import { HabitsPage } from '@/features/habits/HabitsPage'
import { SettingsPage } from '@/features/settings/SettingsPage'
import { TaskModal } from '@/features/tasks/TaskModal'
import { QuickAddModal } from '@/features/tasks/QuickAddModal'
import { CommandPalette } from '@/features/command/CommandPalette'
import { SearchDialog } from '@/features/search/SearchDialog'
import { ToastHost } from '@/components/ToastHost'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { useTheme } from '@/hooks/useTheme'
import { useGlobalShortcuts } from '@/hooks/useGlobalShortcuts'
import { useDesktopIntegration } from '@/hooks/useDesktopIntegration'
import { useTaskReminders } from '@/hooks/useTaskReminders'
import { useAutomaticBackups } from '@/hooks/useAutomaticBackups'
import { useUiStore } from '@/stores/ui'
import { usePomodoroStore, useUiBus } from '@/stores/pomodoro'
import { useCalendarStore } from '@/stores/calendar'
import { getJalaliParts, todayKey } from '@/lib/date/service'

export default function App() {
  useTheme()
  useGlobalShortcuts()
  useDesktopIntegration()
  useTaskReminders()
  useAutomaticBackups()
  const focusModeOpen = useUiStore((s) => s.focusModeOpen)
  const { pathname } = useLocation()

  // Load cached Iranian occasions immediately, then refresh stale yearly data
  // in the background. The bundled fixed-date calendar remains the fallback.
  useEffect(() => {
    const year = getJalaliParts(todayKey()).jy
    void useCalendarStore.getState().initializeYear(year)
    let currentDay = todayKey()
    const timer = window.setInterval(() => {
      const nextDay = todayKey()
      if (nextDay === currentDay) return
      currentDay = nextDay
      void useCalendarStore.getState().initializeYear(getJalaliParts(nextDay).jy)
    }, 30_000)
    return () => window.clearInterval(timer)
  }, [])

  // global pomodoro ticker — completes phases even in background tabs (throttled)
  useEffect(() => {
    const id = window.setInterval(() => usePomodoroStore.getState().tick(), 500)
    const onVisible = () => {
      if (document.visibilityState === 'visible') usePomodoroStore.getState().tick()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  // the overlay card writes to the same persisted slice; without this the main
  // window would not notice a session started from it
  useEffect(() => startPomodoroSync(), [])

  // bridge: pomodoro engine → ui toasts
  useEffect(() => {
    useUiBus.setState({
      pushToast: (title, body) => useUiStore.getState().pushToast(title, body),
    })
  }, [])

  return (
    <AppShell>
      {/* a page that throws must not take the shell with it: the sidebar stays
          usable and navigating away clears the error */}
      <ErrorBoundary resetKey={pathname}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/planner" element={<PlannerPage />} />
          <Route path="/focus" element={<FocusPage />} />
          <Route path="/stats" element={<StatsPage />} />
          <Route path="/notes" element={<NotesPage />} />
          <Route path="/habits" element={<HabitsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Dashboard />} />
        </Routes>
      </ErrorBoundary>

      <TaskModal />
      <QuickAddModal />
      <CommandPalette />
      <SearchDialog />
      {focusModeOpen && <FocusOverlay />}
      <PhaseAlert />
      <ToastHost />
    </AppShell>
  )
}
