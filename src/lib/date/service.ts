import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  eachDayOfInterval,
  endOfMonth,
  format,
  getDate,
  getISODay,
  isSameDay,
  isToday,
  parse,
  setDate,
  setMonth,
  setYear,
  startOfDay,
  startOfMonth,
  startOfWeek,
  endOfWeek,
  getYear,
  getMonth,
} from 'date-fns-jalali'
import type { DateKey, TimeString } from '@/types'
import { faNum, faNumPad } from '@/lib/fa'

/**
 * Central date boundary. The rest of the app talks to this service only and
 * never to the underlying jalali date library directly, so the adapter can be
 * replaced later without touching features.
 *
 * Canonical storage form is a **Jalali** `yyyy-MM-dd` DateKey (the adapter
 * library is jalali-native: parse/format/getters all speak Jalali). Every
 * display formatting is Persian.
 */

export const JALALI_MONTHS = [
  'فروردین', 'اردیبهشت', 'خرداد',
  'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر',
  'دی', 'بهمن', 'اسفند',
] as const

/** Ordered from شنبه (first day of Iranian week) to جمعه. */
export const JALALI_WEEKDAYS = [
  'شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه',
] as const

export const JALALI_WEEKDAYS_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'] as const

const KEY_FORMAT = 'yyyy-MM-dd'

export function today(): Date {
  return startOfDay(new Date())
}

export function todayKey(): DateKey {
  return toKey(today())
}

export function toKey(d: Date): DateKey {
  return format(d, KEY_FORMAT)
}

export function fromKey(key: DateKey): Date {
  return parse(key, KEY_FORMAT, today())
}

export function isValidKey(key: string | undefined | null): key is DateKey {
  if (!key) return false
  return /^\d{4}-\d{2}-\d{2}$/.test(key) && !Number.isNaN(fromKey(key).getTime())
}

/** شنبه ۵ شهریور ۱۴۰۵ */
export function formatFull(d: Date | DateKey): string {
  return faNum(format(asDate(d), 'EEEE d MMMM yyyy'))
}

/** ۵ شهریور ۱۴۰۵ */
export function formatDate(d: Date | DateKey): string {
  return faNum(format(asDate(d), 'd MMMM yyyy'))
}

/** ۵ شهریور */
export function formatShort(d: Date | DateKey): string {
  return faNum(format(asDate(d), 'd MMMM'))
}

export function formatDayOfMonth(d: Date | DateKey): string {
  return faNum(getDate(asDate(d)))
}

export function formatMonthYear(d: Date | DateKey): string {
  return faNum(format(asDate(d), 'MMMM yyyy'))
}

export function formatWeekday(d: Date | DateKey): string {
  return format(asDate(d), 'EEEE')
}

/** ۰..۶ with شنبه as 0 (Jalali week ordering). */
export function jalaliWeekdayIndex(d: Date | DateKey): number {
  const iso = getISODay(asDate(d)) // 1=Mon..7=Sun
  return (iso + 1) % 7
}

export interface JalaliParts {
  jy: number
  jm: number // 1..12
  jd: number // 1..31
}

export function getJalaliParts(d: Date | DateKey): JalaliParts {
  const date = asDate(d)
  return { jy: getYear(date), jm: getMonth(date) + 1, jd: getDate(date) }
}

export function addDaysToKey(key: DateKey, days: number): DateKey {
  return toKey(addDays(fromKey(key), days))
}

export function addMonthsToDate(d: Date, months: number): Date {
  return addMonths(d, months)
}

export function daysBetween(a: DateKey, b: DateKey): number {
  return differenceInCalendarDays(fromKey(b), fromKey(a))
}

export function sameDay(a: Date | DateKey, b: Date | DateKey): boolean {
  return isSameDay(asDate(a), asDate(b))
}

export function isTodayDate(d: Date | DateKey): boolean {
  return isToday(asDate(d))
}

export function monthGrid(anchor: Date): Date[] {
  // Grid always starts on شنبه of the week containing the 1st.
  const first = startOfMonth(anchor)
  const gridStart = startOfWeek(first, { weekStartsOn: 6 })
  const last = endOfMonth(anchor)
  const gridEnd = endOfWeek(last, { weekStartsOn: 6 })
  return eachDayOfInterval({ start: gridStart, end: gridEnd })
}

export function weekDays(anchor: Date): Date[] {
  const start = startOfWeek(anchor, { weekStartsOn: 6 })
  const end = endOfWeek(anchor, { weekStartsOn: 6 })
  return eachDayOfInterval({ start, end })
}

// ── time helpers ────────────────────────────────────────────────────────────

export function timeToMinutes(t: TimeString): number {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

export function minutesToTime(mins: number): TimeString {
  const clamped = Math.max(0, Math.min(24 * 60 - 1, Math.round(mins)))
  return `${String(Math.floor(clamped / 60)).padStart(2, '0')}:${String(clamped % 60).padStart(2, '0')}`
}

export function formatTime(t: TimeString): string {
  return faNum(t)
}

export function taskDurationMinutes(startTime?: TimeString, endTime?: TimeString): number | undefined {
  if (!startTime || !endTime) return undefined
  const d = timeToMinutes(endTime) - timeToMinutes(startTime)
  return d > 0 ? d : undefined
}

/** Current wall-clock minutes since midnight. */
export function nowMinutes(): number {
  const n = new Date()
  return n.getHours() * 60 + n.getMinutes()
}

export function nowTime(): TimeString {
  return `${faNumPad(new Date().getHours())}:${faNumPad(new Date().getMinutes())}`
}

export function relativeDayLabel(key: DateKey): string | null {
  const diff = daysBetween(todayKey(), key)
  if (diff === 0) return 'امروز'
  if (diff === 1) return 'فردا'
  if (diff === 2) return 'پس‌فردا'
  if (diff === -1) return 'دیروز'
  return null
}

function asDate(d: Date | DateKey): Date {
  return typeof d === 'string' ? fromKey(d) : d
}

export function sameMonth(a: Date, b: Date): boolean {
  // the Jalali month, not the Gregorian one a native Date would compare
  return getYear(a) === getYear(b) && getMonth(a) === getMonth(b)
}

/** Build a Date from Jalali parts using the adapter (jalali-aware setters). */
export function fromJalaliParts(jy: number, jm: number, jd: number): Date {
  return setDate(setMonth(setYear(today(), jy), jm - 1), jd)
}

/** Number of days in a Jalali month. */
export function daysInJalaliMonth(jy: number, jm: number): number {
  if (jm <= 6) return 31
  if (jm <= 11) return 30
  const first = fromJalaliParts(jy, 12, 1)
  const nextFirst = fromJalaliParts(jy + 1, 1, 1)
  return Math.round((nextFirst.getTime() - first.getTime()) / 86400000)
}
