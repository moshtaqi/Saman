import { useEffect, useMemo, useRef, useState } from 'react'
import { Modal } from '@/components/ui/primitives'
import { useUiStore } from '@/stores/ui'
import { useTasksStore } from '@/stores/tasks'
import { parseQuickAdd } from '@/lib/nlp/quickAdd'
import { formatShort, minutesToTime, todayKey } from '@/lib/date/service'
import { faNum } from '@/lib/fa'

const EXAMPLES = ['مطالعه فردا ساعت ۸ به مدت ۲ ساعت', 'ورزش !مهم #سلامتی هر روز', 'جلسه تیمی سه‌شنبه ۱۴:۳۰']

export function QuickAddModal() {
  const open = useUiStore((s) => s.quickAddOpen)
  const closeQuickAdd = useUiStore((s) => s.closeQuickAdd)
  const openTaskEditor = useUiStore((s) => s.openTaskEditor)
  const draftDate = useUiStore((s) => s.draftDate)
  const addTask = useTasksStore((s) => s.addTask)
  const removeTask = useTasksStore((s) => s.removeTask)
  const pushToast = useUiStore((s) => s.pushToast)

  const [value, setValue] = useState('')
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (open) {
      setValue('')
      window.setTimeout(() => inputRef.current?.focus(), 30)
    }
  }, [open])

  const parsed = useMemo(() => parseQuickAdd(value || ''), [value])

  function submit() {
    const title = parsed.title.trim()
    if (!title) return
    const task = addTask({
      title,
      date: value.trim() ? parsed.date : (draftDate ?? todayKey()),
      startTime: parsed.startTime ?? undefined,
      endTime: parsed.durationMin && parsed.startTime ? minutesToTime(timeToMin(parsed.startTime) + parsed.durationMin) : undefined,
      estimatedDuration: parsed.durationMin,
      priority: parsed.priority ?? 'medium',
      tags: parsed.tags,
      recurrence: parsed.recurrence,
    })
    pushToast('کار اضافه شد', title, 'success', {
      label: 'واگرد',
      run: () => removeTask(task.id),
    })
    closeQuickAdd()
  }

  return (
    <Modal open={open} onClose={closeQuickAdd} title="افزودن سریع">
      <div className="mb-3">
        <p className="mb-2 text-xs text-faint">کافیست بنویسی؛ تاریخ و ساعت را خودمان می‌فهمیم.</p>
        <div className="flex flex-wrap gap-1.5">
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => {
                setValue(ex)
                inputRef.current?.focus()
              }}
              className="cursor-pointer bg-card-2 px-2 py-1 text-[11px] font-medium text-ink-2 transition-colors hover:bg-accent-soft hover:text-accent-strong"
            >
              {ex}
            </button>
          ))}
        </div>
      </div>

      <textarea
        ref={inputRef}
        rows={2}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            submit()
          }
        }}
        placeholder="چه کاری؟ چه زمانی؟"
        aria-label="عبارت افزودن سریع"
        aria-describedby="quick-add-preview"
        className="w-full resize-none bg-card-2 px-4 py-3 text-base text-ink placeholder:text-faint transition-colors focus:border-accent focus:bg-card focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
      />

      <div id="quick-add-preview" aria-live="polite" className="min-h-[1.75rem]">
        {value.trim() && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 animate-fade-in">
            <Chip>تاریخ {formatShort(parsed.date)}</Chip>
            {parsed.startTime && <Chip>ساعت {faNum(parsed.startTime)}</Chip>}
            {parsed.durationMin && <Chip>مدت {faNum(parsed.durationMin)} دقیقه</Chip>}
            {parsed.priority && <Chip>اولویت</Chip>}
            {parsed.recurrence && parsed.recurrence.type !== 'none' && <Chip>تکرارشونده</Chip>}
            {parsed.tags.map((t) => (
              <Chip key={t}>#{t}</Chip>
            ))}
          </div>
        )}
      </div>

      <button
        onClick={submit}
        disabled={!parsed.title.trim()}
        className="mt-4 w-full cursor-pointer bg-accent py-3 text-sm font-semibold text-accent-ink shadow-sm transition-all hover:bg-accent-strong active:scale-[0.99] disabled:pointer-events-none disabled:opacity-40"
      >
        افزودن کار
      </button>

      {/* the full form was previously unreachable from here — and opened stacked
          underneath this dialog, because both were bound to the same flag */}
      <button
        type="button"
        onClick={() =>
          openTaskEditor({
            // hand over what the preview showed — the parsed date and time — not
            // the prefill date, or «فردا ساعت ۱۰» silently became today at no time
            dateKey: value.trim() ? parsed.date : (draftDate ?? todayKey()),
            title: parsed.title.trim() || undefined,
            startTime: parsed.startTime ?? undefined,
          })
        }
        className="mt-2 w-full cursor-pointer py-2 text-xs font-medium text-ink-2 transition-colors hover:bg-card-2 hover:text-ink"
      >
        تنظیم دقیق با فرم کامل…
      </button>

      <p className="mt-2 text-center text-[10px] text-faint">
        Enter افزودن · Shift+Enter خط جدید · Esc بستن
      </p>
    </Modal>
  )
}

function Chip({ children }: { children: React.ReactNode }) {
  return <span className="bg-accent-soft px-2.5 py-1 text-[11px] font-medium text-accent-strong">{children}</span>
}

function timeToMin(t: string): number {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}
