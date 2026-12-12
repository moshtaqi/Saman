import { useMemo } from 'react'
import { durationLabel, faNum } from '@/lib/fa'
import { formatShort, todayKey, jalaliWeekdayIndex } from '@/lib/date/service'
import { JALALI_WEEKDAYS_SHORT } from '@/lib/date/service'
import { computeStats, dailyFocusMinutes, lastNDays } from '@/lib/stats'
import { useSessionsStore } from '@/stores/sessions'
import { useTasksStore } from '@/stores/tasks'
import { cn } from '@/lib/cn'

export function StatsPage() {
  const sessions = useSessionsStore((s) => s.sessions)
  const tasksMap = useTasksStore((s) => s.tasks)
  const doneOcc = useTasksStore((s) => s.doneOccurrences)

  const tasks = useMemo(() => Object.values(tasksMap), [tasksMap])
  const stats = useMemo(() => computeStats(sessions, tasks, doneOcc), [sessions, tasks, doneOcc])
  const weekBars = useMemo(() => dailyFocusMinutes(sessions, lastNDays(7)), [sessions])
  const monthBars = useMemo(() => dailyFocusMinutes(sessions, lastNDays(30)), [sessions])

  const maxWeek = Math.max(60, ...weekBars.map((d) => d.minutes))
  const maxMonth = Math.max(60, ...monthBars.map((d) => d.minutes))

  return (
    <div className="neo-page max-w-5xl">
      <header className="mb-6">
        <h1 className="text-xl font-extrabold md:text-2xl">آمار</h1>
        <p className="mt-1 text-sm text-faint">نمای کلی بهره‌وری تو</p>
      </header>

      <section aria-label="خلاصه" className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="تمرکز امروز" value={durationLabel(stats.todayFocusMin)} />
        <Stat label="تمرکز این هفته" value={durationLabel(stats.weekFocusMin)} />
        <Stat label="تمرکز این ماه" value={durationLabel(stats.monthFocusMin)} />
        <Stat label="نرخ تکمیل (۷ روز)" value={`${faNum(stats.completionRate)}٪`} />
      </section>

      <section aria-label="روند هفتگی" className="mt-5 bg-card p-5 shadow-card">
        <h2 className="mb-4 text-sm font-bold">تمرکز روزهای اخیر</h2>
        <BarChart
          data={weekBars.map((d) => ({
            key: d.key,
            value: d.minutes,
            label: JALALI_WEEKDAYS_SHORT[jalaliWeekdayIndex(d.key)],
          }))}
          max={maxWeek}
        />
      </section>

      <section aria-label="روند ماهانه" className="mt-5 bg-card p-5 shadow-card">
        <h2 className="mb-4 text-sm font-bold">۳۰ روز گذشته</h2>
        <BarChart data={monthBars.map((d) => ({ key: d.key, value: d.minutes }))} max={maxMonth} thin />
      </section>

      <section aria-label="کارها" className="mt-5 grid gap-3 md:grid-cols-3">
        <Stat label="انجام‌شده امروز" value={faNum(stats.todayDone)} sub={`از ${faNum(stats.todayTotal)} کار`} />
        <Stat label="روزهای فعال پیوسته" value={faNum(stats.streakDays)} sub="پیوستگی" />
        <Stat
          label="کل جلسات تمرکز"
          value={faNum(sessions.filter((s) => s.mode === 'focus' && s.completed).length)}
          sub="از ابتدا"
        />
      </section>
    </div>
  )
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-card p-4 shadow-card">
      <p className="mb-1 text-[11px] font-medium text-faint">{label}</p>
      <p className="text-lg font-extrabold tabular-nums">{value}</p>
      {sub && <p className="mt-0.5 text-[10px] text-faint">{sub}</p>}
    </div>
  )
}

function BarChart({
  data,
  max,
  thin = false,
}: {
  data: Array<{ key: string; value: number; label?: string }>
  max: number
  thin?: boolean
}) {
  const today = todayKey()
  const hasData = data.some((d) => d.value > 0)

  if (!hasData) {
    return (
      <div
        className={cn('flex flex-col items-center justify-center gap-2 border-2 border-dashed border-line text-center', thin ? 'h-28' : 'h-40')}
        role="img"
        aria-label="هنوز داده‌ای برای این بازه ثبت نشده است"
      >
        <p className="text-sm font-black text-ink-2">هنوز تمرکزی در این بازه ثبت نشده</p>
        <p className="text-[11px] font-bold text-faint">با پایان اولین جلسه، نمودار اینجا پر می‌شود.</p>
      </div>
    )
  }

  return (
    <div className={cn('flex items-end justify-between gap-1', thin ? 'h-28' : 'h-40')} role="img" aria-label="نمودار میله‌ای تمرکز روزانه">
      {data.map((d) => {
        const h = Math.max(2, (d.value / max) * 100)
        const isToday = d.key === today
        return (
          <div key={d.key} className="group relative flex h-full flex-1 flex-col items-center justify-end gap-1.5">
            <span className="pointer-events-none absolute -top-1 z-10 hidden border-2 border-black bg-ink px-2 py-0.5 text-[10px] font-black text-app group-hover:block">
              {durationLabel(Math.round(d.value))}
            </span>
            <div
              className={cn(
                'w-full origin-bottom border-2 border-black transition-colors duration-150',
                isToday ? 'bg-accent' : 'bg-accent/40 group-hover:bg-accent',
              )}
              style={{ height: `${h}%` }}
            />
            {!thin && (
              <span className={cn('text-[10px]', isToday ? 'font-bold text-accent-strong' : 'text-faint')}>
                {d.label ?? ''}
              </span>
            )}
            <span className="sr-only">{formatShort(d.key)}</span>
          </div>
        )
      })}
    </div>
  )
}
