import type { Occasion } from '@/types'
import { getJalaliParts, jalaliWeekdayIndex } from '@/lib/date/service'
import { SOLAR_OCCASIONS } from './data'

/**
 * Holiday provider boundary. Swap the local bundled provider with a remote
 * API-backed one later without touching the app.
 */
export interface HolidayProvider {
  readonly name: string
  getOccasions(dateKey: string): Occasion[]
}

class LocalHolidayProvider implements HolidayProvider {
  readonly name = 'bundled'

  private byMonthDay: Map<string, Occasion[]>
  private cache = new Map<string, Occasion[]>()

  constructor() {
    this.byMonthDay = new Map()
    for (const [jm, jd, title, kind, isHoliday] of SOLAR_OCCASIONS) {
      const key = `${jm}-${jd}`
      const list = this.byMonthDay.get(key) ?? []
      list.push({ title, kind, isHoliday })
      this.byMonthDay.set(key, list)
    }
  }

  getOccasions(dateKey: string): Occasion[] {
    const cached = this.cache.get(dateKey)
    if (cached) return cached
    const { jm, jd } = getJalaliParts(dateKey)
    let occasions = this.byMonthDay.get(`${jm}-${jd}`) ?? []
    occasions = occasions.slice()
    this.cache.set(dateKey, occasions)
    return occasions
  }
}

export const holidayProvider: HolidayProvider = new LocalHolidayProvider()

export function getBundledOccasions(dateKey: string): Occasion[] {
  return holidayProvider.getOccasions(dateKey)
}

export function isWeeklyHoliday(dateKey: string): boolean {
  return jalaliWeekdayIndex(dateKey) === 6
}

export function isHolidayDate(dateKey: string): boolean {
  return isWeeklyHoliday(dateKey) || holidayProvider.getOccasions(dateKey).some((o) => o.isHoliday)
}
