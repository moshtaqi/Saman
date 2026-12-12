import { describe, expect, it } from 'vitest'
import { exportTasksToIcs, importTasksFromIcs } from '@/lib/ics'
import type { Task } from '@/types'

const task: Task = {
  id: 'task-1',
  title: 'جلسه برنامه‌ریزی',
  description: 'مرور هفته',
  date: '1405-06-06',
  startTime: '09:30',
  endTime: '10:15',
  priority: 'medium',
  status: 'todo',
  tags: [],
  actualDuration: 0,
  recurrence: { type: 'weekdays', weekdays: [0, 2] },
  excludedDates: ['1405-06-13'],
  createdAt: 1,
  updatedAt: 1,
}

describe('iCalendar interchange', () => {
  it('exports Persian tasks using Gregorian ICS dates and wall-clock time', () => {
    const output = exportTasksToIcs([task])
    expect(output).toContain('BEGIN:VEVENT')
    expect(output).toContain('DTSTART:20260828T093000')
    expect(output).toContain('EXDATE:20260904T093000')
    expect(output).toContain('RRULE:FREQ=WEEKLY;BYDAY=SA,MO')
    expect(output).toContain('SUMMARY:جلسه برنامه‌ریزی')
  })

  it('imports an ICS event back into a Jalali-keyed task', () => {
    const imported = importTasksFromIcs(exportTasksToIcs([task]))
    expect(imported).toHaveLength(1)
    expect(imported[0].title).toBe(task.title)
    expect(imported[0].date).toBe(task.date)
    expect(imported[0].startTime).toBe('09:30')
    expect(imported[0].recurrence).toEqual(task.recurrence)
  })
})
