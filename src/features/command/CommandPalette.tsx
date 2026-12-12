import { useEffect, useMemo, useRef, useState, type ComponentType, type SVGProps } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUiStore } from '@/stores/ui'
import { usePomodoroStore } from '@/stores/pomodoro'
import { useTasksStore } from '@/stores/tasks'
import { todayKey } from '@/lib/date/service'
import { cn } from '@/lib/cn'
import { faIncludes } from '@/lib/fa'
import { useFocusTrap, useScrollLock } from '@/components/ui/primitives'
import { IconCalendar, IconChart, IconHome, IconList, IconNote, IconPlus, IconSearch, IconSettings, IconSprout, IconTarget } from '@/components/icons'

interface Command {
  id: string
  label: string
  hint?: string
  icon: ComponentType<SVGProps<SVGSVGElement>>
  /** extra terms to match on, for names people search by but do not see */
  keywords?: string
  run: () => void
}

export function CommandPalette() {
  const open = useUiStore((s) => s.commandOpen)
  const setOpen = useUiStore((s) => s.setCommandOpen)
  const setSearchOpen = useUiStore((s) => s.setSearchOpen)
  const openQuickAdd = useUiStore((s) => s.openQuickAdd)
  const setFocusModeOpen = useUiStore((s) => s.setFocusModeOpen)
  const selectDate = useUiStore((s) => s.selectDate)

  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const navigate = useNavigate()
  const dialogRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useFocusTrap(dialogRef, open)
  useScrollLock(open)

  useEffect(() => {
    if (open) {
      setQ('')
      setActive(0)
      window.setTimeout(() => document.getElementById('command-input')?.focus(), 30)
    }
  }, [open])

  const commands = useMemo<Command[]>(() => {
    const list: Command[] = [
      {
        id: 'add',
        label: 'افزودن کار',
        hint: 'N',
        icon: IconPlus,
        keywords: 'کار جدید تسک وظیفه add task',
        run: () => openQuickAdd(todayKey()),
      },
      {
        id: 'pomodoro',
        label: 'شروع Pomodoro',
        hint: 'P',
        icon: IconTarget,
        keywords: 'پومودورو تمرکز focus timer',
        run: () => {
          usePomodoroStore.getState().startFocus()
          navigate('/focus')
        },
      },
      {
        id: 'today',
        label: 'رفتن به خانه',
        hint: 'T',
        icon: IconHome,
        run: () => {
          selectDate(todayKey())
          navigate('/')
        },
      },
      { id: 'calendar', label: 'باز کردن تقویم', hint: 'C', icon: IconCalendar, run: () => navigate('/calendar') },
      { id: 'planner', label: 'برنامه‌های من', icon: IconList, run: () => navigate('/planner') },
      { id: 'stats', label: 'رفتن به آمار', icon: IconChart, keywords: 'گزارش نمودار', run: () => navigate('/stats') },
      { id: 'notes', label: 'یادداشت‌ها', icon: IconNote, keywords: 'نوت note', run: () => navigate('/notes') },
      { id: 'habits', label: 'عادت‌ها', icon: IconSprout, keywords: 'روتین زنجیره streak', run: () => navigate('/habits') },
      { id: 'search', label: 'جستجو', hint: '/', icon: IconSearch, run: () => setSearchOpen(true) },
      { id: 'settings', label: 'تنظیمات', icon: IconSettings, keywords: 'پیکربندی تظیمات settings', run: () => navigate('/settings') },
      { id: 'focusmode', label: 'حالت تمرکز تمام‌صفحه', icon: IconTarget, run: () => setFocusModeOpen(true) },
    ]
    return list
  }, [navigate, openQuickAdd, selectDate, setFocusModeOpen, setSearchOpen])

  const filtered = useMemo(() => {
    const query = q.trim()
    if (!query) return commands
    return commands.filter((c) => faIncludes(c.label, query) || faIncludes(c.keywords, query))
  }, [commands, q])

  useEffect(() => setActive(0), [q])

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>('[data-active="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [active])

  function run(cmd: Command | undefined) {
    if (!cmd) return
    setOpen(false)
    cmd.run()
  }

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
      else if (e.key === 'ArrowDown') {
        e.preventDefault()
        setActive((a) => Math.min(a + 1, filtered.length - 1))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActive((a) => Math.max(a - 1, 0))
      } else if (e.key === 'Enter') {
        run(filtered[active])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, filtered, active])

  if (!open) return null

  // keep tasks store warm for quick actions
  void useTasksStore

  return (
    <div className="fixed inset-0 z-[66] flex items-start justify-center px-4 pt-[12vh] animate-fade-in" dir="rtl">
      <div className="absolute inset-0 bg-black/80" onClick={() => setOpen(false)} aria-hidden />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="پالت دستورات"
        className="relative w-full max-w-lg overflow-hidden border-3 border-line-strong bg-card shadow-pop animate-pop-in"
      >
        <input
          id="command-input"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="دستوری را بنویس…"
          aria-label="جستجوی دستور"
          className="h-16 w-full bg-transparent px-6 text-base font-medium text-ink placeholder:text-faint focus:outline-none"
        />
        <div ref={listRef} className="max-h-96 overflow-y-auto px-2 pb-2" role="listbox" aria-label="دستورات">
          {filtered.length === 0 && <p className="px-3 py-8 text-center text-sm text-faint">دستوری پیدا نشد</p>}
          {filtered.map((c, i) => {
            const CommandIcon = c.icon
            return <button
              key={c.id}
              role="option"
              aria-selected={i === active}
              data-active={i === active}
              onMouseEnter={() => setActive(i)}
              onClick={() => run(c)}
              className={cn(
                'flex w-full cursor-pointer items-center gap-3  px-3.5 py-2.5 text-start',
                'transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
                i === active ? 'bg-accent-soft text-accent-strong scale-[1.01]' : 'text-ink',
              )}
            >
              <CommandIcon aria-hidden className="w-6 shrink-0" />
              <span className="flex-1 text-sm font-medium">{c.label}</span>
              {c.hint && (
                <kbd className="bg-card-2 px-1.5 py-0.5 text-[10px] font-semibold text-faint shadow-[inset_0_-1px_0_0_var(--c-line-strong)]">
                  {c.hint}
                </kbd>
              )}
            </button>
          })}
        </div>
        <footer className="px-5 py-2.5 text-[10px] font-medium text-faint shadow-[inset_0_1px_0_0_var(--c-line)]">
          ↑↓ حرکت · Enter اجرا · Esc بستن
        </footer>
      </div>
    </div>
  )
}
