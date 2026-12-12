import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Habit, Task } from '@/types'
import { sanitizeTasks } from '@/lib/sanitize'
import { occurrencesForDate } from '@/lib/selectors'
import { computeStats } from '@/lib/stats'
import { parseQuickAdd } from '@/lib/nlp/quickAdd'
import { exportTasksToIcs, importTasksFromIcs } from '@/lib/ics'
import { occursOn } from '@/lib/recurrence'
import { usePomodoroStore } from '@/stores/pomodoro'
import { useSessionsStore } from '@/stores/sessions'
import { currentStreak } from '@/stores/habits'
import { addDaysToKey, fromKey, jalaliWeekdayIndex, todayKey, toKey } from '@/lib/date/service'

function task(patch: Partial<Task> = {}): Task {
  return {
    id: 't1', title: 'کار', date: '1405-06-07', priority: 'medium', status: 'todo', tags: [],
    actualDuration: 0, recurrence: { type: 'none' }, excludedDates: [], createdAt: 1, updatedAt: 1, ...patch,
  }
}

afterEach(() => vi.useRealTimers())

describe('a saved task comes back as it was', () => {
  it.each([
    [{ type: 'daily' }],
    [{ type: 'weekly' }],
    [{ type: 'monthly' }],
    [{ type: 'weekdays', weekdays: [0, 2, 4] }],
  ] as Array<[Task['recurrence']]>)('keeps recurrence %j across a restart', (recurrence) => {
    const stored = JSON.parse(JSON.stringify({ t1: task({ recurrence }) }))
    expect(sanitizeTasks(stored).t1.recurrence).toEqual(recurrence)
  })

  it('keeps the completion time', () => {
    expect(sanitizeTasks({ t1: task({ status: 'done', completedAt: 1234 }) }).t1.completedAt).toBe(1234)
  })
})

describe('repeating tasks on later days', () => {
  it('shows a daily task the day after it starts', () => {
    expect(occurrencesForDate([task({ recurrence: { type: 'daily' } })], '1405-06-08')).toHaveLength(1)
  })

  it('counts a completed repeat in today\'s totals', () => {
    const today = todayKey()
    const daily = task({ date: addDaysToKey(today, -3), recurrence: { type: 'daily' } })
    const stats = computeStats([], [daily], { [`t1|${today}`]: true })
    expect([stats.todayTotal, stats.todayDone, stats.streakDays]).toEqual([1, 1, 1])
  })

  it('puts a monthly task from the 31st on the last day of a shorter month', () => {
    const monthly = task({ date: '1405-06-31', recurrence: { type: 'monthly' } })
    expect(occursOn(monthly, '1405-07-30')).toBe(true)
    expect(occursOn(monthly, '1405-07-29')).toBe(false)
  })
})

describe('quick add', () => {
  const base = '1405-06-07' // شنبه
  it.each([
    ['جلسه یکشنبه', 1], ['جلسه دوشنبه', 2], ['جلسه سه‌شنبه', 3], ['جلسه سه شنبه', 3],
    ['جلسه چهارشنبه', 4], ['جلسه پنجشنبه', 5], ['جلسه پنج‌شنبه', 5], ['جلسه جمعه', 6],
  ])('reads «%s» as that weekday and leaves a clean title', (text, weekday) => {
    const r = parseQuickAdd(text, base)
    expect(jalaliWeekdayIndex(r.date)).toBe(weekday)
    expect(r.title).toBe('جلسه')
  })

  it('reads ۱۲ شب as midnight', () => {
    const r = parseQuickAdd('خواب ساعت ۱۲ شب', base)
    expect([r.startTime, r.date]).toEqual(['00:00', '1405-06-08'])
  })

  it('reads a duration that has no start time as a duration', () => {
    const r = parseQuickAdd('مطالعه به مدت ۲ ساعت', base)
    expect([r.startTime, r.durationMin, r.title]).toEqual([undefined, 120, 'مطالعه'])
  })
})

describe('calendar files', () => {
  it('converts a UTC start to local time', () => {
    const ics = 'BEGIN:VEVENT\r\nSUMMARY:x\r\nDTSTART:20260901T120000Z\r\nEND:VEVENT'
    const local = new Date(Date.UTC(2026, 8, 1, 12))
    const [t] = importTasksFromIcs(ics)
    expect(t.date).toBe(toKey(local))
    expect(Number(t.startTime!.slice(0, 2))).toBe(local.getHours())
  })

  it('does not stamp every export with the Tehran time zone', () => {
    expect(exportTasksToIcs([task({ startTime: '09:00' })])).not.toContain('Asia/Tehran')
  })
})

describe('calendar files, continued', () => {
  it('converts a named time zone', () => {
    const [t] = importTasksFromIcs('BEGIN:VEVENT\r\nSUMMARY:x\r\nDTSTART;TZID=Asia/Tehran:20260901T120000\r\nEND:VEVENT')
    const local = new Date(Date.UTC(2026, 8, 1, 8, 30))
    expect(t.startTime).toBe(`${String(local.getHours()).padStart(2, '0')}:${String(local.getMinutes()).padStart(2, '0')}`)
  })

  it('lists Jalali month dates and brings the monthly rule back', () => {
    const monthly = task({ date: '1405-06-31', startTime: '09:00', recurrence: { type: 'monthly' } })
    const ics = exportTasksToIcs([monthly])
    expect(ics).not.toContain('FREQ=MONTHLY')
    expect(ics).toContain('RDATE:20261022T090000') // ۳۰ مهر ۱۴۰۵
    expect(importTasksFromIcs(ics)[0].recurrence).toEqual({ type: 'monthly' })
  })
})

describe('focus timer', () => {
  it('records time worked, not time spent paused', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 8, 1, 10))
    usePomodoroStore.getState().startFocus()
    vi.advanceTimersByTime(10 * 60_000)
    usePomodoroStore.getState().pause()
    vi.advanceTimersByTime(60 * 60_000)
    usePomodoroStore.getState().skip()
    expect(useSessionsStore.getState().sessions.at(-1)?.durationSec).toBe(600)
  })
})

describe('habit streak', () => {
  it('does not skip the day the clocks change', () => {
    // Europe/Berlin moves forward on 29 March 2026; runs anywhere, bites only there
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 2, 31, 10))
    const days = [0, 1, 2, 3, 4].map((i) => addDaysToKey(todayKey(), -i))
    const habit = { id: 'h', title: 'x', emoji: '', createdAt: 0, frequency: { type: 'daily' }, completions: days } as Habit
    expect(currentStreak(habit)).toBe(5)
    expect(fromKey(days[2]).getDate()).toBe(29)
  })
})
