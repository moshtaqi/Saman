import { create } from 'zustand'
import type { CalendarYearData, CustomOccasion, DateKey, Occasion } from '@/types'
import { getJalaliParts } from '@/lib/date/service'
import { getBundledOccasions } from '@/lib/holidays/provider'

export type CalendarLoadStatus = 'idle' | 'loading' | 'updating' | 'ready' | 'error'

interface CalendarState {
  years: Record<number, CalendarYearData>
  statusByYear: Record<number, CalendarLoadStatus>
  errorsByYear: Record<number, string | undefined>
  initializeYear: (year: number) => Promise<void>
  refreshYear: (year: number) => Promise<boolean>
}

const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000

export const useCalendarStore = create<CalendarState>((set, get) => ({
  years: {},
  statusByYear: {},
  errorsByYear: {},

  initializeYear: async (year) => {
    const api = window.desktop?.calendar
    if (!api || get().statusByYear[year] === 'loading' || get().statusByYear[year] === 'updating') return

    const existing = get().years[year]
    if (existing) {
      if (Date.now() - existing.fetchedAt > THIRTY_DAYS) void get().refreshYear(year)
      return
    }

    set((state) => ({
      statusByYear: { ...state.statusByYear, [year]: 'loading' },
      errorsByYear: { ...state.errorsByYear, [year]: undefined },
    }))

    try {
      const cached = await api.getCachedYear(year)
      if (cached) {
        set((state) => ({
          years: { ...state.years, [year]: cached },
          statusByYear: { ...state.statusByYear, [year]: 'ready' },
        }))
      } else {
        set((state) => ({ statusByYear: { ...state.statusByYear, [year]: 'idle' } }))
      }

      if (!cached || Date.now() - cached.fetchedAt > THIRTY_DAYS) await get().refreshYear(year)
    } catch {
      set((state) => ({
        statusByYear: { ...state.statusByYear, [year]: 'error' },
        errorsByYear: {
          ...state.errorsByYear,
          [year]: 'تقویم آفلاین فعال است. برای دریافت مناسبت‌های تازه دوباره تلاش کنید.',
        },
      }))
    }
  },

  refreshYear: async (year) => {
    const api = window.desktop?.calendar
    if (!api) {
      set((state) => ({
        statusByYear: { ...state.statusByYear, [year]: 'error' },
        errorsByYear: { ...state.errorsByYear, [year]: 'به‌روزرسانی در نسخهٔ ویندوز در دسترس است.' },
      }))
      return false
    }

    set((state) => ({
      statusByYear: { ...state.statusByYear, [year]: 'updating' },
      errorsByYear: { ...state.errorsByYear, [year]: undefined },
    }))

    try {
      const data = await api.refreshYear(year)
      set((state) => ({
        years: { ...state.years, [year]: data },
        statusByYear: { ...state.statusByYear, [year]: 'ready' },
        errorsByYear: { ...state.errorsByYear, [year]: undefined },
      }))
      return true
    } catch (error) {
      const message = error instanceof Error && error.message.includes('تقویم')
        ? error.message.replace(/^Error invoking remote method '[^']+': Error: /, '')
        : 'به‌روزرسانی تقویم انجام نشد؛ اتصال اینترنت را بررسی و دوباره تلاش کنید.'
      set((state) => ({
        statusByYear: { ...state.statusByYear, [year]: 'error' },
        errorsByYear: { ...state.errorsByYear, [year]: message },
      }))
      return false
    }
  },
}))

export function occasionsForDate(years: Record<number, CalendarYearData>, dateKey: DateKey, custom: CustomOccasion[] = []): Occasion[] {
  const year = getJalaliParts(dateKey).jy
  const downloaded = years[year]
  const source = downloaded ? downloaded.events[dateKey] ?? [] : getBundledOccasions(dateKey)
  const overrides = custom.filter((item) => item.date === dateKey).map(({ title, kind, isHoliday }) => ({ title, kind, isHoliday }))
  return [...source, ...overrides]
}

export function desktopCalendarUpdatesAvailable(): boolean {
  return Boolean(window.desktop?.calendar)
}
