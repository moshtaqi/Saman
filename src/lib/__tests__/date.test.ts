import { describe, expect, it } from 'vitest'
import {
  fromKey,
  toKey,
  formatFull,
  formatShort,
  formatDate,
  formatMonthYear,
  formatDayOfMonth,
  getJalaliParts,
  addDaysToKey,
  jalaliWeekdayIndex,
  minutesToTime,
  timeToMinutes,
  taskDurationMinutes,
  monthGrid,
  weekDays,
  daysInJalaliMonth,
  fromJalaliParts,
} from '@/lib/date/service'

describe('Jalali date service', () => {
  it('parses and formats Jalali keys correctly', () => {
    // ۱ فروردین ۱۴۰۵ = ۲۱ مارس ۲۰۲۶، شنبه
    expect(getJalaliParts(fromKey('1405-01-01'))).toEqual({ jy: 1405, jm: 1, jd: 1 })
    expect(toKey(fromJalaliParts(1405, 1, 1))).toBe('1405-01-01')
    const s = formatFull('1405-01-01')
    expect(s).toContain('شنبه')
    expect(s).toContain('فروردین')
    // the formatters are the app's display boundary, so they emit Persian
    // digits; they used to leak the library's Latin ones into the calendar
    // heading, the planner range, the overdue band and eleven other places
    expect(s).toMatch(/۱۴۰۵/)
    expect(s).not.toMatch(/[0-9]/)
    expect(formatShort('1405-06-05')).toContain('شهریور')
  })

  it('never emits Latin digits from any display formatter', () => {
    const latin = /[0-9]/
    expect(formatFull('1405-06-05')).not.toMatch(latin)
    expect(formatDate('1405-06-05')).not.toMatch(latin)
    expect(formatShort('1405-06-05')).not.toMatch(latin)
    expect(formatMonthYear('1405-06-05')).not.toMatch(latin)
    expect(formatDayOfMonth('1405-06-05')).not.toMatch(latin)
  })

  it('handles month boundaries and leap years via addDaysToKey', () => {
    // اسفند ۱۴۰۳ کبیسه است (۳۰ روز)
    expect(daysInJalaliMonth(1403, 12)).toBe(30)
    expect(daysInJalaliMonth(1404, 12)).toBe(29)
    expect(addDaysToKey('1404-12-29', 1)).toBe('1405-01-01') // year boundary
    expect(addDaysToKey('1403-12-30', 1)).toBe('1404-01-01') // after leap day
    expect(addDaysToKey('1405-04-31', 1)).toBe('1405-05-01') // 31-day month
  })

  it('jalaliWeekdayIndex maps شنبه→0 … جمعه→6', () => {
    expect(jalaliWeekdayIndex('1405-01-01')).toBe(0) // Nowruz 1405 = Saturday
    expect(jalaliWeekdayIndex('1405-01-07')).toBe(6) // Friday
  })

  it('monthGrid always starts on شنبه and covers the whole month', () => {
    const grid = monthGrid(fromKey('1405-06-10'))
    expect(grid.length % 7).toBe(0)
    expect(jalaliWeekdayIndex(toKey(grid[0]))).toBe(0)
    expect(grid.some((d) => getJalaliParts(d).jd === 1 && getJalaliParts(d).jm === 6)).toBe(true)
  })

  it('weekDays returns exactly 7 days starting شنبه', () => {
    const days = weekDays(fromKey('1405-06-03'))
    expect(days).toHaveLength(7)
    expect(jalaliWeekdayIndex(toKey(days[0]))).toBe(0)
  })

  it('time helpers round-trip', () => {
    expect(timeToMinutes('09:30')).toBe(570)
    expect(minutesToTime(570)).toBe('09:30')
    expect(minutesToTime(-10)).toBe('00:00')
    expect(minutesToTime(1500)).toBe('23:59')
    expect(taskDurationMinutes('10:00', '12:30')).toBe(150)
    expect(taskDurationMinutes(undefined, '12:30')).toBeUndefined()
    expect(taskDurationMinutes('14:00', '13:00')).toBeUndefined() // invalid range
  })
})
