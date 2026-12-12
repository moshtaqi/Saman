import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useEffect, useState, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { faNum } from '@/lib/fa'
import { TitleBar } from './TitleBar'
import { todayKey } from '@/lib/date/service'
import { useTasksStore } from '@/stores/tasks'
import { occurrencesForDate } from '@/lib/selectors'
import { isTaskDone } from '@/lib/stats'
import {
  IconCalendar,
  IconChart,
  IconHome,
  IconList,
  IconMore,
  IconNote,
  IconSettings,
  IconSprout,
  IconTarget,
} from '@/components/icons'

interface NavItem {
  to: string
  label: string
  icon: typeof IconHome
  primary?: boolean
}

const NAV: NavItem[] = [
  { to: '/', label: 'خانه', icon: IconHome, primary: true },
  { to: '/calendar', label: 'تقویم', icon: IconCalendar, primary: true },
  { to: '/planner', label: 'برنامه‌ها', icon: IconList, primary: true },
  { to: '/focus', label: 'تمرکز', icon: IconTarget, primary: true },
  { to: '/habits', label: 'عادت‌ها', icon: IconSprout },
  { to: '/stats', label: 'آمار', icon: IconChart },
  { to: '/notes', label: 'یادداشت‌ها', icon: IconNote, primary: true },
  { to: '/settings', label: 'تنظیمات', icon: IconSettings },
]

const BOTTOM_NAV = NAV.filter((item) => item.primary)
/**
 * Below `md` the sidebar is hidden and only the primary items get a tab, which
 * left «عادت‌ها», «آمار» and «تنظیمات» with no visible way in at all. The window
 * can be dragged down to 420px wide, so this was reachable on the desktop build
 * too — a user who narrowed the window lost Settings until they widened it back.
 * These live behind a «بیشتر» tab, the same overflow convention every mobile
 * tab bar uses once it runs past five destinations.
 */
const OVERFLOW_NAV = NAV.filter((item) => !item.primary)

function Mark() {
  return (
    <svg width="42" height="52" viewBox="0 0 42 52" fill="none" aria-hidden>
      <path d="M21 2C12.2 13.4 4 23.5 4 34a17 17 0 0 0 34 0C38 23.5 29.8 13.4 21 2Z" fill="currentColor" />
      <path d="M21 16c-4.8 7-8 12-8 17.5a8 8 0 0 0 16 0c0-5.5-3.2-10.5-8-17.5Z" fill="#090909" />
    </svg>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const tasks = useTasksStore((s) => s.tasks)
  const doneOccurrences = useTasksStore((s) => s.doneOccurrences)
  const navigate = useNavigate()
  const [moreOpen, setMoreOpen] = useState(false)
  const { pathname } = useLocation()
  const today = todayKey()
  const todays = occurrencesForDate(Object.values(tasks), today)
  const done = todays.filter((task) => isTaskDone(task, today, doneOccurrences)).length

  // the sheet is a navigation affordance, not a place to stay
  useEffect(() => setMoreOpen(false), [pathname])
  useEffect(() => {
    if (!moreOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMoreOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [moreOpen])

  const inOverflow = OVERFLOW_NAV.some((item) => item.to === pathname)

  return (
    <div className="flex h-dvh flex-col bg-app">
      <TitleBar />

      <div className="flex min-h-0 flex-1 md:flex-row">
        <aside className="desktop-sidebar app-chrome order-first hidden h-full shrink-0 flex-col border-s-2 border-line-strong bg-[#090909] md:flex">
          <div className="flex min-h-[116px] items-center justify-between border-b-2 border-line-strong px-5">
            <div>
              <p className="text-[2rem] font-black leading-none tracking-[-0.06em]">سامان</p>
              <p className="mt-2 text-[10px] font-bold text-faint">دفتر عملیات روزانه</p>
            </div>
            <span className="text-accent"><Mark /></span>
          </div>

          <nav aria-label="ناوبری اصلی" className="flex flex-1 flex-col gap-2 overflow-y-auto px-4 py-5">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) => cn(
                  'group flex min-h-12 items-center gap-3 border-2 px-3 text-sm font-black transition-[transform,background-color,color] duration-150',
                  isActive
                    ? 'translate-x-[-4px] border-black bg-accent text-accent-ink shadow-[5px_5px_0_#f4f0e6] motion-safe:[animation:slam-in_0.2s_var(--ease-thud)]'
                    : 'border-transparent text-ink-2 hover:border-line-strong hover:text-ink',
                )}
              >
                <item.icon width={21} height={21} className="shrink-0" />
                <span className="flex-1">{item.label}</span>
                </NavLink>
            ))}
          </nav>

          <button
            onClick={() => navigate('/planner')}
            className="mx-4 mb-4 border-2 border-line-strong p-3 text-start transition-colors hover:bg-accent hover:text-accent-ink"
          >
            <div className="mb-2 flex items-center justify-between text-[11px] font-black">
              <span>وضعیت امروز</span>
              <span className="tabular-nums">{faNum(done)} / {faNum(todays.length)}</span>
            </div>
            {/* the name has to contain what the control visibly reads (WCAG 2.5.3),
                so the destination is added to that text rather than replacing it */}
            <span className="sr-only">کار انجام شده — رفتن به برنامه‌ها</span>
            <div className="h-2 border border-current p-px">
              <div className="h-full bg-current transition-[width] duration-500" style={{ width: `${todays.length ? (done / todays.length) * 100 : 0}%` }} />
            </div>
          </button>

        </aside>

        {/* the only scroll container in the app: the page scrolls inside the
            shell rather than the document, so switching routes cannot make a
            document scrollbar appear and shove the layout sideways */}
        <main className="route-stage min-w-0 flex-1 overflow-y-auto">
          {children}
        </main>
      </div>

      {moreOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            aria-label="بستن فهرست"
            onClick={() => setMoreOpen(false)}
            className="absolute inset-0 h-full w-full cursor-default bg-black/75"
          />
          <div
            role="menu"
            aria-label="بخش‌های دیگر"
            className="absolute inset-x-0 bottom-[74px] mx-3 border-2 border-line-strong bg-card p-2 shadow-[8px_8px_0_#000] animate-slide-up"
          >
            {OVERFLOW_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                role="menuitem"
                className={({ isActive }) => cn(
                  'flex min-h-12 items-center gap-3 border-2 px-3 text-sm font-black',
                  isActive ? 'border-black bg-accent text-accent-ink' : 'border-transparent text-ink-2',
                )}
              >
                <item.icon width={20} height={20} className="shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </div>
        </div>
      )}

      <nav aria-label="ناوبری اصلی" className="app-chrome fixed inset-x-0 bottom-0 z-50 grid grid-cols-6 border-t-2 border-line-strong bg-[#090909] p-1.5 md:hidden">
        {BOTTOM_NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) => cn(
              'flex min-h-[58px] flex-col items-center justify-center gap-1 border-2 px-0.5 text-center text-[10px] font-black leading-tight',
              isActive ? 'border-black bg-accent text-accent-ink' : 'border-transparent text-faint',
            )}
          >
            <item.icon width={20} height={20} className="shrink-0" />
            <span className="w-full truncate">{item.label}</span>
          </NavLink>
        ))}
        <button
          onClick={() => setMoreOpen((v) => !v)}
          aria-expanded={moreOpen}
          aria-haspopup="menu"
          className={cn(
            'flex min-h-[58px] flex-col items-center justify-center gap-1 border-2 px-0.5 text-center text-[10px] font-black leading-tight',
            moreOpen || inOverflow ? 'border-black bg-accent text-accent-ink' : 'border-transparent text-faint',
          )}
        >
          <IconMore width={20} height={20} className="shrink-0" />
          <span className="w-full truncate">بیشتر</span>
        </button>
      </nav>
    </div>
  )
}
