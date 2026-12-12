import { cn } from '@/lib/cn'
import { faNum, durationLabel } from '@/lib/fa'
import type { DateKey, Priority, Task } from '@/types'
import { PRIORITY_LABELS } from '@/types'
import { useTasksStore } from '@/stores/tasks'
import { useUiStore } from '@/stores/ui'
import { usePomodoroStore, PHASE_LABELS } from '@/stores/pomodoro'
import { IconCheck, IconEdit, IconTarget, IconTrash, IconX } from '@/components/icons'
import { Stamp } from '@/components/Stamp'
import { useRef } from 'react'

/**
 * One template for the ledger row and the column header above it.
 *
 * The breakpoint is a CONTAINER query, not a viewport one. These rows appear in
 * a full-width ledger and in a 360px side panel at the same time; keyed to the
 * viewport, the narrow panel still got the wide layout and its 266px of fixed
 * columns left nothing for the title, which vanished entirely.
 *
 * They were written separately and drifted: the header declared three columns
 * where the row has five, and carried no gap, so «اولویت» and «زمان» sat nowhere
 * near the values under them. The trailing column is fixed rather than `auto`
 * for the same reason — a recurring task shows an extra action button, and an
 * auto column let that push the priority and time columns out of line with
 * every other row.
 */
export const LEDGER_GRID =
  'grid-cols-[40px_minmax(0,1fr)_auto] @md:grid-cols-[40px_minmax(0,1fr)_100px_90px]'

const PRIORITY_COLOR: Record<Priority, string> = {
  low: 'bg-[var(--c-mint)]', medium: 'bg-[var(--c-accent)]', high: 'bg-[var(--c-pink)]', urgent: 'bg-[var(--c-danger)]',
}

export function TaskItem({ task, dateKey, compact = false }: { task: Task; dateKey: DateKey; compact?: boolean }) {
  const toggleOccurrence = useTasksStore((s) => s.toggleOccurrence)
  const removeTask = useTasksStore((s) => s.removeTask)
  const restoreTask = useTasksStore((s) => s.restoreTask)
  const skipOccurrence = useTasksStore((s) => s.skipOccurrence)
  const editTask = useUiStore((s) => s.editTask)
  const pushToast = useUiStore((s) => s.pushToast)
  const phase = usePomodoroStore((s) => s.phase)
  const activeTaskId = usePomodoroStore((s) => s.taskId)
  const done = task.recurrence.type === 'none' ? task.status === 'done' : Boolean(useTasksStore.getState().doneOccurrences[`${task.id}|${dateKey}`])
  const isActiveFocus = phase === 'focus' && activeTaskId === task.id
  const subCount = task.subtasks?.length ?? 0
  const subDone = task.subtasks?.filter((st) => st.done).length ?? 0

  // the stamp should land when you complete it, not every time the list renders
  const wasDone = useRef(done)
  const justStamped = done && !wasDone.current
  wasDone.current = done

  function removeWithUndo() {
    const snapshot = useTasksStore.getState().tasks[task.id]
    const history = Object.fromEntries(
      Object.entries(useTasksStore.getState().doneOccurrences).filter(([key]) => key.startsWith(`${task.id}|`)),
    )
    removeTask(task.id)
    pushToast('کار حذف شد', task.title, 'danger', { label: 'واگرد', run: () => snapshot && restoreTask(snapshot, history) })
  }

  return (
    <div
      // a focusable row is what makes the ledger's Enter/Del hints true
      tabIndex={0}
      role="group"
      aria-label={task.title}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return
        if (e.key === 'Enter') {
          e.preventDefault()
          editTask(task.id)
        } else if (e.key === 'Delete') {
          e.preventDefault()
          removeWithUndo()
        }
      }}
      className={cn(
      'group relative grid min-h-[58px] items-center gap-3 border-b border-line px-4 py-2 transition-colors last:border-b-0 hover:bg-card-2 focus-within:bg-card-2 focus:bg-card-2 @md:px-5',
      LEDGER_GRID,
      done && 'opacity-70',
      justStamped && 'motion-safe:[animation:stamp-recoil_0.26s_var(--ease-snap)]',
    )}>
      <button
        role="checkbox" aria-checked={done} aria-label={done ? `لغو انجام ${task.title}` : `انجام ${task.title}`}
        onClick={() => { if (!done) pushToast('انجام شد', task.title, 'success'); toggleOccurrence(task.id, dateKey, done) }}
        className={cn('flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center border-2 transition-transform active:translate-x-0.5 active:translate-y-0.5', done ? 'border-accent bg-accent text-accent-ink' : 'border-line-strong hover:bg-accent hover:text-accent-ink')}
      >
        {done && <IconCheck width={15} height={15} strokeWidth={3} />}
      </button>
      <div className="min-w-0">
        <div className="flex min-w-0 items-center gap-2">
          <p className={cn('truncate text-sm font-black', done && 'line-through decoration-2')}>{task.title}</p>
          {done && <Stamp tone="done" animate={justStamped}>انجام شد</Stamp>}
        </div>
        {/* a second line only when there is something to say: checklist
            progress, tags, or recorded focus */}
        {!compact && (subCount > 0 || (task.tags ?? []).length > 0 || task.actualDuration > 0) && (
          <p className="mt-0.5 flex min-w-0 items-center gap-2 truncate text-[10px] font-bold text-faint">
            {subCount > 0 && (
              <span className={cn('tabular-nums', subDone === subCount && 'text-[var(--c-mint)]')}>
                ☑ {faNum(subDone)}/{faNum(subCount)}
              </span>
            )}
            {(task.tags ?? []).slice(0, 3).map((tag) => (
              <span key={tag} className="text-accent-strong">#{tag}</span>
            ))}
            {task.actualDuration > 0 && <span>{durationLabel(task.actualDuration)} تمرکز</span>}
          </p>
        )}
      </div>
      <span className="hidden items-center gap-2 text-[11px] font-bold @md:flex">
        <span className={cn('h-2.5 w-2.5 border border-black', PRIORITY_COLOR[task.priority])} aria-hidden />{PRIORITY_LABELS[task.priority]}
      </span>
      <span className="hidden text-[11px] font-black tabular-nums @md:block">{task.startTime ? faNum(task.startTime) : '—'}</span>
      <div className="row-actions flex shrink-0 items-center justify-end gap-1">
        {!isActiveFocus && !done && (
          <button onClick={() => { usePomodoroStore.getState().startFocus(task.id); pushToast(`تمرکز روی «${task.title}» شروع شد`, undefined, 'success') }} aria-label={`شروع تمرکز برای ${task.title}`} title="شروع تمرکز" className="flex h-10 w-10 items-center justify-center border border-line-strong hover:bg-accent hover:text-accent-ink"><IconTarget width={14} height={14} /></button>
        )}
        {isActiveFocus && <span className="flex h-10 min-w-0 items-center gap-1 truncate border border-accent bg-accent px-2 text-[10px] font-black text-accent-ink"><IconTarget width={13} height={13} />{PHASE_LABELS.focus}</span>}
        {task.recurrence.type !== 'none' && (
          <button
            onClick={() => { skipOccurrence(task.id, dateKey); pushToast('این نوبت رد شد', task.title, 'info') }}
            aria-label={`رد کردن نوبت ${task.title} در این روز`}
            title="رد کردن فقط همین نوبت"
            className="flex h-10 w-10 items-center justify-center border border-line hover:border-accent hover:bg-accent hover:text-accent-ink"
          ><IconX width={14} height={14} /></button>
        )}
        <button onClick={() => editTask(task.id)} aria-label={`ویرایش ${task.title}`} title="ویرایش" className="flex h-10 w-10 items-center justify-center border border-line hover:border-line-strong hover:bg-card"><IconEdit width={14} height={14} /></button>
        <button
          onClick={removeWithUndo}
          aria-label={`حذف ${task.title}`} title="حذف" className="flex h-10 w-10 items-center justify-center border border-line hover:border-danger hover:bg-danger hover:text-black"
        ><IconTrash width={14} height={14} /></button>
      </div>
    </div>
  )
}
