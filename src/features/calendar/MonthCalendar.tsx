import { useEffect, useMemo, useRef } from 'react'
import {
  JALALI_WEEKDAYS,
  formatShort,
  isTodayDate,
  jalaliWeekdayIndex,
  monthGrid,
  getJalaliParts,
  toKey,
} from '@/lib/date/service'
import { occasionsForDate, useCalendarStore } from '@/stores/calendar'
import { useCalendarOverridesStore } from '@/stores/calendarOverrides'
import { occurrencesForDate } from '@/lib/selectors'
import { isTaskDone } from '@/lib/stats'
import { useTasksStore } from '@/stores/tasks'
import { useUiStore } from '@/stores/ui'
import { cn } from '@/lib/cn'
import { faNum, faOutOf } from '@/lib/fa'

export function MonthCalendar({ anchor }: { anchor: Date }) {
  const grid = useMemo(() => monthGrid(anchor), [anchor])
  const tasksMap = useTasksStore((s) => s.tasks)
  const doneOcc = useTasksStore((s) => s.doneOccurrences)
  const selected = useUiStore((s) => s.selectedDateKey)
  const selectDate = useUiStore((s) => s.selectDate)
  const calendarYears = useCalendarStore((s) => s.years)
  const customOccasions = useCalendarOverridesStore((s) => s.occasions)
  const initializeYear = useCalendarStore((s) => s.initializeYear)
  const gridRef = useRef<HTMLDivElement>(null)
  /** the cell keyboard navigation asked for; moved after the next commit */
  const pendingFocus = useRef<string | null>(null)

  const tasks = useMemo(() => Object.values(tasksMap), [tasksMap])
  const gridYears = useMemo(() => [...new Set(grid.map((date) => getJalaliParts(date).jy))], [grid])

  useEffect(() => {
    for (const year of gridYears) void initializeYear(year)
  }, [gridYears, initializeYear])

  const keys = useMemo(() => grid.map(toKey), [grid])
  // the cell that carries the single tab stop: the selection when it is on screen,
  // otherwise today, otherwise the first of the month
  const focusKey = keys.includes(selected)
    ? selected
    : (keys.find(isTodayDate) ?? keys.find((k) => inAnchorMonth(k, anchor)) ?? keys[0])

  const weeks = useMemo(() => {
    const out: Date[][] = []
    for (let i = 0; i < grid.length; i += 7) out.push(grid.slice(i, i + 7))
    return out
  }, [grid])

  /**
   * Arrow keys walk the month the way a calendar is read. In RTL the row starts on
   * the right, so ArrowRight steps back a day and ArrowLeft steps forward.
   */
  function onKeyDown(e: React.KeyboardEvent, index: number) {
    const deltas: Record<string, number> = {
      ArrowRight: -1,
      ArrowLeft: 1,
      ArrowUp: -7,
      ArrowDown: 7,
    }
    let next: number | undefined
    if (e.key in deltas) next = index + deltas[e.key]
    else if (e.key === 'Home') next = index - (index % 7)
    else if (e.key === 'End') next = index - (index % 7) + 6
    else if (e.key === 'PageUp') next = index - 28
    else if (e.key === 'PageDown') next = index + 28
    if (next === undefined) return

    e.preventDefault()
    const clamped = Math.max(0, Math.min(keys.length - 1, next))
    // focus follows selection so the reading order and the visual state agree.
    // The move is queued rather than run in a rAF: the new cell does not exist
    // until React commits, and rAF does not fire at all while the window is hidden.
    pendingFocus.current = keys[clamped]
    selectDate(keys[clamped])
  }

  useEffect(() => {
    const key = pendingFocus.current
    if (!key) return
    pendingFocus.current = null
    gridRef.current?.querySelector<HTMLElement>(`[data-key="${key}"]`)?.focus()
  })

  return (
    <div ref={gridRef} role="grid" aria-label="تقویم ماهانه" className="flex h-full w-full flex-col">
      <div role="row" className="mb-2 grid shrink-0 grid-cols-7 gap-1">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} role="columnheader" className="py-1 text-center text-[11px] font-semibold text-faint">
            {JALALI_WEEKDAYS[i]}
          </div>
        ))}
      </div>

      {weeks.map((week, w) => (
        <div role="row" key={w} className="mb-1 grid min-h-0 flex-1 grid-cols-7 gap-1 last:mb-0">
          {week.map((d, i) => {
            const index = w * 7 + i
            const key = keys[index]
            const inMonth = inAnchorMonth(key, anchor)
            const occasions = occasionsForDate(calendarYears, key, customOccasions)
            const friday = jalaliWeekdayIndex(d) === 6
            const holiday = friday || occasions.some((o) => o.isHoliday || o.kind === 'official')
            const occ = occurrencesForDate(tasks, key)
            const doneCount = occ.filter((t) => isTaskDone(t, key, doneOcc)).length
            const isSelected = key === selected
            const isToday = isTodayDate(key)

            return (
              <button
                key={key}
                role="gridcell"
                data-key={key}
                tabIndex={key === focusKey ? 0 : -1}
                aria-selected={isSelected}
                aria-current={isToday ? 'date' : undefined}
                aria-label={[
                  formatShort(d),
                  holiday ? 'تعطیل' : null,
                  occ.length ? `${faNum(occ.length)} کار، ${faNum(doneCount)} انجام شده` : 'بدون کار',
                  occasions.length ? occasions.map((o) => o.title).join('، ') : null,
                ]
                  .filter(Boolean)
                  .join(' — ')}
                onClick={() => selectDate(key)}
                onKeyDown={(e) => onKeyDown(e, index)}
                className={cn(
                  'group relative flex h-full min-h-0 cursor-pointer flex-col items-center justify-start overflow-hidden p-1.5',
                  'border-2 transition-colors duration-100',
                  !inMonth && 'opacity-30',
                  // selection is a hard rule around the cell; today is the filled
                  // number chip below. Two different marks, so both can show at once.
                  isSelected ? 'border-accent bg-accent-soft' : 'border-transparent',
                  !isSelected && holiday && inMonth && 'bg-holiday',
                  !isSelected && 'hover:border-line-strong hover:bg-card',
                )}
              >
                <span
                  className={cn(
                    'flex h-6 min-w-6 items-center justify-center px-1 text-xs font-black tabular-nums',
                    isToday
                      ? 'border-2 border-black bg-accent text-accent-ink'
                      : holiday
                        ? 'text-holiday-ink'
                        : 'text-ink',
                  )}
                >
                  {faNum(Number(key.slice(8, 10)))}
                </span>

                {occasions.length > 0 && inMonth && (
                  <span
                    className={cn(
                      // truncate needs a width to work against: inside a centred
                      // flex column the span sizes to its content and long
                      // occasion names spill past the cell instead of clipping
                      'mt-0.5 hidden w-full px-0.5 text-center text-[10px] leading-[1.15] sm:line-clamp-2',
                      holiday ? 'font-bold text-holiday-ink' : 'text-faint',
                    )}
                  >
                    <bdi>{occasions[0].title.split('؛')[0]}</bdi>
                  </span>
                )}

                {occ.length > 0 && (
                  <span className="mt-auto flex items-center gap-0.5">
                    <span
                      className={cn(
                        'hidden h-1.5 w-1.5 sm:block',
                        doneCount === occ.length
                          ? 'bg-success shadow-[0_0_5px_-1px_var(--c-success)]'
                          : 'bg-turq shadow-[0_0_5px_-1px_var(--c-turq)]',
                      )}
                    />
                    <span className="whitespace-nowrap text-[10px] tabular-nums text-faint">
                      {faOutOf(doneCount, occ.length)}
                    </span>
                  </span>
                )}
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}

function inAnchorMonth(key: string, anchor: Date): boolean {
  const a = getJalaliParts(toKey(anchor))
  const p = getJalaliParts(key)
  return a.jy === p.jy && a.jm === p.jm
}
