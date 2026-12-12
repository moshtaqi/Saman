import { useEffect, useRef } from 'react'
import { IconButton, useFocusTrap, useScrollLock } from '@/components/ui/primitives'
import { PomodoroBoard } from './PomodoroBoard'
import { usePomodoroStore } from '@/stores/pomodoro'
import { useUiStore } from '@/stores/ui'
import { useSessionsStore, focusMinutesForTask, pomodoroCountForTask } from '@/stores/sessions'
import { durationLabel, faNum } from '@/lib/fa'
import { IconX } from '@/components/icons'

/**
 * Focus mode: the board, alone, on a dark field.
 *
 * The ground is the app's own ink rather than the acid yellow it used to be. A
 * focus session is the longest single dwell in the product — twenty-five
 * minutes on one screen — and a full-bleed field of the brightest colour in the
 * palette is the wrong thing to ask eyes to sit in. The acid is still here, on
 * the control you press, where it earns attention instead of demanding it.
 */
export function FocusOverlay() {
  const taskId = usePomodoroStore((s) => s.taskId)
  const cycleCount = usePomodoroStore((s) => s.cycleCount)
  const setFocusModeOpen = useUiStore((s) => s.setFocusModeOpen)
  const store = usePomodoroStore
  const sessions = useSessionsStore((s) => s.sessions)

  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref, true)
  useScrollLock(true)

  // Escape leaves focus mode, Space starts/pauses — the two things you reach for
  // without looking. Both were unbound, and the app's own help text promised Esc.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setFocusModeOpen(false)
        return
      }
      if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        const s = store.getState()
        if (s.endAt) s.pause()
        else if (s.phase === 'idle') s.startFocus()
        else s.resume()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setFocusModeOpen, store])

  const poms = pomodoroCountForTask(sessions, taskId)
  const minutes = focusMinutesForTask(sessions, taskId)

  return (
    <div
      ref={ref}
      className="neo-crosses fixed inset-0 z-[60] flex flex-col items-center justify-center gap-6 overflow-y-auto bg-[#090909] p-6 text-[var(--c-bone)] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="حالت تمرکز"
    >
      <div aria-hidden className="pointer-events-none absolute inset-4 z-[1] border-3 border-line-strong" />

      <IconButton
        label="خروج از حالت تمرکز"
        onClick={() => setFocusModeOpen(false)}
        className="absolute end-8 top-8 z-10 h-11 w-11 border-2 border-line-strong bg-transparent text-[var(--c-bone)] hover:bg-[var(--c-bone)] hover:text-black"
      >
        <IconX width={19} height={19} />
      </IconButton>

      <div className="relative z-10 w-full max-w-[560px]">
        <PomodoroBoard variant="stage" />
      </div>

      <div
        className="relative z-10 flex items-center gap-5 border-2 border-line-strong bg-card px-5 py-2.5 text-sm font-black text-[var(--c-bone)] shadow-[5px_5px_0_#000]"
        aria-live="polite"
      >
        <span>{faNum(poms)} جلسه</span>
        <span aria-hidden className="h-4 w-0.5 bg-[var(--c-bone)]" />
        <span>{durationLabel(Math.round(minutes))}</span>
        <span aria-hidden className="h-4 w-0.5 bg-[var(--c-bone)]" />
        <span>چرخه {faNum(cycleCount)}</span>
      </div>

      <p className="relative z-10 text-[11px] font-black text-faint">Space شروع یا توقف · Esc خروج</p>
    </div>
  )
}
