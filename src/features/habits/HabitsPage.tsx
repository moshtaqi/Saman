import { useEffect, useState } from 'react'
import { Button, TextInput } from '@/components/ui/primitives'
import { EmptyState } from '@/components/EmptyState'
import { useHabitsStore, currentStreak, habitOccursOn } from '@/stores/habits'
import { useUiStore } from '@/stores/ui'
import { todayKey, addDaysToKey, jalaliWeekdayIndex, isTodayDate, formatShort } from '@/lib/date/service'
import { JALALI_WEEKDAYS_SHORT } from '@/lib/date/service'
import { faNum } from '@/lib/fa'
import { cn } from '@/lib/cn'
import type { JalaliWeekday } from '@/types'
import { IconCheck, IconEdit, IconFlame, IconSprout, IconTrash, IconX } from '@/components/icons'

const ALL_DAYS: JalaliWeekday[] = [0, 1, 2, 3, 4, 5, 6]
const PRESETS: Array<{ label: string; days: JalaliWeekday[] }> = [
  { label: 'هر روز', days: [0, 1, 2, 3, 4, 5, 6] },
  { label: 'روزهای کاری ایران', days: [0, 1, 2, 3, 4, 5] },
  { label: 'پنجشنبه و جمعه', days: [5, 6] },
]

function frequencyFor(days: JalaliWeekday[]) {
  return days.length === 7 ? { type: 'daily' as const } : { type: 'weekdays' as const, weekdays: [...days].sort() }
}

export function HabitsPage() {
  const habits = useHabitsStore((s) => s.habits)
  const addHabit = useHabitsStore((s) => s.addHabit)
  const updateHabit = useHabitsStore((s) => s.updateHabit)
  const removeHabit = useHabitsStore((s) => s.removeHabit)
  const toggleCompletion = useHabitsStore((s) => s.toggleCompletion)
  const restoreHabit = useHabitsStore((s) => s.restoreHabit)
  const pushToast = useUiStore((s) => s.pushToast)
  const targetHabitId = useUiStore((s) => s.targetHabitId)
  const targetHabit = useUiStore((s) => s.targetHabit)

  const [title, setTitle] = useState('')
  const [selectedDays, setSelectedDays] = useState<JalaliWeekday[]>(ALL_DAYS)
  const [editingId, setEditingId] = useState<string>()
  const [editTitle, setEditTitle] = useState('')
  const [editDays, setEditDays] = useState<JalaliWeekday[]>(ALL_DAYS)
  const days = Array.from({ length: 7 }, (_, i) => addDaysToKey(todayKey(), -6 + i))

  useEffect(() => {
    if (!targetHabitId) return
    const timer = window.setTimeout(() => {
      document.querySelector<HTMLElement>(`[data-habit-id="${CSS.escape(targetHabitId)}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      window.setTimeout(() => targetHabit(undefined), 1800)
    }, 60)
    return () => window.clearTimeout(timer)
  }, [targetHabit, targetHabitId])

  function toggleDay(daysValue: JalaliWeekday[], setDays: (next: JalaliWeekday[]) => void, day: JalaliWeekday) {
    const next = daysValue.includes(day) ? daysValue.filter((item) => item !== day) : [...daysValue, day].sort()
    if (next.length > 0) setDays(next)
  }

  function beginEdit(id: string) {
    const habit = habits.find((item) => item.id === id)
    if (!habit) return
    setEditingId(id)
    setEditTitle(habit.title)
    setEditDays(habit.frequency.type === 'daily' ? ALL_DAYS : habit.frequency.weekdays)
  }

  return (
    <div className="neo-page max-w-4xl">
      <header className="mb-6">
        <h1 className="text-xl font-extrabold md:text-2xl">عادت‌ها</h1>
        <p className="mt-1 text-sm text-faint">پیوستگی کوچک، تغییر بزرگ</p>
      </header>

      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (!title.trim()) return
          addHabit({ title: title.trim(), emoji: '', frequency: frequencyFor(selectedDays) })
          setTitle('')
          setSelectedDays(ALL_DAYS)
        }}
        className="mb-6 border-2 border-line-strong bg-card p-4 shadow-[5px_5px_0_#000]"
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          <TextInput id="new-habit-title" aria-label="عنوان عادت جدید" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="عادت جدید… مثلاً ورزش" />
          <Button type="submit" disabled={!title.trim()}>افزودن</Button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-black text-ink-2">روزهای تکرار:</span>
          <WeekdayPicker days={selectedDays} onToggle={(day) => toggleDay(selectedDays, setSelectedDays, day)} onPreset={setSelectedDays} />
        </div>
      </form>

      {habits.length === 0 ? (
        <div className="bg-card shadow-card">
          <EmptyState
            icon={<IconSprout width={25} height={25} />}
            title="هنوز عادتی نساخته‌ای"
            description="یک عادت و روزهای اجرای آن را انتخاب کن."
            actionLabel="افزودن عادت"
            onAction={() => document.getElementById('new-habit-title')?.focus()}
          />
        </div>
      ) : (
        <ul className="space-y-3">
          {habits.map((habit) => {
            const streak = currentStreak(habit)
            const editing = editingId === habit.id
            return (
              <li
                key={habit.id}
                data-habit-id={habit.id}
                className={cn(
                  'border-2 border-line-strong bg-card p-4 shadow-[5px_5px_0_#000]',
                  targetHabitId === habit.id && 'neo-search-target',
                )}
              >
                {editing ? (
                  <form
                    onSubmit={(event) => {
                      event.preventDefault()
                      if (!editTitle.trim()) return
                      updateHabit(habit.id, { title: editTitle.trim(), frequency: frequencyFor(editDays) })
                      setEditingId(undefined)
                      pushToast('عادت ویرایش شد', editTitle.trim(), 'success')
                    }}
                    className="space-y-3"
                  >
                    <TextInput autoFocus value={editTitle} onChange={(event) => setEditTitle(event.target.value)} aria-label="عنوان عادت" />
                    <WeekdayPicker days={editDays} onToggle={(day) => toggleDay(editDays, setEditDays, day)} onPreset={setEditDays} />
                    <div className="flex gap-2">
                      <Button type="submit" size="sm">ذخیره</Button>
                      <Button type="button" size="sm" variant="ghost" onClick={() => setEditingId(undefined)}>انصراف</Button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="flex items-start gap-3">
                      <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center border-2 border-accent bg-accent font-display text-2xl text-accent-ink">{habit.title.trim().charAt(0)}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-black">{habit.title}</p>
                        <p className="mt-0.5 flex items-center gap-1 text-[11px] font-bold text-turq">
                          <IconFlame width={13} height={13} />
                          {streak > 0 ? `${faNum(streak)} روز متوالی` : 'بدون زنجیره فعال'}
                          <span className="text-faint">· {habit.frequency.type === 'daily' ? 'هر روز' : `${faNum(habit.frequency.weekdays.length)} روز در هفته`}</span>
                        </p>
                      </div>
                      <button onClick={() => beginEdit(habit.id)} aria-label={`ویرایش ${habit.title}`} className="flex h-10 w-10 items-center justify-center border border-line hover:border-accent hover:bg-accent hover:text-accent-ink"><IconEdit width={15} height={15} /></button>
                      <button
                        onClick={() => {
                          const index = useHabitsStore.getState().habits.findIndex((item) => item.id === habit.id)
                          removeHabit(habit.id)
                          pushToast('عادت حذف شد', habit.title, 'danger', { label: 'واگرد', run: () => restoreHabit(habit, index) })
                        }}
                        aria-label={`حذف ${habit.title}`}
                        className="flex h-10 w-10 items-center justify-center border border-line hover:border-danger hover:bg-danger hover:text-black"
                      ><IconTrash width={15} height={15} /></button>
                    </div>

                    <div className="mt-4 grid grid-cols-7 gap-1" role="group" aria-label={`هفت روز گذشته — ${habit.title}`}>
                      {days.map((key) => {
                        const done = habit.completions.includes(key)
                        const today = isTodayDate(key)
                        const scheduled = habitOccursOn(habit, key)
                        return (
                          <div key={key} className="flex min-w-0 flex-col items-center gap-1">
                            <span className={cn('text-[10px]', today ? 'font-black text-accent-strong' : 'text-faint')}>{JALALI_WEEKDAYS_SHORT[jalaliWeekdayIndex(key)]}</span>
                            <button
                              aria-label={`${formatShort(key)}${today ? ' (امروز)' : ''} — ${scheduled ? (done ? 'انجام شده' : 'انجام نشده') : 'خارج از برنامه'}`}
                              aria-pressed={done}
                              disabled={!scheduled}
                              onClick={() => toggleCompletion(habit.id, key)}
                              className={cn(
                                'flex h-11 w-full min-w-0 cursor-pointer items-center justify-center border-2 text-xs transition-all active:scale-95',
                                done ? 'border-accent bg-accent text-accent-ink' : 'border-line-strong text-transparent hover:border-accent',
                                today && !done && scheduled && 'border-accent',
                                !scheduled && 'cursor-not-allowed border-line opacity-25',
                              )}
                            >
                              {done ? <IconCheck width={15} height={15} /> : !scheduled ? <IconX width={12} height={12} /> : null}
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  </>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function WeekdayPicker({ days, onToggle, onPreset }: { days: JalaliWeekday[]; onToggle: (day: JalaliWeekday) => void; onPreset: (days: JalaliWeekday[]) => void }) {
  return (
    <div className="min-w-[280px] flex-1" role="group" aria-label="روزهای تکرار">
      <div className="grid grid-cols-7 gap-1">
        {ALL_DAYS.map((day) => (
          <button
            key={day}
            type="button"
            aria-pressed={days.includes(day)}
            onClick={() => onToggle(day)}
            className={cn(
              'h-10 border-2 text-xs font-black',
              days.includes(day) ? 'border-black bg-accent text-accent-ink' : 'border-line-strong bg-card-2 text-ink-2',
            )}
          >
            {JALALI_WEEKDAYS_SHORT[day]}
          </button>
        ))}
      </div>
      {/* the presets are a view of the same value as the day row, so they have to
          show when they match it — all seven selected while «هر روز» looked
          inactive read as two controls disagreeing */}
      <div className="mt-1 flex flex-wrap gap-1 text-[10px] font-bold">
        {PRESETS.map((preset) => {
          const active = preset.days.length === days.length && preset.days.every((d) => days.includes(d))
          return (
            <button
              key={preset.label}
              type="button"
              aria-pressed={active}
              onClick={() => onPreset(preset.days)}
              className={cn('min-h-10 border px-2', active ? 'border-accent bg-accent text-accent-ink' : 'border-line hover:border-accent')}
            >
              {preset.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
