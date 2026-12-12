import { describe, expect, it } from 'vitest'
import { computeStats, focusSecondsInRange, isTaskDone, tasksOnDate } from '@/lib/stats'
import { occursOn } from '@/lib/recurrence'
import { occurrencesForDate } from '@/lib/selectors'
import { todayKey } from '@/lib/date/service'
import type { PomodoroSession, Task } from '@/types'

const DAY = 24 * 60 * 60 * 1000
const today = new Date()
today.setHours(12, 0, 0, 0)
const todayMs = today.getTime()

function makeTask(patch: Partial<Task>): Task {
  return {
    id: 't',
    title: 'کار',
    date: todayKey(),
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

describe('stats & integration', () => {
  it('focusSecondsInRange sums completed focus sessions only', () => {
    const sessions: PomodoroSession[] = [
      { id: '1', mode: 'focus', startedAt: todayMs - 1000, endedAt: todayMs, durationSec: 1500, completed: true },
      { id: '2', mode: 'shortBreak', startedAt: todayMs - 500, endedAt: todayMs, durationSec: 300, completed: true },
      { id: '3', mode: 'focus', startedAt: todayMs - 2000, endedAt: todayMs, durationSec: 600, completed: false },
    ]
    expect(focusSecondsInRange(sessions, todayMs - DAY, todayMs + DAY)).toBe(1500)
  })

  it('isTaskDone handles recurring occurrences independently of the base task', () => {
    const t = makeTask({ recurrence: { type: 'daily' } })
    expect(isTaskDone(t, todayKey(), {})).toBe(false)
    expect(isTaskDone(t, todayKey(), { [`${t.id}|${todayKey()}`]: true })).toBe(true)
    // base task status stays untouched
    expect(t.status).toBe('todo')
  })

  it('occurrencesForDate merges concrete and recurring tasks chronologically', () => {
    const key = todayKey()
    const a = makeTask({ id: 'a', date: key, startTime: '09:00' })
    const b = makeTask({ id: 'b', startTime: '07:00', recurrence: { type: 'daily' }, createdAt: -1 })
    const c = makeTask({ id: 'c', date: key }) // unscheduled sorts last
    const occ = occurrencesForDate([a, b, c], key)
    expect(occ.map((t) => t.id)).toEqual(['b', 'a', 'c'])
    expect(occ.every((t) => occursOn(t, key))).toBe(true)
  })

  it('tasksOnDate sorts by start time', () => {
    const a = makeTask({ id: 'a', startTime: '10:00' })
    const b = makeTask({ id: 'b', startTime: '08:00' })
    expect(tasksOnDate([a, b], todayKey()).map((t) => t.id)).toEqual(['b', 'a'])
  })

  it('computeStats aggregates focus, tasks and streak coherently', () => {
    const now = Date.now()
    const sessions: PomodoroSession[] = [
      { id: '1', mode: 'focus', startedAt: now - 1500_000, endedAt: now - 1000, durationSec: 1500, completed: true },
    ]
    const tasks = [makeTask({ id: 'x', status: 'done' }), makeTask({ id: 'y' })]
    const stats = computeStats(sessions, tasks, {})
    expect(stats.todayFocusMin).toBe(25)
    expect(stats.pomodoroCountToday).toBe(1)
    expect(stats.todayTotal).toBe(2)
    expect(stats.todayDone).toBe(1)
  })
})
