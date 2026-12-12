import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { TaskItem, LEDGER_GRID } from '@/features/tasks/TaskItem'
import { OverdueBand } from '@/features/tasks/OverdueBand'
import { faNum, faOutOf } from '@/lib/fa'
import {
  formatDayOfMonth,
  formatWeekday,
  fromKey,
  getJalaliParts,
  JALALI_MONTHS,
  JALALI_WEEKDAYS_SHORT,
  toKey,
  weekDays,
} from '@/lib/date/service'
import { occasionsForDate, useCalendarStore } from '@/stores/calendar'
import { useCalendarOverridesStore } from '@/stores/calendarOverrides'
import { occurrencesForDate, overdueTasks, tagCounts } from '@/lib/selectors'
import { isTaskDone } from '@/lib/stats'
import { useTasksStore } from '@/stores/tasks'
import { useSessionsStore } from '@/stores/sessions'
import { useSettingsStore } from '@/stores/settings'
import { habitOccursOn, useHabitsStore } from '@/stores/habits'
import { useUiStore } from '@/stores/ui'
import { usePomodoroStore } from '@/stores/pomodoro'
import { computeStats } from '@/lib/stats'
import { cn } from '@/lib/cn'
import { dayCharacter } from '@/lib/dayCharacter'
import { Stamp } from '@/components/Stamp'
import { IconCalendar, IconCheck, IconPlus, IconTarget } from '@/components/icons'

export function Dashboard() {
  const tasksMap = useTasksStore((s) => s.tasks)
  const doneOcc = useTasksStore((s) => s.doneOccurrences)
  const sessions = useSessionsStore((s) => s.sessions)
  const userName = useSettingsStore((s) => s.userName)
  const focusMin = useSettingsStore((s) => s.pomodoro.focusMin)
  const openQuickAdd = useUiStore((s) => s.openQuickAdd)
  const setFocusModeOpen = useUiStore((s) => s.setFocusModeOpen)
  const calendarYears = useCalendarStore((s) => s.years)
  const customOccasions = useCalendarOverridesStore((s) => s.occasions)
  const allHabits = useHabitsStore((s) => s.habits)
  const toggleHabit = useHabitsStore((s) => s.toggleCompletion)
  const navigate = useNavigate()

  const [sort, setSort] = useState<'time' | 'priority'>('time')
  const [tagFilter, setTagFilter] = useState<string | null>(null)
  const [hideDone, setHideDone] = useState(false)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  const today = toKey(now)
  const date = fromKey(today)
  const parts = getJalaliParts(date)
  // A habit set to weekdays was still listed on a Friday, so the card offered
  // things that were not due and its count never matched the habits page.
  const habits = useMemo(() => allHabits.filter((h) => habitOccursOn(h, today)), [allHabits, today])
  const tasks = useMemo(() => Object.values(tasksMap), [tasksMap])
  const occ = useMemo(() => occurrencesForDate(tasks, today), [tasks, today])
  const doneCount = occ.filter((task) => isTaskDone(task, today, doneOcc)).length

  const overdue = useMemo(() => overdueTasks(tasks, today, doneOcc), [tasks, today, doneOcc])
  const tags = useMemo(() => tagCounts(occ, doneOcc), [occ, doneOcc])

  const PRIORITY_RANK: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 }
  const visible = useMemo(() => {
    let list = hideDone ? occ.filter((task) => !isTaskDone(task, today, doneOcc)) : [...occ]
    if (tagFilter) list = list.filter((task) => (task.tags ?? []).includes(tagFilter))
    return list.sort((a, b) =>
      sort === 'priority'
        ? PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
        : (a.startTime ?? '99:99').localeCompare(b.startTime ?? '99:99'),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [occ, sort, hideDone, tagFilter, today, doneOcc])
  const nextTask = occ.find((task) => task.startTime && !isTaskDone(task, today, doneOcc))
  const stats = computeStats(sessions, tasks, doneOcc)
  const occasions = occasionsForDate(calendarYears, today, customOccasions)
  const week = weekDays(date)

  const hour = now.getHours()
  const timeGreeting = hour < 5 ? 'شب بخیر' : hour < 12 ? 'صبح بخیر' : hour < 17 ? 'ظهر بخیر' : hour < 21 ? 'عصر بخیر' : 'شب بخیر'

  // the poster's composition and colour for this specific date
  const day = useMemo(() => dayCharacter(today, occasions), [today, occasions])
  const greeting = day.greetingOverride ?? timeGreeting

  function beginFocus() {
    if (nextTask) usePomodoroStore.getState().startFocus(nextTask.id)
    else usePomodoroStore.getState().startFocus()
    setFocusModeOpen(true)
  }

  return (
    <div className="dashboard-shell mx-auto w-full max-w-[1180px] p-4 md:p-6">
      <header className="dashboard-poster paper-panel print-surface relative min-h-[265px] overflow-hidden p-5 sm:p-7">
        <div className="absolute inset-x-0 top-0 h-4" style={{ background: day.band }} aria-hidden />
        <div className="dashboard-poster-grid grid min-h-[205px] items-center gap-5 pt-4 lg:grid-cols-[1fr_1.25fr_220px] lg:[direction:ltr]">
          <div className="relative hidden self-stretch lg:flex lg:items-center lg:justify-start" dir="rtl">
            <p
              className="font-display translate-y-1 text-[clamp(6rem,10vw,10rem)] leading-[0.72] tracking-[-0.08em]"
              style={{ rotate: `${day.yearTilt}deg` }}
            >
              {faNum(parts.jy)}
            </p>
            <span
              aria-hidden
              className="absolute bottom-6 h-3 w-2/3"
              style={{ right: `${day.slashOffset}%`, rotate: `${day.slashTilt}deg`, background: day.band }}
            />
          </div>
          <div className="relative text-center lg:text-start" dir="rtl">
            <h1 className="font-display text-[clamp(3.5rem,6vw,6rem)] leading-[0.82] tracking-[-0.04em]">
              {formatWeekday(date)}
              <span
                className="mx-3 inline-block border-3 border-black bg-accent px-4 py-2 text-[1.2em] tabular-nums"
                style={{ rotate: `${day.chipTilt}deg`, boxShadow: `6px 6px 0 ${day.chipShadow}` }}
              >
                {formatDayOfMonth(date)}
              </span>
            </h1>
            <p className="font-display mt-4 flex items-center justify-center gap-4 text-[clamp(2.3rem,4vw,4.2rem)] leading-none tracking-[-0.035em] lg:justify-start">
              {JALALI_MONTHS[parts.jm - 1]}
              {day.occasionLabel && (
                <Stamp tone="focus" size="lg" animate={false} className="translate-y-1">
                  {day.occasionLabel}
                </Stamp>
              )}
            </p>
            {occasions.length > 0 && (
              <p className={cn('mx-auto mt-4 max-w-xl border-t-2 border-black pt-2 text-xs font-black lg:mx-0', occasions.some((item) => item.isHoliday) && 'text-[var(--c-pink)]')}>
                {occasions.map((item) => item.title).join(' · ')}
              </p>
            )}
            <div className="mx-auto mt-4 w-fit -rotate-1 border-2 border-black bg-black px-4 py-3 text-[#f4f0e6] shadow-[5px_5px_0_var(--c-accent)] lg:absolute lg:-bottom-1 lg:left-0 lg:mx-0">
              <p className="text-sm font-black">
                {greeting}
                {!day.greetingOverride && userName ? ` ${userName}` : ''}
              </p>
              <p className="mt-1 text-[10px] font-bold text-[var(--c-faint-on-dark)]">
                {occ.length ? `${faNum(occ.length - doneCount)} کار پیش رو` : 'روزی خالی پیش رو'}
              </p>
            </div>
          </div>
          <button
            onClick={() => openQuickAdd(today)}
            dir="rtl"
            className="acid-panel flex min-h-[112px] w-full -rotate-1 items-center justify-between px-5 text-lg font-black transition-transform hover:-translate-y-1 active:translate-x-1 active:translate-y-1 active:shadow-none lg:rotate-0"
          >
            <span>افزودن کار</span>
            <IconPlus width={30} height={30} strokeWidth={3} />
          </button>
        </div>
      </header>

      <OverdueBand tasks={overdue} today={today} />

      <section aria-label="کارهای امروز" className="dashboard-ledger @container mt-5 border-2 border-line-strong bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-line-strong px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-black tracking-[-0.035em] sm:text-3xl">کارهای امروز</h2>
            <span className="border border-line-strong px-2 py-1 text-[11px] font-black tabular-nums">{faOutOf(doneCount, occ.length)}</span>
          </div>
          <div className="flex items-center gap-2 text-[10px] font-bold">
            <button
              onClick={() => setSort((v) => (v === 'time' ? 'priority' : 'time'))}
              title="برای تغییر ترتیب بزنید"
              className="min-h-6 border border-line-strong px-3 py-1.5 hover:bg-accent hover:text-accent-ink"
            >
              مرتب‌سازی: {sort === 'time' ? 'زمان' : 'اولویت'}
            </button>
            <button
              onClick={() => setHideDone((v) => !v)}
              aria-pressed={hideDone}
              className={cn('min-h-6 border px-3 py-1.5', hideDone ? 'border-accent bg-accent text-accent-ink' : 'border-line-strong hover:bg-accent hover:text-accent-ink')}
            >
              {hideDone ? 'نمایش انجام‌شده‌ها' : 'پنهان‌کردن انجام‌شده‌ها'}
            </button>
            <button onClick={() => navigate('/planner')} className="min-h-6 border border-line-strong px-3 py-1.5 hover:bg-accent hover:text-accent-ink">
              برنامهٔ کامل
            </button>
          </div>
        </div>

        {tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-b border-line px-4 py-2 sm:px-5">
            <span className="text-[10px] font-black text-faint">برچسب‌ها</span>
            {tags.map(({ tag, count }) => (
              <button
                key={tag}
                onClick={() => setTagFilter((v) => (v === tag ? null : tag))}
                aria-pressed={tagFilter === tag}
                className={cn(
                  'flex min-h-6 items-center border px-2 py-0.5 text-[10px] font-black transition-colors',
                  tagFilter === tag
                    ? 'border-accent bg-accent text-accent-ink'
                    : 'border-line-strong hover:bg-card-2',
                )}
              >
                #{tag} <span className="ms-1.5 tabular-nums opacity-70">{faNum(count)}</span>
              </button>
            ))}
            {tagFilter && (
              <button
                onClick={() => setTagFilter(null)}
                className="min-h-6 px-2 py-0.5 text-[10px] font-black text-accent-strong hover:underline"
              >
                پاک‌کردن فیلتر
              </button>
            )}
          </div>
        )}

        <div className={cn('thin-scroll-header hidden gap-3 border-b border-line ps-5 py-2 text-[10px] font-black text-faint @md:grid', LEDGER_GRID)}>
          <span aria-hidden />
          <span>کار</span>
          <span>اولویت</span>
          <span>زمان</span>
        </div>

        {visible.length === 0 ? (
          tagFilter ? (
            <button onClick={() => setTagFilter(null)} className="dashboard-ledger-empty flex min-h-36 w-full flex-col items-center justify-center border-0 p-6 text-center hover:bg-card-2">
              <IconPlus width={28} height={28} />
              <strong className="mt-3 text-base">کاری با برچسب «{tagFilter}» نیست</strong>
              <span className="mt-1 text-xs text-faint">برای دیدن همهٔ کارها بزنید.</span>
            </button>
          ) : occ.length > 0 ? (
            <button onClick={() => setHideDone(false)} className="dashboard-ledger-empty flex min-h-36 w-full flex-col items-center justify-center border-0 p-6 text-center hover:bg-card-2">
              <IconCheck width={28} height={28} />
              <strong className="mt-3 text-base">همهٔ کارهای امروز انجام شده</strong>
              <span className="mt-1 text-xs text-faint">برای دیدن دوبارهٔ آن‌ها بزنید.</span>
            </button>
          ) : (
            <button onClick={() => openQuickAdd(today)} className="dashboard-ledger-empty flex min-h-36 w-full flex-col items-center justify-center border-0 p-6 text-center hover:bg-card-2">
              <IconPlus width={28} height={28} />
              <strong className="mt-3 text-base">صفحهٔ امروز خالی است</strong>
              <span className="mt-1 text-xs text-faint">اولین کار را اضافه کنید.</span>
            </button>
          )
        ) : (
          // the board should fit the window: a long day scrolls inside the ledger
          // rather than pushing the colour blocks off the bottom of the screen
          <div className="thin-scroll max-h-[min(34vh,300px)] overflow-y-auto">
            {visible.map((task) => <TaskItem key={task.id} task={task} dateKey={today} />)}
          </div>
        )}

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2 text-[10px] font-bold text-faint sm:px-5">
          <span>{faNum(occ.length - doneCount)} کار باقی مانده{hideDone && occ.length !== visible.length ? ` · ${faNum(doneCount)} پنهان` : ''}</span>
          <span>میان‌برهای صفحه‌کلید در تنظیمات فهرست شده‌اند</span>
        </footer>
      </section>

      {/* The row was forced to `direction: ltr`, which put the first block on the
          left of an interface everybody reads from the right: Tab visited «این
          هفته» first while the eye landed on «عادت‌های امروز» first. Dropping the
          flip mirrors the row so reading order, DOM order and focus order agree.
          The widths are unchanged, so «این هفته» is still the widest block — it
          now sits where a Persian reader starts rather than where they finish. */}
      {/* A grid row is as tall as its tallest item, so the habits card - which
          grows with every habit - was stretching the week and focus cards with
          it, leaving them full of dead space. The row is pinned to one height
          and each card scrolls its own list instead. */}
      <div className="dashboard-blocks mt-5 grid gap-5 xl:h-[300px] xl:grid-cols-[1.18fr_.82fr_1fr]">
        <section dir="rtl" aria-label="این هفته" className="cobalt-panel print-surface flex min-h-0 flex-col p-3">
          <div className="mb-3 flex items-center justify-between border-b-2 border-current pb-2">
            <h2 className="text-xl font-black">این هفته</h2>
            <IconCalendar width={25} height={25} />
          </div>
          <div className="grid min-h-0 flex-1 grid-cols-7 border-2 border-current">
            {week.map((day, index) => {
              const key = toKey(day)
              const count = occurrencesForDate(tasks, key).length
              const active = key === today
              return (
                <button key={key} onClick={() => { useUiStore.getState().selectDate(key); navigate('/calendar') }} className={cn('flex min-w-0 flex-col items-center justify-center border-l border-current px-1 py-2 text-center last:border-l-0 hover:bg-black/20', active && 'bg-accent text-accent-ink')}>
                  <span className="block text-[10px] font-black">{JALALI_WEEKDAYS_SHORT[index]}</span>
                  <span className="mt-1 block text-lg font-black tabular-nums">{formatDayOfMonth(day)}</span>
                  <span className="mt-1 block text-[10px] font-bold">{count ? `${faNum(count)} کار` : '—'}</span>
                </button>
              )
            })}
          </div>
          <button onClick={() => navigate('/calendar')} className="mt-3 flex w-full shrink-0 items-center justify-between border-2 border-current bg-[var(--c-cobalt-deep)] px-3 py-2 text-xs font-black hover:bg-black/25">
            <span>مشاهدهٔ تقویم کامل</span>
          </button>
        </section>

        <section dir="rtl" aria-label="تمرکز بعدی" className="pink-panel print-surface flex min-h-0 flex-col p-3">
          <div className="flex items-center justify-between border-b-2 border-current pb-2">
            <h2 className="text-xl font-black">تمرکز بعدی</h2>
            <IconTarget width={25} height={25} />
          </div>
          <div className="flex flex-1 items-center justify-center gap-3 py-4">
            <strong className="text-[clamp(3.5rem,6vw,5.5rem)] font-black leading-none tracking-[-0.07em] tabular-nums">{faNum(focusMin)}</strong>
            <span className="self-end pb-2 text-lg font-black">دقیقه</span>
          </div>
          <p className="mb-3 truncate border-t border-current pt-2 text-xs font-bold">{nextTask?.title ?? `${faNum(stats.todayFocusMin)} دقیقه تمرکز ثبت‌شده امروز`}</p>
          <button onClick={beginFocus} className="flex w-full shrink-0 items-center justify-between border-2 border-current bg-black px-4 py-3 text-sm font-black text-[#f4f0e6] hover:bg-[var(--c-pink-deep)]">
            <span>شروع تمرکز</span>
          </button>
        </section>

        <section dir="rtl" aria-label="عادت‌های امروز" className="mint-panel print-surface flex min-h-0 flex-col p-3">
          <div className="flex items-center justify-between border-b-2 border-current pb-2">
            <h2 className="text-xl font-black">عادت‌های امروز</h2>
            <IconCheck width={25} height={25} />
          </div>
          {/* `slice(0, 4)` hid every habit past the fourth with nothing to say so
              and no way to reach them from here. The list scrolls instead. */}
          <div className="panel-scroll max-h-[260px] min-h-0 flex-1 overflow-y-auto py-2">
            {habits.length === 0 ? (
              <p className="py-6 text-center text-xs font-bold">
                {allHabits.length === 0 ? 'هنوز عادتی ثبت نشده است.' : 'امروز عادتی برنامه‌ریزی نشده است.'}
              </p>
            ) : habits.map((habit) => {
              const done = habit.completions.includes(today)
              return (
                <button key={habit.id} onClick={() => toggleHabit(habit.id, today)} aria-pressed={done} className="flex w-full items-center gap-3 border-b border-black/60 px-1 py-2 text-start text-xs font-black hover:bg-black/10">
                  <span
                    className={cn(
                      'flex h-6 w-6 items-center justify-center border-2 border-black transition-transform duration-100',
                      done && 'bg-black text-[var(--c-mint)]',
                    )}
                  >
                    {done && (
                      <span className="motion-safe:[animation:stamp-hit_0.3s_var(--ease-snap)_both]">
                        <IconCheck width={15} height={15} />
                      </span>
                    )}
                  </span>
                  <span className={cn('flex-1', done && 'line-through opacity-65')}>{habit.title}</span>
                  <span aria-hidden className="flex h-7 w-7 items-center justify-center border-2 border-black font-display text-lg">{habit.title.trim().charAt(0)}</span>
                </button>
              )
            })}
          </div>
          <button onClick={() => navigate('/habits')} className="flex w-full shrink-0 items-center justify-between border-2 border-black bg-black px-4 py-3 text-sm font-black text-[#f4f0e6] hover:bg-[var(--c-mint-deep)]">
            <span>مدیریت عادت‌ها</span>
          </button>
        </section>
      </div>

    </div>
  )
}
