import { useEffect, useState } from 'react'
import { Button, Label, Modal, Select, TextInput } from '@/components/ui/primitives'
import { useTasksStore } from '@/stores/tasks'
import { useUiStore } from '@/stores/ui'
import type { Priority, RecurrenceRule, Subtask, Task, TimeString, JalaliWeekday } from '@/types'
import { PRIORITIES, PRIORITY_LABELS, RECURRENCE_LABELS } from '@/types'
import {
  JALALI_MONTHS,
  daysInJalaliMonth,
  formatFull,
  fromJalaliParts,
  getJalaliParts,
  isValidKey,
  taskDurationMinutes,
  toKey,
  today,
} from '@/lib/date/service'
import { JALALI_WEEKDAYS_SHORT } from '@/lib/date/service'
import { faNum } from '@/lib/fa'
import { nanoid } from '@/lib/nanoid'
import { cn } from '@/lib/cn'
import { IconCheck, IconX } from '@/components/icons'

/** Compact Jalali date picker (year / month / day selects). */
function JalaliDateInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const parts = isValidKey(value) ? getJalaliParts(value) : getJalaliParts(today())
  const years = Array.from({ length: 12 }, (_, i) => 1400 + i)
  const maxDay = daysInJalaliMonth(parts.jy, parts.jm)

  function set(next: Partial<{ jy: number; jm: number; jd: number }>) {
    const p = { ...parts, ...next }
    const jd = Math.min(p.jd, daysInJalaliMonth(p.jy, p.jm))
    onChange(toKey(fromJalaliParts(p.jy, p.jm, jd)))
  }

  return (
    <div className="flex gap-1.5" dir="rtl">
      <select aria-label="روز" value={Math.min(parts.jd, maxDay)} onChange={(e) => set({ jd: Number(e.target.value) })} className={selectCls}>
        {Array.from({ length: maxDay }, (_, i) => i + 1).map((d) => (
          <option key={d} value={d}>{faNum(d)}</option>
        ))}
      </select>
      <select aria-label="ماه" value={parts.jm} onChange={(e) => set({ jm: Number(e.target.value) })} className={`${selectCls} flex-[2]`}>
        {JALALI_MONTHS.map((m, i) => (
          <option key={m} value={i + 1}>{m}</option>
        ))}
      </select>
      <select aria-label="سال" value={parts.jy} onChange={(e) => set({ jy: Number(e.target.value) })} className={selectCls}>
        {years.map((y) => (
          <option key={y} value={y}>{faNum(y)}</option>
        ))}
      </select>
    </div>
  )
}

const selectCls =
  'min-w-0 flex-1 cursor-pointer appearance-none  border border-transparent bg-card-2 px-2.5 py-2.5 text-sm text-ink shadow-[inset_0_1px_2px_rgb(18_18_40/0.07)] transition-all focus:border-accent/50 focus:bg-card focus:outline-none focus-visible:ring-[3px] focus-visible:ring-accent/25'

export function TaskModal() {
  const open = useUiStore((s) => s.taskEditorOpen)
  const editingId = useUiStore((s) => s.editingTaskId)
  const draftDate = useUiStore((s) => s.draftDate)
  const draftTitle = useUiStore((s) => s.draftTitle)
  const draftStartTime = useUiStore((s) => s.draftStartTime)
  const close = useUiStore((s) => s.closeTaskEditor)

  const tasks = useTasksStore((s) => s.tasks)
  const addTask = useTasksStore((s) => s.addTask)
  const updateTask = useTasksStore((s) => s.updateTask)

  const existing: Task | undefined = editingId ? tasks[editingId] : undefined

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [date, setDate] = useState(draftDate ?? todayIso())
  const [startTime, setStartTime] = useState<TimeString>('')
  const [endTime, setEndTime] = useState<TimeString>('')
  const [priority, setPriority] = useState<Priority>('medium')
  const [recurrenceType, setRecurrenceType] = useState<RecurrenceRule['type']>('none')
  const [weekdays, setWeekdays] = useState<JalaliWeekday[]>([])
  const [estimated, setEstimated] = useState('')
  const [subtasks, setSubtasks] = useState<Subtask[]>([])
  const [newSubtask, setNewSubtask] = useState('')

  useEffect(() => {
    if (!open) return
    if (existing) {
      setTitle(existing.title)
      setDescription(existing.description ?? '')
      setDate(existing.date)
      setStartTime(existing.startTime ?? '')
      setEndTime(existing.endTime ?? '')
      setPriority(existing.priority)
      setRecurrenceType(existing.recurrence.type)
      setWeekdays(existing.recurrence.weekdays ?? [])
      setEstimated(existing.estimatedDuration ? String(existing.estimatedDuration) : '')
      setSubtasks(existing.subtasks ?? [])
    } else {
      setTitle(draftTitle ?? '')
      setDescription('')
      setDate(draftDate ?? todayIso())
      setStartTime((draftStartTime as TimeString) ?? '')
      setEndTime('')
      setPriority('medium')
      setRecurrenceType('none')
      setWeekdays([])
      setEstimated('')
      setSubtasks([])
    }
  }, [open, existing, draftDate, draftTitle, draftStartTime])

  const duration = taskDurationMinutes(startTime || undefined, endTime || undefined)
  const validDate = isValidKey(date)
  const canSave = title.trim().length > 0 && validDate

  function save() {
    if (!canSave) return
    const patch: Partial<Task> & { title: string } = {
      title: title.trim(),
      description: description.trim() || undefined,
      date,
      startTime: startTime || undefined,
      endTime: startTime && endTime ? endTime : undefined,
      priority,
      recurrence:
        recurrenceType === 'weekdays'
          ? { type: 'weekdays', weekdays }
          : recurrenceType === 'none'
            ? { type: 'none' }
            : { type: recurrenceType },
      estimatedDuration: estimated ? Number(estimated) : undefined,
      subtasks: subtasks.length ? subtasks : undefined,
    }
    if (existing) updateTask(existing.id, patch)
    else addTask(patch)
    close()
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title={existing ? 'ویرایش کار' : `کار جدید · ${formatFull(validDate ? date : todayIso())}`}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
        className="space-y-4"
      >
        <div>
          <Label htmlFor="task-title">عنوان</Label>
          <TextInput
            id="task-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="مثلاً: جلسه تیمی"
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>تاریخ</Label>
            <JalaliDateInput value={date} onChange={setDate} />
          </div>
          <div>
            <Label htmlFor="task-priority">اولویت</Label>
            <Select id="task-priority" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABELS[p]}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="task-start">ساعت شروع</Label>
            <input
              id="task-start"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full border border-transparent bg-card-2 px-4 py-2.5 text-sm text-ink shadow-[inset_0_1px_2px_rgb(18_18_40/0.07)] transition-all focus:border-accent/50 focus:bg-card focus:outline-none focus-visible:ring-[3px] focus-visible:ring-accent/25"
            />
          </div>
          <div>
            <Label htmlFor="task-end">
              ساعت پایان {duration ? `· ${Math.round(duration / 60)} ساعت و ${duration % 60} دقیقه` : ''}
            </Label>
            <input
              id="task-end"
              type="time"
              value={endTime}
              min={startTime || undefined}
              onChange={(e) => setEndTime(e.target.value)}
              disabled={!startTime}
              className="w-full border border-transparent bg-card-2 px-4 py-2.5 text-sm text-ink shadow-[inset_0_1px_2px_rgb(18_18_40/0.07)] transition-all focus:border-accent/50 focus:bg-card focus:outline-none focus-visible:ring-[3px] focus-visible:ring-accent/25 disabled:opacity-40"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="task-rec">تکرار</Label>
            <Select
              id="task-rec"
              value={recurrenceType}
              onChange={(e) => setRecurrenceType(e.target.value as RecurrenceRule['type'])}
            >
              {(Object.keys(RECURRENCE_LABELS) as Array<RecurrenceRule['type']>).map((r) => (
                <option key={r} value={r}>
                  {RECURRENCE_LABELS[r]}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="task-dur">مدت تخمینی (دقیقه)</Label>
            <TextInput
              id="task-dur"
              type="number"
              inputMode="numeric"
              min={5}
              step={5}
              value={estimated}
              onChange={(e) => setEstimated(e.target.value)}
              placeholder="مثلاً ۴۵"
            />
          </div>
        </div>

        {recurrenceType === 'weekdays' && (
          <div>
            <Label>روزهای هفته</Label>
            <div className="flex gap-1.5">
              {JALALI_WEEKDAYS_SHORT.map((d, i) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={weekdays.includes(i as JalaliWeekday)}
                  onClick={() =>
                    setWeekdays((w) =>
                      w.includes(i as JalaliWeekday)
                        ? w.filter((x) => x !== i)
                        : [...w, i as JalaliWeekday].sort((a, b) => a - b),
                    )
                  }
                  className={`h-9 flex-1 cursor-pointer text-xs font-semibold transition-all duration-200 active:scale-95 ${ weekdays.includes(i as JalaliWeekday) ? 'bg-accent text-accent-ink shadow-[0_1px_6px_-1px_var(--c-accent)]' : 'bg-card-2 text-ink-2 hover:bg-line' }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <Label>زیرکارها</Label>
          {/* a checklist inside the task: progress, not a gate — completing the
              task never depends on them being ticked */}
          {subtasks.length > 0 && (
            <ul className="mb-2 border-2 border-line-strong">
              {subtasks.map((st, i) => (
                <li key={st.id} className="flex items-center gap-2 border-b border-line px-2 py-1.5 last:border-b-0">
                  <button
                    type="button"
                    onClick={() => setSubtasks((v) => v.map((x) => (x.id === st.id ? { ...x, done: !x.done } : x)))}
                    aria-label={st.done ? `لغو ${st.title}` : `انجام ${st.title}`}
                    aria-pressed={st.done}
                    className={cn(
                      'flex h-6 w-6 shrink-0 items-center justify-center border-2',
                      st.done ? 'border-accent bg-accent text-accent-ink' : 'border-line-strong hover:bg-accent hover:text-accent-ink',
                    )}
                  >
                    {st.done && <IconCheck width={11} height={11} strokeWidth={3} />}
                  </button>
                  <span className={cn('min-w-0 flex-1 truncate text-xs font-bold', st.done && 'line-through opacity-60')}>
                    {st.title}
                  </span>
                  <span className="text-[10px] font-black tabular-nums text-faint">{faNum(i + 1)}</span>
                  <button
                    type="button"
                    onClick={() => setSubtasks((v) => v.filter((x) => x.id !== st.id))}
                    aria-label={`حذف ${st.title}`}
                    className="flex h-6 w-6 shrink-0 items-center justify-center border border-line text-faint hover:border-danger hover:bg-danger hover:text-black"
                  >
                    <IconX width={11} height={11} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="mb-4 flex gap-2">
            <TextInput
              value={newSubtask}
              onChange={(e) => setNewSubtask(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return
                e.preventDefault()
                const title = newSubtask.trim()
                if (!title) return
                setSubtasks((v) => [...v, { id: nanoid(), title, done: false }])
                setNewSubtask('')
              }}
              placeholder="افزودن زیرکار و Enter…"
              aria-label="زیرکار تازه"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const title = newSubtask.trim()
                if (!title) return
                setSubtasks((v) => [...v, { id: nanoid(), title, done: false }])
                setNewSubtask('')
              }}
            >
              افزودن
            </Button>
          </div>

          <Label htmlFor="task-desc">توضیحات</Label>
          <textarea
            id="task-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            className="w-full resize-none border border-transparent bg-card-2 px-4 py-2.5 text-sm text-ink placeholder:text-faint shadow-[inset_0_1px_2px_rgb(18_18_40/0.07)] transition-all focus:border-accent/50 focus:bg-card focus:outline-none focus-visible:ring-[3px] focus-visible:ring-accent/25"
            placeholder="اختیاری…"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={close}>
            انصراف
          </Button>
          <Button type="submit" disabled={!canSave}>
            {existing ? 'ذخیره تغییرات' : 'افزودن کار'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function todayIso(): string {
  return toKey(today())
}
