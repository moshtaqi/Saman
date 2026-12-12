import type { DateKey, JalaliWeekday, RecurrenceRule, Task, TaskInput } from '@/types'
import { daysInJalaliMonth, fromJalaliParts, fromKey, getJalaliParts, minutesToTime, toKey } from '@/lib/date/service'

const WEEKDAY_TO_ICS: Record<JalaliWeekday, string> = { 0: 'SA', 1: 'SU', 2: 'MO', 3: 'TU', 4: 'WE', 5: 'TH', 6: 'FR' }
const ICS_TO_WEEKDAY = Object.fromEntries(Object.entries(WEEKDAY_TO_ICS).map(([day, value]) => [value, Number(day)])) as Record<string, JalaliWeekday>

function pad(value: number) { return String(value).padStart(2, '0') }
function gregorianDate(date: Date) { return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` }
function clock(time: string) { return `${time.replace(':', '')}00` }
function escapeText(value: string) { return value.replaceAll('\\', '\\\\').replaceAll('\n', '\\n').replaceAll(',', '\\,').replaceAll(';', '\\;') }
function unescapeText(value: string) { return value.replace(/\\n/gi, '\n').replace(/\\([\\,;])/g, '$1') }

/** How far ahead a monthly task is written out; see `monthlyDates`. */
const MONTHLY_AHEAD = 24

/**
 * A Jalali month and a Gregorian one start on different days, so FREQ=MONTHLY
 * would drift away from «هر ماه» after the first repeat. The dates are listed
 * one by one instead, with the rule kept in a private field for re-import.
 */
function monthlyDates(task: Task): DateKey[] {
  const start = getJalaliParts(task.date)
  return Array.from({ length: MONTHLY_AHEAD }, (_, i) => {
    const month = start.jm + i
    const jy = start.jy + Math.floor(month / 12)
    const jm = (month % 12) + 1
    return toKey(fromJalaliParts(jy, jm, Math.min(start.jd, daysInJalaliMonth(jy, jm))))
  })
}

function recurrenceLine(rule: RecurrenceRule): string | undefined {
  if (rule.type === 'daily') return 'RRULE:FREQ=DAILY'
  if (rule.type === 'weekly') return 'RRULE:FREQ=WEEKLY'
  if (rule.type === 'weekdays' && rule.weekdays?.length) return `RRULE:FREQ=WEEKLY;BYDAY=${rule.weekdays.map((day) => WEEKDAY_TO_ICS[day]).join(',')}`
  return undefined
}

export function exportTasksToIcs(tasks: Task[]): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Saman Persian Planner//FA',
    'CALSCALE:GREGORIAN',
    'X-WR-CALNAME:سامان',
  ]
  for (const task of tasks) {
    const date = fromKey(task.date)
    const dateValue = gregorianDate(date)
    lines.push('BEGIN:VEVENT', `UID:${task.id}@saman.local`, `DTSTAMP:${gregorianDate(new Date())}T000000Z`, `SUMMARY:${escapeText(task.title)}`)
    if (task.description) lines.push(`DESCRIPTION:${escapeText(task.description)}`)
    if (task.startTime) {
      // a planner time is a wall-clock time: no zone, so it stays 09:00 wherever it is opened
      lines.push(`DTSTART:${dateValue}T${clock(task.startTime)}`)
      if (task.endTime) lines.push(`DTEND:${dateValue}T${clock(task.endTime)}`)
    } else {
      lines.push(`DTSTART;VALUE=DATE:${dateValue}`)
    }
    const recurrence = recurrenceLine(task.recurrence)
    if (recurrence) lines.push(recurrence)
    // exceptions have to be written in the same form as DTSTART or they match nothing
    const dateList = (name: string, keys: DateKey[]) =>
      task.startTime
        ? `${name}:${keys.map((key) => `${gregorianDate(fromKey(key))}T${clock(task.startTime!)}`).join(',')}`
        : `${name};VALUE=DATE:${keys.map((key) => gregorianDate(fromKey(key))).join(',')}`
    if (task.recurrence.type === 'monthly') lines.push('X-SAMAN-REPEAT:MONTHLY', dateList('RDATE', monthlyDates(task)))
    if (task.excludedDates?.length) lines.push(dateList('EXDATE', task.excludedDates))
    lines.push('END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  return `${lines.join('\r\n')}\r\n`
}

interface Field { value: string; zone?: string }

/** Wall-clock time in `zone` as the moment it names, or null for an unknown zone. */
function inZone(wall: number, zone: string): Date | null {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: zone, hourCycle: 'h23', calendar: 'gregory', numberingSystem: 'latn',
      year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
    })
    const offsetAt = (moment: number) => {
      const p = Object.fromEntries(parts.formatToParts(moment).map((part) => [part.type, Number(part.value)]))
      return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - moment
    }
    // the second pass settles times next to a clock change
    const guess = wall - offsetAt(wall)
    return new Date(wall - offsetAt(guess))
  } catch {
    return null
  }
}

function parseGregorian({ value, zone }: Field): Date | null {
  const match = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(?:\d{2})?(Z)?)?/)
  if (!match) return null
  const [year, month, day, hour, minute] = [match[1], match[2], match[3], match[4] ?? 0, match[5] ?? 0].map(Number)
  const wall = Date.UTC(year, month - 1, day, hour, minute)
  const local = new Date(year, month - 1, day, hour, minute)
  const date = match[6] ? new Date(wall) : match[4] && zone ? inZone(wall, zone) ?? local : local
  return Number.isNaN(date.getTime()) ? null : date
}

function parseRecurrence(value?: string): RecurrenceRule {
  if (!value) return { type: 'none' }
  if (/FREQ=DAILY/i.test(value)) return { type: 'daily' }
  if (/FREQ=MONTHLY/i.test(value)) return { type: 'monthly' }
  const byDay = value.match(/BYDAY=([^;]+)/i)?.[1]
  if (byDay) {
    const weekdays = byDay.split(',').map((item) => ICS_TO_WEEKDAY[item]).filter((item): item is JalaliWeekday => item !== undefined)
    if (weekdays.length) return { type: 'weekdays', weekdays }
  }
  if (/FREQ=WEEKLY/i.test(value)) return { type: 'weekly' }
  return { type: 'none' }
}

export function importTasksFromIcs(raw: string): TaskInput[] {
  if (raw.length > 5 * 1024 * 1024) throw new Error('فایل تقویم بیش از حد بزرگ است.')
  const unfolded = raw.replace(/\r?\n[ \t]/g, '')
  const blocks = unfolded.match(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g) ?? []
  const ownFile = unfolded.includes('PRODID:-//Saman Persian Planner//')
  const text = (field?: Field) => unescapeText(field?.value ?? '')
  const tasks: TaskInput[] = []
  for (const block of blocks.slice(0, 5000)) {
    const fields = new Map<string, Field>()
    const excluded: Field[] = []
    for (const line of block.split(/\r?\n/)) {
      const colon = line.indexOf(':')
      if (colon < 0) continue
      const [name, ...params] = line.slice(0, colon).split(';')
      const zone = params.find((param) => /^TZID=/i.test(param))?.slice(5).replaceAll('"', '')
      // earlier versions of Saman labelled local times as Tehran time
      const field = { value: line.slice(colon + 1), zone: ownFile ? undefined : zone }
      if (name.toUpperCase() === 'EXDATE') excluded.push(...field.value.split(',').map((value) => ({ ...field, value })))
      else fields.set(name.toUpperCase(), field)
    }
    const start = parseGregorian(fields.get('DTSTART') ?? { value: '' })
    const title = text(fields.get('SUMMARY')).trim()
    if (!start || !title) continue
    const end = parseGregorian(fields.get('DTEND') ?? { value: '' })
    const hasTime = /T\d{4}/.test(fields.get('DTSTART')!.value)
    const exclusions = excluded.map(parseGregorian).filter((date): date is Date => Boolean(date)).map(toKey)
    tasks.push({
      title,
      description: text(fields.get('DESCRIPTION')) || undefined,
      date: toKey(start),
      startTime: hasTime ? minutesToTime(start.getHours() * 60 + start.getMinutes()) : undefined,
      endTime: end && hasTime ? minutesToTime(end.getHours() * 60 + end.getMinutes()) : undefined,
      recurrence: fields.has('X-SAMAN-REPEAT') ? { type: 'monthly' } : parseRecurrence(fields.get('RRULE')?.value),
      excludedDates: exclusions,
      priority: 'medium',
      tags: [],
    })
  }
  return tasks
}
