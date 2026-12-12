import type { DateKey, Task } from '@/types'
import { occursOn } from './recurrence'
import { tasksOnDate, isTaskDone } from './stats'
import { addDaysToKey } from './date/service'

/**
 * All task *occurrences* visible on a date: concrete tasks scheduled on that
 * day plus generated instances of recurring rules. Sorted chronologically.
 */
export function occurrencesForDate(tasks: Task[], dateKey: DateKey): Task[] {
  return tasksOnDate(
    tasks.filter((t) => occursOn(t, dateKey)),
    dateKey,
  ).map((t) => t)
}

export function openOccurrences(tasks: Task[], dateKey: DateKey, doneOcc: Record<string, boolean>): Task[] {
  return occurrencesForDate(tasks, dateKey).filter((t) => !isTaskDone(t, dateKey, doneOcc))
}

/** How far back an unfinished task is still worth surfacing. */
const OVERDUE_WINDOW_DAYS = 30

/**
 * Unfinished work from before `dateKey`, newest first.
 *
 * Nothing in the app used to show these: a task scheduled for yesterday and left
 * undone simply stopped appearing anywhere, which is the one thing every planner
 * this app competes with treats as central. Only concrete one-off tasks carry
 * over — a missed occurrence of a daily habit is not a debt, it is just a day
 * that passed, and surfacing every one of them would bury the real backlog.
 */
export function overdueTasks(
  tasks: Task[],
  dateKey: DateKey,
  doneOcc: Record<string, boolean>,
  windowDays = OVERDUE_WINDOW_DAYS,
): Task[] {
  const floor = addDaysToKey(dateKey, -windowDays)
  return tasks
    .filter(
      (t) =>
        t.recurrence.type === 'none' &&
        t.date < dateKey &&
        t.date >= floor &&
        !isTaskDone(t, t.date, doneOcc),
    )
    .sort((a, b) => (a.date === b.date ? (a.startTime ?? '').localeCompare(b.startTime ?? '') : b.date.localeCompare(a.date)))
}

/** Every tag in use, with how many open tasks carry it. */
export function tagCounts(tasks: Task[], doneOcc: Record<string, boolean>): Array<{ tag: string; count: number }> {
  const counts = new Map<string, number>()
  for (const t of tasks) {
    if (isTaskDone(t, t.date, doneOcc)) continue
    for (const tag of t.tags ?? []) counts.set(tag, (counts.get(tag) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
}
