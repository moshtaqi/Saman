import { useEffect } from 'react'
import { formatClock, usePomodoroClock } from './usePomodoroClock'
import { startPomodoroSync } from './crossWindowSync'
import { PHASE_LABELS, remainingSeconds, totalSecondsOf, usePomodoroStore } from '@/stores/pomodoro'
import { useSettingsStore } from '@/stores/settings'
import { useTasksStore } from '@/stores/tasks'
import { faNum } from '@/lib/fa'
import { cn } from '@/lib/cn'

/**
 * The timer as a heads-up card, pinned above other windows.
 *
 * This renders in its own small always-on-top window, so it is deliberately not
 * the app: no shell, no router, no engine. `main.tsx` mounts it directly, which
 * is what keeps the 500ms pomodoro tick — the thing that records sessions and
 * advances phases — exclusively in the main window. Two windows running that
 * loop would record every session twice.
 *
 * So this reads the shared state and issues commands. Everything else is the
 * main window's job, even when it is hidden in the tray.
 */
export function OverlayCard() {
  const phase = usePomodoroStore((s) => s.phase)
  const endAt = usePomodoroStore((s) => s.endAt)
  const pausedRemainingSec = usePomodoroStore((s) => s.pausedRemainingSec)
  const taskId = usePomodoroStore((s) => s.taskId)
  const store = usePomodoroStore
  const cfg = useSettingsStore((s) => s.pomodoro)
  const tasksMap = useTasksStore((s) => s.tasks)

  const running = Boolean(endAt)
  const paused = !running && phase !== 'idle'
  // the digits count down from the local clock; only phase changes need syncing
  usePomodoroClock(true)

  useEffect(() => startPomodoroSync(), [])

  const remaining = phase === 'idle' ? cfg.focusMin * 60 : remainingSeconds({ endAt, pausedRemainingSec })
  const total = phase === 'idle' ? cfg.focusMin * 60 : totalSecondsOf(phase)
  const progress = total > 0 ? Math.max(0, total - remaining) / total : 0

  const resting = phase === 'shortBreak' || phase === 'longBreak'
  const accent = phase === 'idle' ? 'var(--c-line-strong)' : resting ? 'var(--c-mint)' : 'var(--c-accent)'
  const task = taskId ? tasksMap[taskId] : undefined

  const primaryLabel = running ? 'توقف' : phase === 'idle' ? 'شروع' : 'ادامه'
  const onPrimary = () => {
    const s = store.getState()
    if (s.endAt) s.pause()
    else if (s.phase === 'idle') s.startFocus()
    else s.resume()
  }

  return (
    // the whole card is the drag handle; the buttons opt out below, or the
    // window would move instead of responding to a press
    <div
      data-tauri-drag-region
      dir="rtl"
      className="flex h-dvh w-full cursor-grab select-none flex-col border-3 border-line-strong bg-card active:cursor-grabbing"
    >
      <header
        data-tauri-drag-region
        className="flex shrink-0 items-center justify-between gap-2 border-b-2 border-line-strong px-2.5 py-1"
      >
        <span
          data-tauri-drag-region
          className="border border-black px-2 py-0.5 text-[10px] font-black text-black"
          style={{ background: accent }}
        >
          {phase === 'idle' ? 'آماده' : PHASE_LABELS[phase]}
          {paused ? ' · متوقف' : ''}
        </span>
        <button
          onClick={() => void window.desktop?.overlay?.close()}
          aria-label="بستن کارت تایمر"
          className="flex h-5 w-5 shrink-0 items-center justify-center border border-line-strong text-[11px] font-black leading-none text-ink-2 hover:bg-[var(--c-bone)] hover:text-black"
        >
          ✕
        </button>
      </header>

      <div data-tauri-drag-region className="flex min-h-0 flex-1 flex-col justify-center px-3">
        <p
          data-tauri-drag-region
          className="text-center text-[2.6rem] font-black leading-none tabular-nums tracking-[-0.04em] text-ink"
        >
          {faNum(formatClock(remaining))}
        </p>
        {task && (
          <p data-tauri-drag-region className="mt-1 truncate text-center text-[10px] font-bold text-faint">
            {task.title}
          </p>
        )}
      </div>

      <div data-tauri-drag-region className="px-3">
        <div className="h-2 border border-line-strong bg-app p-px">
          <div
            className="h-full transition-[width] duration-700"
            style={{ width: `${progress * 100}%`, background: accent }}
          />
        </div>
      </div>

      <div className="grid shrink-0 grid-cols-2 gap-1.5 p-2.5">
        <button
          onClick={onPrimary}
          className={cn(
            'min-h-8 cursor-pointer border-2 border-black text-xs font-black text-black',
            'transition-transform active:translate-x-0.5 active:translate-y-0.5',
          )}
          style={{ background: accent }}
        >
          {primaryLabel}
        </button>
        <button
          onClick={() => store.getState().skip()}
          disabled={phase === 'idle'}
          className="min-h-8 cursor-pointer border-2 border-line-strong text-xs font-black text-ink-2 hover:bg-[var(--c-bone)] hover:text-black disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-ink-2"
        >
          رد کردن
        </button>
      </div>
    </div>
  )
}
