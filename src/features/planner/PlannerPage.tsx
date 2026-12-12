import { useMemo, useState } from 'react'
import { Button, IconButton, Segmented } from '@/components/ui/primitives'
import { WeekGrid } from './WeekGrid'
import { DayGrid } from './DayGrid'
import { TaskItem } from '@/features/tasks/TaskItem'
import { EmptyState } from '@/components/EmptyState'
import {
  addDaysToKey,
  formatFull,
  formatShort,
  fromKey,
  isTodayDate,
  todayKey,
  toKey,
  weekDays,
} from '@/lib/date/service'
import { useTasksStore } from '@/stores/tasks'
import { useUiStore } from '@/stores/ui'
import { occurrencesForDate } from '@/lib/selectors'
import { IconChevronLeft, IconChevronRight, IconList, IconPlus } from '@/components/icons'
import { faNum } from '@/lib/fa'

type Mode = 'day' | 'week'

export function PlannerPage() {
  const [mode, setMode] = useState<Mode>('day')
  const [dayFullSpan, setDayFullSpan] = useState(false)
  const tasksMap = useTasksStore((s) => s.tasks)
  const selectedDateKey = useUiStore((s) => s.selectedDateKey)
  const selectDate = useUiStore((s) => s.selectDate)
  const openQuickAdd = useUiStore((s) => s.openQuickAdd)

  const tasks = useMemo(() => Object.values(tasksMap), [tasksMap])
  const dayOccurrences = useMemo(() => occurrencesForDate(tasks, selectedDateKey), [tasks, selectedDateKey])
  const scheduled = useMemo(() => dayOccurrences.filter((t) => t.startTime), [dayOccurrences])
  const unscheduled = useMemo(() => dayOccurrences.filter((t) => !t.startTime), [dayOccurrences])

  const week = useMemo(() => weekDays(fromKey(selectedDateKey)), [selectedDateKey])

  // scroll positioning now belongs to each grid, which knows its own span

  return (
    <div className="neo-page max-w-6xl">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold md:text-2xl">برنامه‌ها</h1>
          <p className="mt-1 text-sm text-faint">روز را انتخاب کنید و کارهای زمان‌دار را روی خط زمانی بچینید</p>
        </div>
        <div className="flex items-center gap-2">
          <Segmented
            ariaLabel="حالت نمایش"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'day', label: 'روزانه' },
              { value: 'week', label: 'هفتگی' },
            ]}
          />
          <Button size="sm" onClick={() => openQuickAdd(selectedDateKey)}>
            <IconPlus width={15} height={15} />
            افزودن کار
          </Button>
        </div>
      </header>

      {mode === 'week' ? (
        <>
          <div className="mb-3 flex items-center justify-between bg-card px-3 py-2 shadow-card">
            <IconButton label="هفتهٔ قبل" onClick={() => selectDate(addDaysToKey(selectedDateKey, -7))}>
              <IconChevronRight width={17} height={17} />
            </IconButton>
            <div className="flex items-center gap-2">
              <p className="text-sm font-bold">
                {formatShort(week[0])} – {formatShort(week[6])}
              </p>
              {week.some((d) => isTodayDate(toKey(d))) ? (
                <span className="bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent-strong">این هفته</span>
              ) : (
                <button
                  onClick={() => selectDate(todayKey())}
                  className="cursor-pointer bg-card-2 px-2 py-0.5 text-[10px] font-medium text-ink-2 transition-colors hover:text-accent-strong"
                >
                  برو به این هفته
                </button>
              )}
            </div>
            <IconButton label="هفتهٔ بعد" onClick={() => selectDate(addDaysToKey(selectedDateKey, 7))}>
              <IconChevronLeft width={17} height={17} />
            </IconButton>
          </div>
          <WeekGrid week={week} selectedDateKey={selectedDateKey} onSelectDate={selectDate} />
        </>
      ) : (
        <>
          <div className="flex items-center justify-between bg-card px-3 py-2 shadow-card">
            <IconButton label="روز قبل" onClick={() => selectDate(addDaysToKey(selectedDateKey, -1))}>
              <IconChevronRight width={17} height={17} />
            </IconButton>
            <div className="flex items-center gap-2">
              <p className="text-sm font-bold">{formatFull(fromKey(selectedDateKey))}</p>
              {isTodayDate(selectedDateKey) ? (
                <span className="bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent-strong">امروز</span>
              ) : (
                <button
                  onClick={() => selectDate(todayKey())}
                  className="cursor-pointer bg-card-2 px-2 py-0.5 text-[10px] font-medium text-ink-2 transition-colors hover:text-accent-strong"
                >
                  برو به امروز
                </button>
              )}
            </div>
            <IconButton label="روز بعد" onClick={() => selectDate(addDaysToKey(selectedDateKey, 1))}>
              <IconChevronLeft width={17} height={17} />
            </IconButton>
          </div>

          {/* Unscheduled work sat 600px below the timeline, out of sight while
              you were planning the very day it belonged to. It now sits directly
              under the day header, where the week grid puts its untimed band. */}
          {unscheduled.length > 0 && (
            <section aria-label="کارهای بدون ساعت" className="mt-3 border-2 border-line-strong bg-card">
              <div className="flex items-center justify-between border-b-2 border-line-strong px-4 py-2">
                <h2 className="text-xs font-black text-faint">
                  بدون ساعت مشخص · {faNum(unscheduled.length)}
                </h2>
                <span className="text-[10px] font-bold text-faint">برای زمان‌دادن، روی خط زمانی بکشید یا ویرایش کنید</span>
              </div>
              <div className="@container thin-scroll max-h-[160px] overflow-y-auto">
                {unscheduled.map((t) => (
                  <TaskItem key={t.id} task={t} dateKey={selectedDateKey} />
                ))}
              </div>
            </section>
          )}

          <section aria-label="خط زمانی روز" className="mt-3">
            {scheduled.length === 0 ? (
              <div className="border-2 border-line-strong bg-card">
                <EmptyState
                  icon={<IconList width={25} height={25} />}
                  title="زمان‌بندی‌ای برای این روز نداری"
                  description="کاری با ساعت مشخص بساز، یا روی خط زمانی یک ساعت را انتخاب کن."
                  actionLabel="افزودن کار"
                  onAction={() => openQuickAdd(selectedDateKey)}
                />
              </div>
            ) : (
              <DayGrid
                dateKey={selectedDateKey}
                timed={scheduled}
                fullDay={dayFullSpan}
                onToggleFullDay={() => setDayFullSpan((v) => !v)}
              />
            )}
          </section>
        </>
      )}
    </div>
  )
}
