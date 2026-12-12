import { describe, expect, it } from 'vitest'
import { occursOn, occurrenceKey } from '@/lib/recurrence'
import type { Task } from '@/types'

// ۱۴۰۵/۰۶/۰۷ = شنبه
const BASE = '1405-06-07'

function makeTask(patch: Partial<Task>): Task {
  return {
    id: 't1',
    title: 'کار',
    date: BASE,
    priority: 'medium',
    status: 'todo',
    tags: [],
    actualDuration: 0,
    recurrence: { type: 'none' },
    createdAt: 0,
    updatedAt: 0,
    ...patch,
  }
}

describe('recurrence', () => {
  it('non-recurring task only occurs on its own date', () => {
    const t = makeTask({})
    expect(occursOn(t, '1405-06-07')).toBe(true)
    expect(occursOn(t, '1405-06-08')).toBe(false)
  })

  it('daily recurrence occurs every day after start', () => {
    const t = makeTask({ date: '1405-06-01', recurrence: { type: 'daily' } })
    expect(occursOn(t, '1405-12-29')).toBe(true)
    expect(occursOn(t, '1406-01-01')).toBe(true) // across year boundary
    expect(occursOn(t, '1405-05-31')).toBe(false) // before start
  })

  it('weekly recurrence repeats on the same weekday (شنبه-based)', () => {
    const t = makeTask({ date: BASE, recurrence: { type: 'weekly' } })
    expect(occursOn(t, '1405-06-14')).toBe(true)
    expect(occursOn(t, '1405-06-15')).toBe(false)
  })

  it('weekdays recurrence matches jalali weekday list', () => {
    const t = makeTask({
      date: BASE,
      recurrence: { type: 'weekdays', weekdays: [0, 2, 4] }, // ش، د، چ
    })
    expect(occursOn(t, '1405-06-14')).toBe(true) // شنبه
    expect(occursOn(t, '1405-06-16')).toBe(true) // دوشنبه
    expect(occursOn(t, '1405-06-18')).toBe(true) // چهارشنبه
    expect(occursOn(t, '1405-06-15')).toBe(false) // یکشنبه
  })

  it('monthly recurrence matches the same jalali day of month', () => {
    const t = makeTask({ date: '1405-01-01', recurrence: { type: 'monthly' } })
    expect(occursOn(t, '1405-02-01')).toBe(true)
    expect(occursOn(t, '1405-02-02')).toBe(false)
    expect(occursOn(t, '1406-10-01')).toBe(true) // across year boundary
    expect(occursOn(t, '1404-12-01')).toBe(false) // before start
  })

  it('occurrenceKey is stable', () => {
    expect(occurrenceKey('a', '1405-06-07')).toBe('a|1405-06-07')
  })
})
