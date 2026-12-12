import { useState } from 'react'
import { cn } from '@/lib/cn'
import { faNum } from '@/lib/fa'
import { formatShort } from '@/lib/date/service'
import type { DateKey, Task } from '@/types'
import { useTasksStore } from '@/stores/tasks'
import { useUiStore } from '@/stores/ui'
import { IconCheck, IconEdit } from '@/components/icons'

/**
 * Work that was due and never finished.
 *
 * Nothing in the app surfaced this: a task scheduled for yesterday and left
 * undone stopped appearing anywhere at all, so the only way to find it was to
 * remember it and navigate back. Every planner this competes with puts overdue
 * work above today's list with a one-press way to pull it forward, which is what
 * this does — «انتقال همه به امروز» rewrites the dates, so nothing silently rots.
 */
export function OverdueBand({ tasks, today }: { tasks: Task[]; today: DateKey }) {
  const updateTask = useTasksStore((s) => s.updateTask)
  const toggleOccurrence = useTasksStore((s) => s.toggleOccurrence)
  const editTask = useUiStore((s) => s.editTask)
  const pushToast = useUiStore((s) => s.pushToast)
  const [expanded, setExpanded] = useState(false)

  if (tasks.length === 0) return null

  // Expanding used to render every overdue task at full height: nine of them
  // made this band 498px tall and pushed today's ledger and the three colour
  // blocks off the bottom of the screen. The full list now scrolls inside a
  // fixed frame, so the band costs the same whether you are two behind or fifty.
  const shown = expanded ? tasks : tasks.slice(0, 3)

  function moveAllToToday() {
    const moved = tasks.map((t) => ({ id: t.id, date: t.date }))
    for (const t of tasks) updateTask(t.id, { date: today })
    pushToast(`${faNum(moved.length)} کار به امروز منتقل شد`, undefined, 'success', {
      label: 'واگرد',
      run: () => moved.forEach(({ id, date }) => updateTask(id, { date })),
    })
  }

  return (
    <section
      aria-label="کارهای عقب‌افتاده"
      className="@container mt-5 border-2 border-danger bg-card shadow-[5px_5px_0_#000]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-danger px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span aria-hidden className="h-3 w-3 shrink-0 border border-black bg-danger" />
          <h2 className="text-sm font-black text-danger">عقب‌افتاده</h2>
          <span className="border border-line-strong px-2 py-0.5 text-[11px] font-black tabular-nums">
            {faNum(tasks.length)}
          </span>
        </div>
        <button
          onClick={moveAllToToday}
          className="border-2 border-danger px-3 py-1 text-[11px] font-black text-danger transition-colors hover:bg-danger hover:text-black"
        >
          انتقال همه به امروز
        </button>
      </div>

      <div className={cn(expanded && 'thin-scroll max-h-[232px] overflow-y-auto')}>
        {shown.map((task) => (
          <div
            key={task.id}
            className="group flex min-h-[46px] items-center gap-3 border-b border-line px-4 py-1.5 last:border-b-0 hover:bg-card-2"
          >
            <button
              onClick={() => {
                pushToast('انجام شد', task.title, 'success')
                toggleOccurrence(task.id, task.date, false)
              }}
              aria-label={`انجام ${task.title}`}
              className="flex h-8 w-8 shrink-0 items-center justify-center border-2 border-line-strong hover:bg-accent hover:text-accent-ink"
            >
              {/* empty until pressed: a tick here read as already done */}
              <IconCheck width={13} height={13} strokeWidth={3} className="opacity-0 group-hover:opacity-40 group-focus-within:opacity-40" />
            </button>

            <p className="min-w-0 flex-1 truncate text-sm font-black">{task.title}</p>

            <span className="shrink-0 text-[10px] font-bold text-danger">{formatShort(task.date)}</span>

            <span className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
              <button
                onClick={() => updateTask(task.id, { date: today })}
                className="border border-line-strong px-2 py-1 text-[10px] font-black hover:bg-accent hover:text-accent-ink"
              >
                به امروز
              </button>
              <button
                onClick={() => editTask(task.id)}
                aria-label={`ویرایش ${task.title}`}
                className="flex h-7 w-7 items-center justify-center border border-line hover:border-line-strong"
              >
                <IconEdit width={12} height={12} />
              </button>
            </span>
          </div>
        ))}
      </div>

      {tasks.length > 3 && (
        <button
          onClick={() => setExpanded((v) => !v)}
          className={cn(
            'w-full border-t border-line px-4 py-1.5 text-[11px] font-black text-faint hover:bg-card-2 hover:text-ink',
          )}
        >
          {expanded ? 'نمایش کمتر' : `${faNum(tasks.length - 3)} کار دیگر`}
        </button>
      )}
    </section>
  )
}
