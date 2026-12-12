import type { DateKey, PomodoroSession, Task } from '@/types'
import { occursOn } from './recurrence'
import { addDaysToKey, fromKey, getJalaliParts, jalaliWeekdayIndex, todayKey } from '@/lib/date/service'

/** Everything due on a date, repeats included, in the order the day runs. */
export function tasksOnDate(tasks: Task[], dateKey: DateKey): Task[] {
  return tasks
    .filter((t) => occursOn(t, dateKey))
    .sort((a, b) => {
      if (a.startTime && b.startTime) {
        const c = a.startTime.localeCompare(b.startTime)
        if (c !== 0) return c
      } else if (a.startTime) return -1
      else if (b.startTime) return 1
      return a.createdAt - b.createdAt
    })
}

export function isTaskDone(task: Task, dateKey: DateKey, doneOccurrences: Record<string, boolean>): boolean {
  if (task.recurrence.type === 'none') return task.status === 'done'
  return Boolean(doneOccurrences[`${task.id}|${dateKey}`])
}

export function countDone(tasks: Task[], dateKey: DateKey, doneOccurrences: Record<string, boolean>): number {
  return tasksOnDate(tasks, dateKey).filter((t) => isTaskDone(t, dateKey, doneOccurrences)).length
}

export function focusSecondsInRange(sessions: PomodoroSession[], fromMs: number, toMs: number): number {
  return sessions
    .filter((s) => s.mode === 'focus' && s.completed && s.startedAt >= fromMs && s.startedAt < toMs)
    .reduce((acc, s) => acc + s.durationSec, 0)
}

function startOfDayMs(key: DateKey): number {
  return fromKey(key).getTime()
}

export function dailyFocusMinutes(sessions: PomodoroSession[], days: DateKey[]): Array<{ key: DateKey; minutes: number }> {
  return days.map((key) => ({
    key,
    minutes:
      focusSecondsInRange(sessions, startOfDayMs(key), startOfDayMs(addDaysToKey(key, 1))) / 60,
  }))
}

export function lastNDays(n: number): DateKey[] {
  const out: DateKey[] = []
  let cursor = todayKey()
  for (let i = 0; i < n; i++) {
    out.unshift(cursor)
    cursor = addDaysToKey(cursor, -1)
  }
  return out
}

export interface StatsSummary {
  todayFocusMin: number
  weekFocusMin: number
  monthFocusMin: number
  pomodoroCountToday: number
  todayTotal: number
  todayDone: number
  completionRate: number // percent over trailing 7 days
  streakDays: number // consecutive days with ≥1 completed task or focus session
}

export function computeStats(
  sessions: PomodoroSession[],
  tasks: Task[],
  doneOccurrences: Record<string, boolean>,
): StatsSummary {
  const now = Date.now()
  const today = todayKey()

  const todayFocusSec = focusSecondsInRange(sessions, startOfDayMs(today), now)
  const weekStart = addDaysToKey(today, -jalaliWeekdayIndex(today))
  const weekFocusSec = focusSecondsInRange(sessions, startOfDayMs(weekStart), now)
  // first day of the current Jalali month
  const monthStart = addDaysToKey(today, -(getJalaliParts(today).jd - 1))
  const monthFocusSec = focusSecondsInRange(sessions, startOfDayMs(monthStart), now)

  const pomodoroCountToday = sessions.filter(
    (s) => s.mode === 'focus' && s.completed && s.startedAt >= startOfDayMs(today),
  ).length

  const todays = tasksOnDate(tasks, today)
  const todayDone = todays.filter((t) => isTaskDone(t, today, doneOccurrences)).length

  let rateSum = 0
  let rateDays = 0
  for (let i = 1; i <= 7; i++) {
    const key = addDaysToKey(today, -i)
    const list = tasksOnDate(tasks, key)
    if (list.length === 0) continue
    rateDays++
    rateSum += list.filter((t) => isTaskDone(t, key, doneOccurrences)).length / list.length
  }

  let streak = 0
  for (let i = 0; i < 365; i++) {
    const key = addDaysToKey(today, -i)
    const hasActivity =
      focusSecondsInRange(sessions, startOfDayMs(key), startOfDayMs(addDaysToKey(key, 1))) > 0 ||
      tasksOnDate(tasks, key).some((t) => isTaskDone(t, key, doneOccurrences))
    if (hasActivity) streak++
    else if (i > 0) break // today may still be in progress without breaking the streak
  }

  return {
    todayFocusMin: Math.round(todayFocusSec / 60),
    weekFocusMin: Math.round(weekFocusSec / 60),
    monthFocusMin: Math.round(monthFocusSec / 60),
    pomodoroCountToday,
    todayTotal: todays.length,
    todayDone,
    completionRate: rateDays ? Math.round((rateSum / rateDays) * 100) : 0,
    streakDays: streak,
  }
}
