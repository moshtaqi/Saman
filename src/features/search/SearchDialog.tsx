import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUiStore } from '@/stores/ui'
import { useTasksStore } from '@/stores/tasks'
import { useNotesStore } from '@/stores/notes'
import { useHabitsStore } from '@/stores/habits'
import { formatShort, getJalaliParts, addDaysToKey, todayKey } from '@/lib/date/service'
import { faNum, faIncludes, normalizeFa } from '@/lib/fa'
import { cn } from '@/lib/cn'
import { IconCalendar, IconCheck, IconNote, IconSearch, IconSprout } from '@/components/icons'
import { useFocusTrap, useScrollLock } from '@/components/ui/primitives'

interface Hit {
  id: string
  kind: 'task' | 'note' | 'habit' | 'date'
  title: string
  sub?: string
  dateKey?: string
}

const MONTHS_FA = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند']
/** matched against normalized input, where آ has already folded to ا */
const MONTHS_NORMALIZED = MONTHS_FA.map(normalizeFa)

export function SearchDialog() {
  const open = useUiStore((s) => s.searchOpen)
  const setSearchOpen = useUiStore((s) => s.setSearchOpen)
  const selectDate = useUiStore((s) => s.selectDate)
  const editTask = useUiStore((s) => s.editTask)
  const targetNote = useUiStore((s) => s.targetNote)
  const targetHabit = useUiStore((s) => s.targetHabit)
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const dialogRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useFocusTrap(dialogRef, open)
  useScrollLock(open)

  useEffect(() => {
    if (open) {
      setQ('')
      setActive(0)
      window.setTimeout(() => document.getElementById('global-search-input')?.focus(), 30)
    }
  }, [open])

  const hits = useMemo<Hit[]>(() => {
    const query = q.trim()
    if (!query) return []
    const out: Hit[] = []

    for (const t of Object.values(useTasksStore.getState().tasks)) {
      if (faIncludes(t.title, query) || faIncludes(t.description, query)) {
        out.push({ id: `t-${t.id}`, kind: 'task', title: t.title, sub: formatShort(t.date), dateKey: t.date })
      }
    }
    for (const n of useNotesStore.getState().notes) {
      if (faIncludes(n.title, query) || faIncludes(n.body, query)) {
        out.push({ id: `n-${n.id}`, kind: 'note', title: n.title || n.body.slice(0, 40) || 'یادداشت بی‌عنوان', sub: 'یادداشت' })
      }
    }
    for (const h of useHabitsStore.getState().habits) {
      if (faIncludes(h.title, query)) {
        out.push({ id: `h-${h.id}`, kind: 'habit', title: h.title, sub: 'عادت' })
      }
    }
    // date query like «۵ شهریور» (persian or latin digits, optional year)
    const m = normalizeFa(query).match(/^(\d{1,2})\s+(فروردین|اردیبهشت|خرداد|تیر|مرداد|شهریور|مهر|ابان|اذر|دی|بهمن|اسفند)(\s+\d{4})?$/)
    if (m) {
      out.unshift({
        id: `d-${query}`,
        kind: 'date',
        title: `${faNum(m[1])} ${MONTHS_FA[MONTHS_NORMALIZED.indexOf(m[2])]}${m[3] ? ` ${faNum(m[3].trim())}` : ''}`,
        sub: 'رفتن به این روز',
        dateKey: findJalaliDate(Number(m[1]), MONTHS_NORMALIZED.indexOf(m[2]) + 1),
      })
    }
    return out.slice(0, 12)
  }, [q])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSearchOpen(false)
      else if (e.key === 'ArrowDown') {
        e.preventDefault()
        setActive((a) => Math.min(a + 1, hits.length - 1))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActive((a) => Math.max(a - 1, 0))
      } else if (e.key === 'Enter') {
        choose(hits[active])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, hits, active])

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>('[data-active="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [active])

  function choose(hit: Hit | undefined) {
    if (!hit) return
    setSearchOpen(false)
    if (hit.kind === 'task') editTask(hit.id.slice(2))
    else if (hit.kind === 'note') {
      targetNote(hit.id.slice(2))
      nav('/notes')
    } else if (hit.kind === 'habit') {
      targetHabit(hit.id.slice(2))
      nav('/habits')
    }
    else if (hit.kind === 'date' && hit.dateKey) {
      selectDate(hit.dateKey)
      nav('/calendar')
    }
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[65] flex items-start justify-center px-4 pt-[12vh] animate-fade-in" dir="rtl">
      <div className="absolute inset-0 bg-black/80" onClick={() => setSearchOpen(false)} aria-hidden />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="جستجوی سراسری"
        className="relative w-full max-w-xl overflow-hidden border-3 border-line-strong bg-card shadow-pop animate-pop-in"
      >
        <div className="flex items-center gap-3 px-5">
          <IconSearch className="shrink-0 text-faint" />
          <input
            id="global-search-input"
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setActive(0)
            }}
            placeholder="جستجو در کارها، یادداشت‌ها و تاریخ‌ها…"
            className="h-16 flex-1 bg-transparent text-base font-medium text-ink placeholder:text-faint focus:outline-none"
          />
          <kbd className="bg-card-2 px-1.5 py-0.5 text-[10px] font-semibold text-faint shadow-[inset_0_-1px_0_0_var(--c-line-strong)]">Esc</kbd>
        </div>

        <div ref={listRef} className="max-h-80 overflow-y-auto px-2 pb-2" role="listbox" aria-label="نتایج جستجو">
          {q.trim() && hits.length === 0 && <p className="px-3 py-8 text-center text-sm text-faint">چیزی پیدا نشد.</p>}
          {!q.trim() && (
            <div className="px-3 py-6 text-center text-xs leading-relaxed text-faint">
              <p>کارها، یادداشت‌ها یا تاریخ‌ها را جستجو کن.</p>
              <p className="mt-1">مثلاً «۵ شهریور» یا «جلسه»</p>
            </div>
          )}
          {hits.map((h, i) => (
            <button
              key={h.id}
              role="option"
              aria-selected={i === active}
              data-active={i === active}
              onMouseEnter={() => setActive(i)}
              onClick={() => choose(h)}
              className={cn(
                'flex w-full cursor-pointer items-center gap-3  px-3.5 py-2.5 text-start',
                'transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
                i === active ? 'bg-accent-soft text-accent-strong scale-[1.01]' : 'text-ink',
              )}
            >
              <HitKindIcon kind={h.kind} />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{h.title}</span>
              {h.sub && <span className="shrink-0 text-[11px] text-faint">{h.sub}</span>}
            </button>
          ))}
        </div>

        <footer className="px-5 py-2.5 text-[10px] font-medium text-faint shadow-[inset_0_1px_0_0_var(--c-line)]">
          ↑↓ حرکت · Enter انتخاب · {faNum(hits.length)} نتیجه
        </footer>
      </div>
    </div>
  )
}

function HitKindIcon({ kind }: { kind: Hit['kind'] }) {
  const Icon = kind === 'task' ? IconCheck : kind === 'note' ? IconNote : kind === 'habit' ? IconSprout : IconCalendar
  return <Icon aria-hidden width={18} height={18} className="shrink-0" />
}

/** Finds the DateKey nearest today with the given jalali month/day. */
function findJalaliDate(jd: number, jm: number): string | undefined {
  let best: string | undefined
  for (let i = -200; i <= 200; i++) {
    const key = addDaysToKey(todayKey(), i)
    const p = getJalaliParts(key)
    if (p.jm === jm && p.jd === jd) {
      best = key
      if (i >= 0) return key
    }
  }
  return best
}
