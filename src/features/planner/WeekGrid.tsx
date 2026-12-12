import { useEffect, useMemo, useRef, useState } from 'react'
import type { DateKey, Task } from '@/types'
import { cn } from '@/lib/cn'
import { faNum } from '@/lib/fa'
import {
  JALALI_WEEKDAYS_SHORT,
  isTodayDate,
  jalaliWeekdayIndex,
  minutesToTime,
  nowMinutes,
  toKey,
} from '@/lib/date/service'
import { occurrencesForDate } from '@/lib/selectors'
import { isTaskDone } from '@/lib/stats'
import { layout } from './daySpan'
import { useTasksStore } from '@/stores/tasks'
import { useUiStore } from '@/stores/ui'

const ROW_HEIGHT = 52 // px per hour
const GUTTER = 54 // px, the hour rail
/** the band a working day actually occupies, before content widens it */
const DEFAULT_START_HOUR = 7
const DEFAULT_END_HOUR = 23

const PRIORITY_EDGE: Record<string, string> = {
  low: 'bg-[var(--c-mint)]',
  medium: 'bg-[var(--c-accent)]',
  high: 'bg-[var(--c-pink)]',
  urgent: 'bg-danger',
}

/**
 * The week as a ruled timetable.
 *
 * The previous version was seven stacked day timelines: no hour rail, so blocks
 * floated with nothing to read them against; a full 24-hour span, so two thirds
 * of the grid was empty; and tasks without a start time were simply not drawn at
 * all, which quietly hid real work.
 *
 * The shape is the one every serious planner converged on — Google Calendar and
 * Fantastical for the hour rail and the all-day band, BusyCal for clamping the
 * span to working hours, Sunsama and Amie for keeping undated work visible beside
 * the grid rather than hiding it — rendered in this app's own vocabulary: hard
 * rules instead of hairlines, ink blocks instead of tinted cards, no radii.
 */
export function WeekGrid({
  week,
  selectedDateKey,
  onSelectDate,
}: {
  week: Date[]
  selectedDateKey: DateKey
  onSelectDate: (key: DateKey) => void
}) {
  const tasksMap = useTasksStore((s) => s.tasks)
  const doneOcc = useTasksStore((s) => s.doneOccurrences)
  const updateTask = useTasksStore((s) => s.updateTask)
  const editTask = useUiStore((s) => s.editTask)
  const openTaskEditor = useUiStore((s) => s.openTaskEditor)

  const [fullDay, setFullDay] = useState(false)
  const [dragOver, setDragOver] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  const tasks = useMemo(() => Object.values(tasksMap), [tasksMap])

  const days = useMemo(
    () =>
      week.map((d) => {
        const key = toKey(d)
        const occ = occurrencesForDate(tasks, key)
        return {
          key,
          timed: occ.filter((t) => t.startTime),
          untimed: occ.filter((t) => !t.startTime),
          remaining: occ.filter((t) => !isTaskDone(t, key, doneOcc)).length,
        }
      }),
    [week, tasks, doneOcc],
  )

  /**
   * Clamp the visible span to the working day, then widen it to cover anything
   * scheduled outside — Outlook's objection to hiding hours is that a hidden hour
   * can hold an event, so an hour that holds one is never hidden.
   */
  const [startHour, endHour] = useMemo(() => {
    if (fullDay) return [0, 24]
    const mins = days.flatMap((d) =>
      d.timed.map((t) => {
        const [h, m] = t.startTime!.split(':').map(Number)
        return h * 60 + m
      }),
    )
    const ends = days.flatMap((d) =>
      d.timed.map((t) => {
        const [h, m] = (t.endTime ?? t.startTime!).split(':').map(Number)
        return h * 60 + m
      }),
    )
    if (!mins.length) return [DEFAULT_START_HOUR, DEFAULT_END_HOUR]
    return [
      Math.min(DEFAULT_START_HOUR, Math.floor(Math.min(...mins) / 60)),
      Math.max(DEFAULT_END_HOUR, Math.ceil(Math.max(...ends) / 60) + 1),
    ]
  }, [days, fullDay])

  const hours = useMemo(
    () => Array.from({ length: endHour - startHour }, (_, i) => startHour + i),
    [startHour, endHour],
  )
  const spanMin = (endHour - startHour) * 60
  const gridHeight = hours.length * ROW_HEIGHT
  const topOf = (min: number) => ((min - startHour * 60) / spanMin) * gridHeight

  const hiddenCount = fullDay ? 0 : 24 - hours.length
  const anyUntimed = days.some((d) => d.untimed.length > 0)

  // open on the first task of the week rather than at the top of the span
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const firsts = days.flatMap((d) =>
      d.timed.map((t) => {
        const [h, m] = t.startTime!.split(':').map(Number)
        return h * 60 + m
      }),
    )
    const target = firsts.length ? Math.min(...firsts) : Math.max(startHour, 8) * 60
    el.scrollTop = Math.max(0, topOf(target) - ROW_HEIGHT)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [week[0]?.getTime(), startHour, endHour])

  /** Dropping onto a column moves the task to that day, keeping its time. */
  function onDrop(key: DateKey, e: React.DragEvent) {
    e.preventDefault()
    setDragOver(null)
    const id = e.dataTransfer.getData('text/plain')
    if (id) updateTask(id, { date: key })
  }

  /** Clicking empty grid schedules there — the way every calendar behaves. */
  function createAt(key: DateKey, e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    const min = startHour * 60 + ((e.clientY - rect.top) / gridHeight) * spanMin
    const snapped = Math.max(0, Math.min(23 * 60 + 45, Math.round(min / 30) * 30))
    openTaskEditor({ dateKey: key, startTime: minutesToTime(snapped) })
  }

  const gridTemplate = { gridTemplateColumns: `${GUTTER}px repeat(7, minmax(0, 1fr))` }

  // the hours below reserve 6px for their scrollbar; the rows above must as well
  const headTemplate = { ...gridTemplate, paddingInlineEnd: 6 }

  return (
    <div className="border-2 border-line-strong bg-card">
      {/* ── day header ── */}
      <div className="grid border-b-2 border-line-strong" style={headTemplate}>
        <div className="border-l-2 border-line-strong" />
        {days.map(({ key, remaining }) => {
          const today = isTodayDate(key)
          const selected = key === selectedDateKey
          return (
            <button
              key={key}
              onClick={() => onSelectDate(key)}
              className={cn(
                'flex flex-col items-center gap-0.5 border-l-2 border-line-strong px-1 py-2 text-center transition-colors last:border-l-0',
                selected && 'bg-accent text-accent-ink',
                !selected && today && 'bg-accent-soft text-accent-strong',
                !selected && !today && 'hover:bg-card-2',
              )}
            >
              <span className="text-[10px] font-bold">{JALALI_WEEKDAYS_SHORT[jalaliWeekdayIndex(key)]}</span>
              <span className="text-lg font-black leading-none tabular-nums">{faNum(Number(key.slice(8, 10)))}</span>
              <span className={cn('text-[10px] font-bold', !selected && 'text-faint')}>
                {remaining ? `${faNum(remaining)} مانده` : '—'}
              </span>
            </button>
          )
        })}
      </div>

      {/* ── untimed band ──
          Tasks with no start time used to be invisible in this view. They now sit
          in their own row above the grid, the way an all-day band works. */}
      {anyUntimed && (
        <div className="grid border-b-2 border-line-strong bg-card-2" style={headTemplate}>
          <div className="flex items-center justify-center border-l-2 border-line-strong px-1 py-1 text-center text-[10px] font-black leading-tight text-faint">
            بی‌ساعت
          </div>
          {days.map(({ key, untimed }) => (
            <div key={key} className="min-w-0 space-y-1 border-l-2 border-line-strong p-1 last:border-l-0">
              {untimed.slice(0, 2).map((t) => (
                <button
                  key={t.id}
                  onClick={() => editTask(t.id)}
                  title={t.title}
                  className={cn(
                    'flex w-full items-center gap-1 border-2 border-black bg-card px-1 py-0.5 text-start text-[10px] font-bold',
                    'hover:bg-accent hover:text-accent-ink',
                    isTaskDone(t, key, doneOcc) && 'opacity-55 line-through',
                  )}
                >
                  <span aria-hidden className={cn('h-2 w-2 shrink-0 border border-black', PRIORITY_EDGE[t.priority])} />
                  <span className="truncate">{t.title}</span>
                </button>
              ))}
              {untimed.length > 2 && (
                <button
                  onClick={() => onSelectDate(key)}
                  className="w-full px-1 text-start text-[10px] font-black text-accent-strong hover:underline"
                >
                  + {faNum(untimed.length - 2)} مورد دیگر
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ── the ruled grid ── */}
      <div ref={scrollRef} className="thin-scroll max-h-[min(56dvh,460px)] overflow-y-auto">
        <div className="relative grid" style={{ ...gridTemplate, height: gridHeight }}>
          {/* hour rail */}
          <div className="relative border-l-2 border-line-strong">
            {hours.map((h, i) => (
              <div
                key={h}
                className="absolute inset-x-0 flex justify-center border-t border-line pt-0.5 text-[10px] font-bold tabular-nums text-faint"
                style={{ top: i * ROW_HEIGHT, height: ROW_HEIGHT }}
              >
                {faNum(String(h).padStart(2, '0'))}
              </div>
            ))}
          </div>

          {days.map(({ key, timed }) => {
            const blocks = layout(timed)
            const today = isTodayDate(key)
            return (
              <div
                key={key}
                onDragOver={(e) => {
                  if (!e.dataTransfer.types.includes('text/plain')) return
                  e.preventDefault()
                  setDragOver(key)
                }}
                onDragLeave={() => setDragOver((v) => (v === key ? null : v))}
                onDrop={(e) => onDrop(key, e)}
                onClick={(e) => {
                  if (e.target === e.currentTarget) createAt(key, e)
                }}
                className={cn(
                  'relative cursor-copy border-l-2 border-line-strong last:border-l-0',
                  dragOver === key && 'bg-accent-soft',
                  key === selectedDateKey && dragOver !== key && 'bg-[rgb(232_220_66/0.05)]',
                )}
              >
                {hours.map((h, i) => (
                  <div
                    key={h}
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 border-t border-line"
                    style={{ top: i * ROW_HEIGHT }}
                  />
                ))}

                {today && nowMinutes() >= startHour * 60 && nowMinutes() <= endHour * 60 && (
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 z-20 h-0.5 bg-danger"
                    style={{ top: topOf(nowMinutes()) }}
                  >
                    <span className="absolute -top-1 end-0 h-2.5 w-2.5 bg-danger" />
                  </div>
                )}

                {blocks.map(({ task, startMin, durationMin, lane, laneCount }) => {
                  const done = isTaskDone(task, key, doneOcc)
                  const width = 100 / laneCount
                  const height = Math.max(20, (durationMin / spanMin) * gridHeight - 2)
                  return (
                    <button
                      key={task.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', task.id)
                        e.dataTransfer.effectAllowed = 'move'
                      }}
                      onClick={(e) => {
                        e.stopPropagation()
                        editTask(task.id)
                      }}
                      title={`${task.startTime} · ${task.title}`}
                      className={cn(
                        'absolute z-10 flex cursor-grab flex-col overflow-hidden border-2 border-black bg-card ps-1.5 pe-1 py-0.5 text-start',
                        'shadow-[2px_2px_0_#000] transition-transform active:translate-x-px active:translate-y-px active:shadow-none',
                        done && 'opacity-55',
                      )}
                      style={{
                        top: topOf(startMin),
                        height,
                        insetInlineStart: `calc(${lane * width}% + 2px)`,
                        width: `calc(${width}% - 4px)`,
                      }}
                    >
                      <span
                        aria-hidden
                        className={cn('absolute inset-y-0 end-0 w-1', PRIORITY_EDGE[task.priority])}
                      />
                      {/* a half-hour block is too short for two lines, and showing
                          the clock alone told you nothing about what it was */}
                      {height >= 34 ? (
                        <>
                          <span className="truncate text-[10px] font-black tabular-nums text-faint">
                            {faNum(task.startTime ?? '')}
                          </span>
                          <span className={cn('truncate text-[10px] font-black leading-tight', done && 'line-through')}>
                            {task.title}
                          </span>
                        </>
                      ) : (
                        <span className={cn('flex items-baseline gap-1 truncate text-[10px] font-black', done && 'line-through')}>
                          <span className="shrink-0 tabular-nums text-faint">{faNum(task.startTime ?? '')}</span>
                          <span className="truncate">{task.title}</span>
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>

      {/* ── span control ── */}
      <div className="flex items-center justify-between border-t-2 border-line-strong px-3 py-1.5 text-[10px] font-bold text-faint">
        <span>برای ساختن کار، روی خانهٔ خالی بزنید · بکشید تا روز عوض شود</span>
        <button
          onClick={() => setFullDay((v) => !v)}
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

export type { Task }
