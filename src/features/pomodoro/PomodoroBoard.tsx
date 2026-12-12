import { useEffect, useMemo, useState } from 'react'
import { Select } from '@/components/ui/primitives'
import { formatClock, usePomodoroClock } from './usePomodoroClock'
import { PHASE_LABELS, remainingSeconds, totalSecondsOf, usePomodoroStore } from '@/stores/pomodoro'
import { useSettingsStore } from '@/stores/settings'
import { useTasksStore } from '@/stores/tasks'
import { useSessionsStore, pomodoroCountForTask } from '@/stores/sessions'
import { occurrencesForDate } from '@/lib/selectors'
import { isTaskDone } from '@/lib/stats'
import { todayKey } from '@/lib/date/service'
import { faNum } from '@/lib/fa'
import { cn } from '@/lib/cn'

/**
 * The pomodoro, as one board.
 *
 * It used to be three: a card on the focus page, a full-screen overlay, and a
 * widget shared between them that agreed with neither. Each had its own
 * arrangement, so the same timer looked like a different feature depending on
 * where you met it. This is the single surface both places render, scaled by
 * `variant`.
 *
 * Three things the old design got wrong, fixed here:
 *
 *   - `TimerRing` was not a ring. It was a square slab with a progress bar
 *     stuck along the bottom, which read as a panel that had lost its label.
 *     The progress is now an honest ruled meter under the digits.
 *   - The controls changed shape with the phase: one button when idle, two
 *     while running, three when paused, so the cluster jumped under the cursor
 *     as the timer advanced. The slots are fixed now and inapplicable actions
 *     are dimmed in place.
 *   - Every control was an arrow glyph. This is a Persian, right-to-left
 *     product with heavy display type; the actions are words, which carry no
 *     direction to get wrong and match the rest of the interface.
 */
export function PomodoroBoard({ variant = 'panel' }: { variant?: 'panel' | 'stage' }) {
  const phase = usePomodoroStore((s) => s.phase)
  const endAt = usePomodoroStore((s) => s.endAt)
  const pausedRemainingSec = usePomodoroStore((s) => s.pausedRemainingSec)
  const taskId = usePomodoroStore((s) => s.taskId)
  const cycleCount = usePomodoroStore((s) => s.cycleCount)
  const store = usePomodoroStore
  const cfg = useSettingsStore((s) => s.pomodoro)

  const tasksMap = useTasksStore((s) => s.tasks)
  const doneOcc = useTasksStore((s) => s.doneOccurrences)
  const sessions = useSessionsStore((s) => s.sessions)

  const running = Boolean(endAt)
  const paused = !running && phase !== 'idle'
  usePomodoroClock(running)

  const remaining = phase === 'idle' ? cfg.focusMin * 60 : remainingSeconds({ endAt, pausedRemainingSec })
  const total = phase === 'idle' ? cfg.focusMin * 60 : totalSecondsOf(phase)
  const elapsed = Math.max(0, total - remaining)
  const progress = total > 0 ? elapsed / total : 0

  const resting = phase === 'shortBreak' || phase === 'longBreak'
  /** Work is acid, rest is mint, waiting is bone. Legible without reading. */
  const accent = phase === 'idle' ? 'var(--c-line-strong)' : resting ? 'var(--c-mint)' : 'var(--c-accent)'

  const todayOpen = useMemo(() => {
    const key = todayKey()
    return occurrencesForDate(Object.values(tasksMap), key).filter((t) => !isTaskDone(t, key, doneOcc))
  }, [tasksMap, doneOcc])

  const task = taskId ? tasksMap[taskId] : undefined
  const poms = pomodoroCountForTask(sessions, taskId)
  const stage = variant === 'stage'

  // the floating card is a window, so its state lives outside React
  const [overlayOpen, setOverlayOpen] = useState(false)
  const canFloat = Boolean(window.desktop?.overlay)
  useEffect(() => {
    if (!canFloat) return
    let alive = true
    const read = () => void window.desktop?.overlay?.isOpen().then((v) => alive && setOverlayOpen(v))
    read()
    const poll = window.setInterval(read, 2000)
    return () => {
      alive = false
      window.clearInterval(poll)
    }
  }, [canFloat])

  async function toggleOverlay() {
    const api = window.desktop?.overlay
    if (!api) return
    setOverlayOpen(await (overlayOpen ? api.close() : api.open()))
  }

  const primaryLabel = running ? 'توقف' : phase === 'idle' ? 'شروع تمرکز' : 'ادامه'
  const onPrimary = () => {
    const s = store.getState()
    if (s.endAt) s.pause()
    else if (s.phase === 'idle') s.startFocus()
    else s.resume()
  }

  return (
    <section
      aria-label="پومودورو"
      className={cn(
        'flex flex-col border-2 border-line-strong bg-card',
        // a grid item stretches by default; left to it the board grew to the
        // full column height and strung its own sections out with gaps
        stage ? 'w-full max-w-[560px] shadow-[10px_10px_0_#000]' : 'self-start shadow-[5px_5px_0_#000]',
      )}
    >
      <header className="flex items-center justify-between gap-3 border-b-2 border-line-strong px-4 py-2.5">
        <span
          className="border-2 border-black px-3 py-1 text-[11px] font-black text-black"
          style={{ background: accent }}
        >
          {phase === 'idle' ? 'آماده' : PHASE_LABELS[phase]}
          {paused ? ' · متوقف' : ''}
        </span>
        <CycleBlocks count={cycleCount} every={Math.max(1, cfg.longBreakEvery)} accent={accent} />
      </header>

      <div className={cn('px-5 text-center', stage ? 'py-8' : 'py-6')}>
        <p
          className={cn(
            'font-black leading-none tabular-nums tracking-[-0.045em] text-ink',
            stage ? 'text-[clamp(4.5rem,14vw,9rem)]' : 'text-[clamp(3rem,9vw,4.5rem)]',
          )}
          aria-live="off"
        >
          {/* keyed on the second so the mechanical step replays on each advance */}
          <span key={Math.ceil(remaining)} className="motion-safe:neo-tick inline-block">
            {faNum(formatClock(remaining))}
          </span>
        </p>

        <p className={cn('mt-3 truncate text-sm font-bold', task ? 'text-ink-2' : 'text-faint')}>
          {task ? task.title : 'بدون کار مشخص'}
          {task && poms > 0 ? ` · ${faNum(poms)} جلسه` : ''}
        </p>
      </div>

      {/* An honest meter: the bar fills as the session is spent. */}
      <div className="px-5">
        <div
          className="h-3.5 border-2 border-line-strong bg-app p-0.5"
          role="progressbar"
          aria-valuenow={Math.round(progress * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`پیشرفت جلسه: ${faNum(Math.round(progress * 100))} درصد`}
        >
          <div
            className="h-full transition-[width] duration-700"
            style={{ width: `${progress * 100}%`, background: accent }}
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[10px] font-black text-faint">
          <span className="tabular-nums">گذشته {faNum(formatClock(elapsed))}</span>
          <span className="tabular-nums">
            {phase === 'idle'
              ? `${faNum(cfg.focusMin)} دقیقه · استراحت ${faNum(cfg.shortBreakMin)}`
              : `مانده ${faNum(formatClock(remaining))}`}
          </span>
        </div>
      </div>

      {!stage && (
        <div className="mt-4 px-5">
          {todayOpen.length > 0 ? (
            <Select
              aria-label="انتخاب کار برای تمرکز"
              value={taskId ?? ''}
              onChange={(e) => store.getState().setTaskId(e.target.value || undefined)}
            >
              <option value="">بدون کار مشخص</option>
              {todayOpen.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </Select>
          ) : (
            <p className="border-2 border-dashed border-line px-3 py-2 text-center text-xs font-bold text-faint">
              امروز کاری باقی نمانده
            </p>
          )}
        </div>
      )}

      {/* Fixed slots: the primary slab never moves, and the two secondary
          actions hold their place even when they do not apply. */}
      <div className={cn('mt-5 grid gap-2 px-5 pb-5', stage && 'mt-7')}>
        <button
          onClick={onPrimary}
          className={cn(
            'w-full cursor-pointer border-2 border-black font-black text-black transition-transform',
            'shadow-[5px_5px_0_#000] hover:-translate-y-0.5 active:translate-x-1 active:translate-y-1 active:shadow-none',
            stage ? 'min-h-14 text-lg' : 'min-h-12 text-base',
          )}
          style={{ background: accent }}
        >
          {primaryLabel}
        </button>

        <div className="grid grid-cols-2 gap-2">
          <SecondaryAction label="رد کردن" disabled={phase === 'idle'} onClick={() => store.getState().skip()} />
          <SecondaryAction label="بازنشانی" disabled={phase === 'idle'} onClick={() => store.getState().reset()} />
        </div>

        {canFloat && (
          <button
            onClick={() => void toggleOverlay()}
            aria-pressed={overlayOpen}
            className={cn(
              'min-h-10 cursor-pointer border-2 text-xs font-black transition-colors',
              overlayOpen
                ? 'border-black bg-[var(--c-bone)] text-black'
                : 'border-dashed border-line-strong text-ink-2 hover:bg-[var(--c-bone)] hover:text-black',
            )}
          >
            {overlayOpen ? 'بستن کارت شناور' : 'کارت شناور روی صفحه'}
          </button>
        )}
      </div>
    </section>
  )
}

function SecondaryAction({
  label,
  disabled,
  onClick,
}: {
  label: string
  disabled: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'min-h-10 cursor-pointer border-2 border-line-strong text-xs font-black text-ink-2 transition-colors',
        'hover:bg-[var(--c-bone)] hover:text-black',
        // held in place rather than removed, so the row never reflows mid-session
        'disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-ink-2',
      )}
    >
      {label}
    </button>
  )
}

/** Filled blocks count pomodoros done toward the next long break. */
function CycleBlocks({ count, every, accent }: { count: number; every: number; accent: string }) {
  const inCycle = count % every
  const filled = inCycle === 0 && count > 0 ? every : inCycle
  return (
    <div className="flex items-center gap-1" aria-label={`چرخه: ${faNum(filled)} از ${faNum(every)}`}>
      {Array.from({ length: every }, (_, i) => (
        <span
          key={i}
          className="h-2.5 w-2.5 border-2 border-line-strong"
          style={i < filled ? { background: accent, borderColor: '#090909' } : undefined}
        />
      ))}
    </div>
  )
}
