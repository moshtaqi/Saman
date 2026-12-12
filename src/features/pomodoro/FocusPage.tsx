import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/primitives'
import { PomodoroBoard } from './PomodoroBoard'
import { EmptyState } from '@/components/EmptyState'
import { durationLabel, faNum } from '@/lib/fa'
import { formatFull, nowTime } from '@/lib/date/service'
import { useSessionsStore } from '@/stores/sessions'
import { usePomodoroStore, PHASE_LABELS } from '@/stores/pomodoro'
import { useTasksStore } from '@/stores/tasks'
import { useUiStore } from '@/stores/ui'
import { IconTarget } from '@/components/icons'

export function FocusPage() {
  const clock = useLiveClock()
  const sessions = useSessionsStore((s) => s.sessions)
  const setFocusModeOpen = useUiStore((s) => s.setFocusModeOpen)
  const phase = usePomodoroStore((s) => s.phase)
  const tasks = useTasksStore((s) => s.tasks)

  const todaySessions = useMemo(() => {
    const start = new Date()
    start.setHours(0, 0, 0, 0)
    return sessions.filter((s) => s.startedAt >= start.getTime()).sort((a, b) => b.startedAt - a.startedAt)
  }, [sessions])

  const totalMin = Math.round(
    todaySessions.filter((s) => s.mode === 'focus' && s.completed).reduce((a, s) => a + s.durationSec, 0) / 60,
  )
  const poms = todaySessions.filter((s) => s.mode === 'focus' && s.completed).length

  return (
    <div className="neo-page flex h-full flex-col">
      <header className="mb-6 flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold md:text-2xl">تمرکز</h1>
          <p className="mt-1 text-sm text-faint">{formatFull(new Date())}</p>
        </div>
        <Button variant="soft" size="sm" onClick={() => setFocusModeOpen(true)}>
          حالت تمرکز تمام‌صفحه
        </Button>
      </header>

      {/* `auto` sized the board to its content and squeezed the digits into
          265px. A floor keeps the timer legible without letting it sprawl. */}
      <div className="grid min-h-0 flex-1 gap-5 md:grid-cols-[minmax(330px,360px)_minmax(0,1fr)]">
        <PomodoroBoard />

        <section aria-label="وضعیت امروز" className="flex min-h-0 flex-col gap-4">
          <div className="grid grid-cols-2 border-2 border-line-strong md:grid-cols-4">
            <Stat label="تمرکز امروز" value={durationLabel(totalMin)} />
            <Stat label="جلسه‌ها" value={faNum(poms)} />
            <Stat label="ساعت" value={faNum(clock)} />
            <Stat label="فاز جاری" value={PHASE_LABELS[phase]} />
          </div>

          <div className="flex min-h-0 flex-1 flex-col bg-card p-4 shadow-card">
            <h2 className="mb-2 text-xs font-bold text-faint">تاریخچه جلسات امروز</h2>
            {todaySessions.length === 0 ? (
              <EmptyState
                icon={<IconTarget width={25} height={25} />}
                title="امروز هنوز جلسه‌ای ثبت نشده"
                description="اولین پومودوروی روز را شروع کن."
              />
            ) : (
              <ul className="thin-scroll min-h-0 flex-1 space-y-1.5 overflow-y-auto">
                {todaySessions.map((s) => (
                  <li key={s.id} className="flex items-center gap-2.5 bg-app px-3 py-2 text-xs">
                    <span aria-hidden className="h-3 w-3 border border-line-strong bg-accent" />
                    <span className="font-medium">{PHASE_LABELS[s.mode === 'focus' ? 'focus' : s.mode === 'shortBreak' ? 'shortBreak' : 'longBreak']}</span>
                    {s.taskId && tasks[s.taskId] && <span className="min-w-0 truncate text-faint">{tasks[s.taskId].title}</span>}
                    {!s.completed && <span className="bg-turq-soft px-1.5 text-[10px] text-turq">نیمه‌کاره</span>}
                    <span className="ms-auto tabular-nums text-faint">
                      {faNum(new Date(s.startedAt).toTimeString().slice(0, 5))}
                    </span>
                    <span className="tabular-nums font-semibold">{durationLabel(s.durationSec / 60)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}

/** «Now» has to keep moving — read once at mount it froze at page-open time. */
function useLiveClock(): string {
  const [now, setNow] = useState(nowTime)
  useEffect(() => {
    const id = window.setInterval(() => setNow(nowTime()), 15_000)
    return () => window.clearInterval(id)
  }, [])
  return now
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-s border-line p-3 last:border-s-0 md:border-b-0">
      <p className="mb-1 text-[10px] font-black text-faint">{label}</p>
      <p className="text-base font-black tabular-nums">{value}</p>
    </div>
  )
}
