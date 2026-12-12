import { useEffect, useRef, useState } from 'react'
import { IconButton, useFocusTrap, useScrollLock } from '@/components/ui/primitives'
import { MonthCalendar } from './MonthCalendar'
import { DayDetailsPanel } from './DayDetailsPanel'
import { addMonthsToDate, formatMonthYear, fromKey, sameMonth, todayKey } from '@/lib/date/service'
import { useUiStore } from '@/stores/ui'
import { IconChevronLeft, IconChevronRight, IconX } from '@/components/icons'

export function CalendarPage() {
  const anchorMs = useUiStore((s) => s.calendarAnchorMs)
  const setAnchor = useUiStore((s) => s.setCalendarAnchor)
  const selected = useUiStore((s) => s.selectedDateKey)
  const selectDate = useUiStore((s) => s.selectDate)
  const [sheetOpen, setSheetOpen] = useState(false)
  const sheetRef = useRef<HTMLDivElement>(null)
  useFocusTrap(sheetRef, sheetOpen)
  useScrollLock(sheetOpen)

  useEffect(() => {
    if (!sheetOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSheetOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    const timer = window.setTimeout(() => sheetRef.current?.querySelector<HTMLElement>('button')?.focus(), 30)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.clearTimeout(timer)
    }
  }, [sheetOpen])

  // open the mobile details sheet whenever selection changes on small screens
  const prevSelected = useRef(selected)
  useEffect(() => {
    if (window.matchMedia('(max-width: 1023px)').matches && prevSelected.current !== selected) {
      setSheetOpen(true)
    }
    prevSelected.current = selected
  }, [selected])

  const anchorDate = sameMonth(fromKey(selected), new Date(anchorMs)) ? fromKey(selected) : new Date(anchorMs)

  function nav(months: number) {
    // step from the month actually on screen — selecting a date in another month
    // used to leave the arrows walking from a stale anchor
    setAnchor(addMonthsToDate(anchorDate, months).getTime())
  }

  return (
    <div className="neo-page flex h-full max-w-6xl flex-col">
      <header className="mb-5 flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold md:text-2xl">تقویم</h1>
          <p className="mt-1 text-sm text-faint">{formatMonthYear(anchorDate)}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <IconButton label="ماه قبل" onClick={() => nav(-1)} className="border-line-strong bg-card">
            <IconChevronRight width={17} height={17} />
          </IconButton>
          <button
            onClick={() => {
              setAnchor(Date.now())
              selectDate(todayKey())
            }}
            className="cursor-pointer border-2 border-accent bg-accent px-4 py-1.5 text-xs font-black text-accent-ink shadow-[4px_4px_0_#000]"
          >
            امروز
          </button>
          <IconButton label="ماه بعد" onClick={() => nav(1)} className="border-line-strong bg-card">
            <IconChevronLeft width={17} height={17} />
          </IconButton>
        </div>
      </header>

      <div className="grid gap-5 lg:min-h-0 lg:flex-1 lg:grid-cols-[1fr_360px]">
        <section aria-label="تقویم" className="flex min-h-0 flex-col bg-card/60 p-3 shadow-card sm:p-4">
          {/* the month fills the frame; a five- or six-week month and a wider
              window change the cell size, never the calendar's height */}
          <div className="min-h-0 flex-1">
            <MonthCalendar anchor={anchorDate} />
          </div>
          <p className="mt-3 flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 text-[10px] font-medium text-faint">
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 bg-accent" /> امروز
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 bg-holiday-ink/60" /> تعطیل رسمی یا جمعه
            </span>
            <span>برای دیدن جزئیات، روی یک روز بزنید</span>
          </p>
        </section>

        {/* Desktop details panel */}
        <aside aria-label="جزئیات روز" className="hidden min-h-0 lg:block">
          {/* a fixed frame that scrolls inside itself: selecting a day with more
              occasions fills this panel, it does not resize the month grid */}
          <div className="thin-scroll h-full overflow-y-auto bg-card p-5 shadow-card">
            <DayDetailsPanel dateKey={selected} />
          </div>
        </aside>
      </div>

      {/* Mobile bottom sheet */}
      {sheetOpen && (
        <div className="fixed inset-0 z-50 animate-fade-in lg:hidden" dir="rtl">
          <div className="absolute inset-0 bg-black/80" onClick={() => setSheetOpen(false)} aria-hidden />
          <div
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-label="جزئیات روز"
            className="thin-scroll absolute inset-x-0 bottom-0 max-h-[88dvh] overflow-y-auto border-t-3 border-line-strong bg-card px-6 pb-10 pt-7 shadow-pop animate-slide-up"
          >
            <div className="absolute inset-x-0 top-2 flex justify-center" aria-hidden>
              <span className="h-1 w-16 bg-line-strong" />
            </div>
            <div className="mb-3 flex justify-end">
              <IconButton label="بستن" onClick={() => setSheetOpen(false)}>
                <IconX width={17} height={17} />
              </IconButton>
            </div>
            <DayDetailsPanel dateKey={selected} />
          </div>
        </div>
      )}
    </div>
  )
}
