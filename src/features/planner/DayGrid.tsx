import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { DateKey, Task } from '@/types'
import { PRIORITY_LABELS } from '@/types'
import { cn } from '@/lib/cn'
import { faNum } from '@/lib/fa'
import { isTodayDate, minutesToTime, nowMinutes } from '@/lib/date/service'
import { isTaskDone } from '@/lib/stats'
import { useTasksStore } from '@/stores/tasks'
import { useUiStore } from '@/stores/ui'
import { daySpan, layout, minutesOf } from './daySpan'
import { IconCheck, IconTarget } from '@/components/icons'
import { usePomodoroStore } from '@/stores/pomodoro'

const ROW_HEIGHT = 60
const GUTTER = 58
const SNAP = 15
const MIN_DURATION = 15

const PRIORITY_EDGE: Record<string, string> = {
  low: 'bg-[var(--c-mint)]',
  medium: 'bg-[var(--c-accent)]',
  high: 'bg-[var(--c-pink)]',
  urgent: 'bg-danger',
}

/**
 * The day as a ruled timetable — the week grid's sibling.
 *
 * The old day view drew hour labels as small overlays floating on the rules
 * rather than a rail, ran the full 24 hours with most of it empty, and offered no
 * way to schedule by pointing at a time. It keeps what the old timeline did well:
 * dragging a block moves it, dragging its bottom edge changes its duration.
 *
 * A single day has width the week does not, so each block carries its full time
 * range, its priority, and — once it is tall enough — its own complete and focus
 * controls, rather than making you open it to act on it.
 */
export function DayGrid({
  dateKey,
  timed,
  fullDay,
  onToggleFullDay,
}: {
  dateKey: DateKey
  timed: Task[]
  fullDay: boolean
  onToggleFullDay: () => void
}) {
  const updateTask = useTasksStore((s) => s.updateTask)
  const toggleOccurrence = useTasksStore((s) => s.toggleOccurrence)
  const doneOcc = useTasksStore((s) => s.doneOccurrences)
  const editTask = useUiStore((s) => s.editTask)
  const openTaskEditor = useUiStore((s) => s.openTaskEditor)
  const pushToast = useUiStore((s) => s.pushToast)

  const scrollRef = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<null | {
    id: string
    mode: 'move' | 'resize'
    startY: number
    origStart: number
    origDur: number
  }>(null)
  const [ghost, setGhost] = useState<null | { startMin: number; durMin: number }>(null)

  const [startHour, endHour] = useMemo(() => daySpan(timed, fullDay), [timed, fullDay])
  const hours = useMemo(
    () => Array.from({ length: endHour - startHour }, (_, i) => startHour + i),
    [startHour, endHour],
  )
  const spanMin = (endHour - startHour) * 60
  const gridHeight = hours.length * ROW_HEIGHT
  const pxPerMin = gridHeight / spanMin
  const topOf = (min: number) => (min - startHour * 60) * pxPerMin
  const hiddenCount = fullDay ? 0 : 24 - hours.length

  const blocks = useMemo(() => layout(timed), [timed])
  const snap = useCallback((v: number) => Math.round(v / SNAP) * SNAP, [])

  // open on the first block rather than at the top of the span
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const starts = timed.filter((t) => t.startTime).map((t) => minutesOf(t.startTime!))
    const first = starts.length ? Math.min(...starts) : Math.max(startHour, 8) * 60
    const target = isTodayDate(dateKey) ? Math.min(first, nowMinutes()) : first
    el.scrollTop = Math.max(0, topOf(target) - ROW_HEIGHT / 2)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateKey, startHour, endHour])

  // drag to move, or drag the bottom edge to change the duration
  useEffect(() => {
    if (!drag) return
    document.body.dataset.dragging = 'true'
    const onMove = (e: PointerEvent) => {
      const deltaMin = (e.clientY - drag.startY) / pxPerMin
      if (drag.mode === 'move') {
        const next = Math.min(24 * 60 - drag.origDur, Math.max(0, snap(drag.origStart + deltaMin)))
        setGhost({ startMin: next, durMin: drag.origDur })
      } else {
        const next = Math.min(24 * 60 - drag.origStart, Math.max(MIN_DURATION, snap(drag.origDur + deltaMin)))
        setGhost({ startMin: drag.origStart, durMin: next })
      }
    }
    const onUp = () => {
      if (ghost) {
        const t = timed.find((x) => x.id === drag.id)
        if (t?.startTime) {
          updateTask(t.id, {
            startTime: minutesToTime(ghost.startMin),
            endTime: minutesToTime(Math.min(24 * 60 - 1, ghost.startMin + ghost.durMin)),
          })
        }
      }
      setDrag(null)
      setGhost(null)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      delete document.body.dataset.dragging
    }
  }, [drag, ghost, pxPerMin, snap, timed, updateTask])

  /** Clicking empty grid schedules there — the way every calendar behaves. */
  function createAt(e: React.MouseEvent<HTMLDivElement>) {
    if (e.target !== e.currentTarget) return
    const rect = e.currentTarget.getBoundingClientRect()
    const min = startHour * 60 + (e.clientY - rect.top) / pxPerMin
    const snapped = Math.max(0, Math.min(23 * 60 + 45, Math.round(min / 30) * 30))
    openTaskEditor({ dateKey, startTime: minutesToTime(snapped) })
  }

  return (
    <div className="border-2 border-line-strong bg-card">
      <div ref={scrollRef} className="thin-scroll max-h-[min(52dvh,440px)] overflow-y-auto">
        <div className="grid" style={{ gridTemplateColumns: `${GUTTER}px minmax(0,1fr)`, height: gridHeight }}>
          {/* hour rail */}
          <div className="relative border-l-2 border-line-strong">
            {hours.map((h, i) => (
              <div
                key={h}
                className="absolute inset-x-0 flex justify-center border-t border-line pt-0.5 text-[10px] font-bold tabular-nums text-faint"
                style={{ top: i * ROW_HEIGHT, height: ROW_HEIGHT }}
              >
                {faNum(`${String(h).padStart(2, '0')}:۰۰`.replace('۰۰', '00'))}
              </div>
            ))}
          </div>

          {/* the day itself */}
          <div className="relative cursor-copy" onClick={createAt}>
            {hours.map((h, i) => (
              <div
                key={h}
                aria-hidden
                className="pointer-events-none absolute inset-x-0 border-t border-line"
                style={{ top: i * ROW_HEIGHT }}
              />
            ))}

            {isTodayDate(dateKey) && nowMinutes() >= startHour * 60 && nowMinutes() <= endHour * 60 && (
              <div
                aria-hidden
                className="pointer-events-none absolute inset-x-0 z-30 h-0.5 bg-danger"
                style={{ top: topOf(nowMinutes()) }}
              >
                <span className="absolute -top-1.5 end-0 h-3 w-3 border-2 border-black bg-danger" />
              </div>
            )}

            {drag && ghost && (
              <div
                aria-hidden
                className="pointer-events-none absolute inset-x-2 z-20 border-2 border-dashed border-accent bg-accent-soft"
                style={{ top: topOf(ghost.startMin), height: ghost.durMin * pxPerMin }}
              >
                <span className="absolute end-1 top-0.5 bg-accent px-1 text-[10px] font-black tabular-nums text-accent-ink">
                  {faNum(minutesToTime(ghost.startMin))}
                </span>
              </div>
            )}

            {blocks.map(({ task, startMin, durationMin, lane, laneCount }) => {
              const g = drag?.id === task.id ? ghost : null
              const sMin = g ? g.startMin : startMin
              const dMin = g ? g.durMin : durationMin
              const width = 100 / laneCount
              const height = Math.max(22, dMin * pxPerMin - 2)
              const done = isTaskDone(task, dateKey, doneOcc)
              const dragging = drag?.id === task.id

              return (
                <div
                  key={task.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`${task.title}، ساعت ${faNum(task.startTime ?? '')}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      editTask(task.id)
                    }
                  }}
                  onPointerDown={(e) => {
                    if (e.button !== 0) return
                    e.preventDefault()
                    setDrag({ id: task.id, mode: 'move', startY: e.clientY, origStart: startMin, origDur: durationMin })
                    setGhost({ startMin, durMin: durationMin })
                  }}
                  onClick={(e) => {
                    e.stopPropagation()
                    if (!dragging) editTask(task.id)
                  }}
                  className={cn(
                    'group/blk absolute z-10 flex cursor-grab flex-col overflow-hidden border-2 border-black bg-card ps-2 pe-1.5 py-1 text-start',
                    'shadow-[3px_3px_0_#000]',
                    done && 'opacity-60',
                    dragging && 'z-30 opacity-70',
                  )}
                  style={{
                    top: topOf(sMin),
                    height,
                    insetInlineStart: `calc(${lane * width}% + 4px)`,
                    width: `calc(${width}% - 8px)`,
                  }}
                >
                  <span aria-hidden className={cn('absolute inset-y-0 end-0 w-1.5', PRIORITY_EDGE[task.priority])} />

                  <div className="flex min-w-0 items-center gap-2">
                    <span className="shrink-0 text-[10px] font-black tabular-nums text-faint">
                      {faNum(task.startTime ?? '')}
                      {task.endTime ? `–${faNum(task.endTime)}` : ''}
                    </span>
                    <span className={cn('truncate text-xs font-black', done && 'line-through')}>{task.title}</span>
                  </div>

                  {height >= 56 && (
                    <div className="mt-auto flex items-center justify-between gap-2 pb-0.5">
                      <span className="text-[10px] font-bold text-faint">{PRIORITY_LABELS[task.priority]}</span>
                      {/* on a full-width day, acting on a block should not require opening it */}
                      <span className="flex items-center gap-1 opacity-0 transition-opacity group-hover/blk:opacity-100">
                        {!done && (
                          <button
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation()
                              usePomodoroStore.getState().startFocus(task.id)
                              pushToast(`تمرکز روی «${task.title}» شروع شد`, undefined, 'success')
                            }}
                            aria-label={`شروع تمرکز برای ${task.title}`}
                            className="flex h-6 w-6 items-center justify-center border border-line-strong hover:bg-accent hover:text-accent-ink"
                          >
                            <IconTarget width={11} height={11} />
                          </button>
                        )}
                        <button
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation()
                            if (!done) pushToast('انجام شد', task.title, 'success')
                            toggleOccurrence(task.id, dateKey, done)
                          }}
                          aria-label={done ? `لغو انجام ${task.title}` : `انجام ${task.title}`}
                          className={cn(
                            'flex h-6 w-6 items-center justify-center border',
                            done ? 'border-accent bg-accent text-accent-ink' : 'border-line-strong hover:bg-accent hover:text-accent-ink',
                          )}
                        >
                          <IconCheck width={11} height={11} strokeWidth={3} />
                        </button>
                      </span>
                    </div>
                  )}

                  {/* bottom edge changes the duration */}
                  <div
                    role="presentation"
                    title="کشیدن برای تغییر مدت"
                    onPointerDown={(e) => {
                      if (e.button !== 0) return
                      e.preventDefault()
                      e.stopPropagation()
                      setDrag({ id: task.id, mode: 'resize', startY: e.clientY, origStart: startMin, origDur: durationMin })
                      setGhost({ startMin, durMin: durationMin })
                    }}
                    className="absolute inset-x-0 bottom-0 h-2 cursor-ns-resize bg-transparent hover:bg-accent/40"
                  />
                </div>
              )
            })}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-line-strong px-3 py-1.5 text-[10px] font-bold text-faint">
        <span>روی خانهٔ خالی بزنید تا کار بسازید · بکشید تا جابه‌جا شود · لبهٔ پایین را بکشید تا مدت عوض شود</span>
        <button
          onClick={onToggleFullDay}
          className="min-h-6 border border-line-strong px-2 py-0.5 font-black hover:bg-accent hover:text-accent-ink"
        >
          {fullDay
            ? 'فقط ساعات کاری'
            : hiddenCount > 0
              ? `نمایش ۲۴ ساعت (${faNum(hiddenCount)} ساعت پنهان)`
              : 'نمایش ۲۴ ساعت'}
        </button>
      </div>
    </div>
  )
}
