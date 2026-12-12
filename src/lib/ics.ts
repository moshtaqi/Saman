import type { JalaliWeekday, RecurrenceRule, Task, TaskInput } from '@/types'
import { fromKey, minutesToTime, toKey } from '@/lib/date/service'

const WEEKDAY_TO_ICS: Record<JalaliWeekday, string> = { 0: 'SA', 1: 'SU', 2: 'MO', 3: 'TU', 4: 'WE', 5: 'TH', 6: 'FR' }
const ICS_TO_WEEKDAY = Object.fromEntries(Object.entries(WEEKDAY_TO_ICS).map(([day, value]) => [value, Number(day)])) as Record<string, JalaliWeekday>

function pad(value: number) { return String(value).padStart(2, '0') }
function gregorianDate(date: Date) { return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` }
function escapeText(value: string) { return value.replaceAll('\\', '\\\\').replaceAll('\n', '\\n').replaceAll(',', '\\,').replaceAll(';', '\\;') }
function unescapeText(value: string) { return value.replace(/\\n/gi, '\n').replace(/\\([\\,;])/g, '$1') }

function recurrenceLine(rule: RecurrenceRule): string | undefined {
  if (rule.type === 'daily') return 'RRULE:FREQ=DAILY'
  if (rule.type === 'weekly') return 'RRULE:FREQ=WEEKLY'
  if (rule.type === 'monthly') return 'RRULE:FREQ=MONTHLY'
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
      const start = task.startTime.replace(':', '')
      lines.push(`DTSTART;TZID=Asia/Tehran:${dateValue}T${start}00`)
      if (task.endTime) lines.push(`DTEND;TZID=Asia/Tehran:${dateValue}T${task.endTime.replace(':', '')}00`)
    } else {
      lines.push(`DTSTART;VALUE=DATE:${dateValue}`)
    }
    const recurrence = recurrenceLine(task.recurrence)
    if (recurrence) lines.push(recurrence)
    if (task.excludedDates?.length) {
      const values = task.excludedDates.map((key) => gregorianDate(fromKey(key)))
      lines.push(`EXDATE;VALUE=DATE:${values.join(',')}`)
    }
    lines.push('END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  return `${lines.join('\r\n')}\r\n`
}

function parseGregorian(value: string): Date | null {
  const match = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/)
  if (!match) return null
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4] ?? 0), Number(match[5] ?? 0))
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
  const tasks: TaskInput[] = []
  for (const block of blocks.slice(0, 5000)) {
    const fields = new Map<string, string>()
    for (const line of block.split(/\r?\n/)) {
      const colon = line.indexOf(':')
      if (colon < 0) continue
      fields.set(line.slice(0, colon).split(';')[0].toUpperCase(), line.slice(colon + 1))
    }
    const start = parseGregorian(fields.get('DTSTART') ?? '')
    const title = unescapeText(fields.get('SUMMARY') ?? '').trim()
    if (!start || !title) continue
    const end = parseGregorian(fields.get('DTEND') ?? '')
    const hasTime = /T\d{4}/.test(fields.get('DTSTART') ?? '')
    const exclusions = (fields.get('EXDATE') ?? '').split(',').map(parseGregorian).filter((date): date is Date => Boolean(date)).map(toKey)
    tasks.push({
      title,
      description: fields.get('DESCRIPTION') ? unescapeText(fields.get('DESCRIPTION') ?? '') : undefined,
      date: toKey(start),
      startTime: hasTime ? minutesToTime(start.getHours() * 60 + start.getMinutes()) : undefined,
      endTime: end && hasTime ? minutesToTime(end.getHours() * 60 + end.getMinutes()) : undefined,
      recurrence: parseRecurrence(fields.get('RRULE')),
      excludedDates: exclusions,
      priority: 'medium',
      tags: [],
    })
  }
  return tasks
}
