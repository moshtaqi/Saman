import { describe, expect, it } from 'vitest'
import { sanitizeDoneOccurrences, sanitizeHabits, sanitizeTasks } from '@/lib/sanitize'

describe('sanitizeHabits', () => {
  it('gives a habit with no frequency a usable one instead of letting it throw', () => {
    // this exact shape unmounted the entire app on /habits, on every launch
    const [habit] = sanitizeHabits([{ id: 'h1', title: 'ورزش', completions: ['1405-06-10'] }])
    expect(habit.frequency).toEqual({ type: 'daily' })
    expect(habit.completions).toEqual(['1405-06-10'])
  })

  it('keeps a valid weekdays frequency and drops impossible weekday numbers', () => {
    const [habit] = sanitizeHabits([
      { id: 'h1', title: 'مطالعه', frequency: { type: 'weekdays', weekdays: [0, 3, 9, 'x'] }, completions: [] },
    ])
    expect(habit.frequency).toEqual({ type: 'weekdays', weekdays: [0, 3] })
  })

  it('falls back to daily when a weekdays frequency has nothing left', () => {
    const [habit] = sanitizeHabits([{ id: 'h1', title: 'آب', frequency: { type: 'weekdays', weekdays: [] } }])
    expect(habit.frequency).toEqual({ type: 'daily' })
  })

  it('drops records that cannot be shown or repaired, and non-arrays', () => {
    expect(sanitizeHabits([{ title: 'no id' }, { id: 'h2' }, null, 7])).toEqual([])
    expect(sanitizeHabits(undefined)).toEqual([])
    expect(sanitizeHabits({ habits: [] })).toEqual([])
  })

  it('discards completion keys that are not date keys', () => {
    const [habit] = sanitizeHabits([{ id: 'h1', title: 'x', completions: ['1405-06-10', 'yesterday', 5] }])
    expect(habit.completions).toEqual(['1405-06-10'])
  })
})

describe('sanitizeTasks', () => {
  it('supplies a recurrence for a task stored without one', () => {
    const out = sanitizeTasks({ t1: { id: 't1', title: 'کار', date: '1405-06-10' } })
    expect(out.t1.recurrence).toEqual({ type: 'none' })
    expect(out.t1.priority).toBe('medium')
    expect(out.t1.status).toBe('todo')
    expect(out.t1.tags).toEqual([])
    expect(out.t1.excludedDates).toEqual([])
  })

  it('drops a task whose date is not a Jalali date key', () => {
    expect(sanitizeTasks({ t1: { id: 't1', title: 'کار', date: '2026-09-01T00:00' } })).toEqual({})
    expect(sanitizeTasks({ t1: { id: 't1', title: 'کار' } })).toEqual({})
  })

  it('replaces an unknown priority or status rather than storing it', () => {
    const out = sanitizeTasks({ t1: { id: 't1', title: 'x', date: '1405-06-10', priority: 'critical', status: 'wat' } })
    expect(out.t1.priority).toBe('medium')
    expect(out.t1.status).toBe('todo')
  })

  it('keys the result by the task id and repairs a missing one from the map key', () => {
    const out = sanitizeTasks({ t9: { title: 'x', date: '1405-06-10' } })
    expect(Object.keys(out)).toEqual(['t9'])
    expect(out.t9.id).toBe('t9')
  })

  it('keeps only well-formed subtasks', () => {
    const out = sanitizeTasks({
      t1: { id: 't1', title: 'x', date: '1405-06-10', subtasks: [{ id: 's1', title: 'یک', done: true }, { done: true }, 'nope'] },
    })
    expect(out.t1.subtasks).toEqual([{ id: 's1', title: 'یک', done: true }])
  })

  it('drops a chosen-days recurrence with no usable weekdays', () => {
    const out = sanitizeTasks({ t1: { id: 't1', title: 'x', date: '1405-06-10', recurrence: { type: 'weekdays', weekdays: [9] } } })
    expect(out.t1.recurrence).toEqual({ type: 'none' })
  })
})

describe('sanitizeDoneOccurrences', () => {
  it('keeps only true flags', () => {
    expect(sanitizeDoneOccurrences({ 'a|1405-06-10': true, 'b|1405-06-11': false, c: 'yes' })).toEqual({
      'a|1405-06-10': true,
    })
  })

  it('survives a non-object', () => {
    expect(sanitizeDoneOccurrences(null)).toEqual({})
    expect(sanitizeDoneOccurrences([1, 2])).toEqual({})
  })
})
