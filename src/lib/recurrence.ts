import type { DateKey, JalaliWeekday, Task } from '@/types'
import { daysInJalaliMonth, getJalaliParts, jalaliWeekdayIndex } from '@/lib/date/service'

/**
 * Whether a task (or its recurrence rule) produces an occurrence on `dateKey`.
 * The rule itself stays declarative; occurrences are derived on demand so
 * future rule types only extend this function.
 */
export function occursOn(task: Task, dateKey: DateKey): boolean {
  if (task.excludedDates?.includes(dateKey)) return false
  if (task.date === dateKey) return true
  const rule = task.recurrence
  if (!rule || rule.type === 'none') return false
  // keys are zero-padded, so they sort as dates
  if (dateKey < task.date) return false

  switch (rule.type) {
    case 'daily':
      return true
    case 'weekly':
      return jalaliWeekdayIndex(dateKey) === jalaliWeekdayIndex(task.date)
    case 'weekdays':
      return (rule.weekdays ?? []).includes(jalaliWeekdayIndex(dateKey) as JalaliWeekday)
    case 'monthly': {
      // the 31st falls on the last day of a month that has no 31st
      const { jy, jm, jd } = getJalaliParts(dateKey)
      return jd === Math.min(getJalaliParts(task.date).jd, daysInJalaliMonth(jy, jm))
    }
    default:
      return false
  }
}

export const occurrenceKey = (taskId: string, dateKey: DateKey) => `${taskId}|${dateKey}`
