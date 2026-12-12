import { useMemo } from 'react'
import { Button } from '@/components/ui/primitives'
import { TaskItem } from '@/features/tasks/TaskItem'
import { EmptyState } from '@/components/EmptyState'
import { durationLabel, faNum } from '@/lib/fa'
import { formatFull, fromKey, relativeDayLabel } from '@/lib/date/service'
import { isWeeklyHoliday } from '@/lib/holidays/provider'
import { OCCASION_KIND_LABELS } from '@/types'
import { occurrencesForDate } from '@/lib/selectors'
import { isTaskDone, focusSecondsInRange } from '@/lib/stats'
import { useSessionsStore } from '@/stores/sessions'
import { useTasksStore } from '@/stores/tasks'
import { useUiStore } from '@/stores/ui'
import { cn } from '@/lib/cn'
import { IconCalendar, IconPlus } from '@/components/icons'
import { occasionsForDate, useCalendarStore } from '@/stores/calendar'
import { useCalendarOverridesStore } from '@/stores/calendarOverrides'

export function DayDetailsPanel({ dateKey }: { dateKey: string }) {
  const tasksMap = useTasksStore((s) => s.tasks)
  const doneOcc = useTasksStore((s) => s.doneOccurrences)
  const openQuickAdd = useUiStore((s) => s.openQuickAdd)
  const sessions = useSessionsStore((s) => s.sessions)
  const calendarYears = useCalendarStore((s) => s.years)
  const customOccasions = useCalendarOverridesStore((s) => s.occasions)

  const tasks = useMemo(() => Object.values(tasksMap), [tasksMap])
  const occ = useMemo(() => occurrencesForDate(tasks, dateKey), [tasks, dateKey])
  const doneCount = occ.filter((t) => isTaskDone(t, dateKey, doneOcc)).length

  const dayStart = fromKey(dateKey).getTime()
  const dayEnd = dayStart + 24 * 60 * 60 * 1000
  const focusSec = focusSecondsInRange(sessions, dayStart, dayEnd)
  const dayPomodoros = sessions.filter(
    (s) => s.mode === 'focus' && s.completed && s.startedAt >= dayStart && s.startedAt < dayEnd,
  ).length

  const occasions = occasionsForDate(calendarYears, dateKey, customOccasions)
  const weeklyHoliday = isWeeklyHoliday(dateKey)
  const rel = relativeDayLabel(dateKey)

  return (
    <div className="space-y-5">
      <header>
        <div className="flex flex-wrap items-baseline gap-2">
          <h2 className="text-lg font-extrabold">{formatFull(fromKey(dateKey))}</h2>
          {rel && (
            <span className="bg-accent-soft px-2 py-0.5 text-[10px] font-bold text-accent-strong">{rel}</span>
          )}
        </div>
        <p className="mt-1 text-xs text-faint">
          {faNum(doneCount)} از {faNum(occ.length)} کار انجام شده
        </p>
      </header>

      {(occasions.length > 0 || weeklyHoliday) && (
        <section aria-label="مناسبت‌ها" className="bg-card p-4 shadow-card">
          <h3 className="mb-2 text-xs font-bold text-faint">مناسبت‌ها</h3>
          <ul className="space-y-1.5">
            {weeklyHoliday && (
              <li className="flex items-center gap-2 text-sm font-semibold text-holiday-ink">
                <span aria-hidden>•</span>
                <span>تعطیل هفتگی</span>
                <span className="ms-auto shrink-0 text-[10px] text-faint">جمعه</span>
              </li>
            )}
            {occasions.map((o, i) => (
              <li key={i} className="flex items-center gap-2 text-sm">
                <span aria-hidden>•</span>
                <span className={cn(o.isHoliday && 'font-semibold text-holiday-ink')}><bdi>{o.title}</bdi></span>
                <span className="ms-auto shrink-0 text-[10px] text-faint">{OCCASION_KIND_LABELS[o.kind]}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="برنامه امروز">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-xs font-bold text-faint">برنامه روز</h3>
          <Button variant="ghost" size="sm" onClick={() => openQuickAdd(dateKey)}>
            <IconPlus width={13} height={13} />
            افزودن
          </Button>
        </div>
        {occ.length === 0 ? (
          <EmptyState
            icon={<IconCalendar width={25} height={25} />}
            title="امروز برنامه‌ای نداری"
            description="با دکمهٔ «افزودن» بالای همین ستون، اولین کار روز را بساز."
          />
        ) : (
          <div className="@container bg-card p-1 shadow-card">
            {occ.map((t) => (
              <TaskItem key={t.id} task={t} dateKey={dateKey} />
            ))}
          </div>
        )}
      </section>

      <section aria-label="جلسات تمرکز" className="bg-card p-4 shadow-card">
        <h3 className="mb-2 text-xs font-bold text-faint">جلسات تمرکز</h3>
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold">{faNum(dayPomodoros)} جلسه</p>
          <p className="text-sm text-ink-2">زمان: {durationLabel(Math.round(focusSec / 60))}</p>
        </div>
      </section>
    </div>
  )
}
