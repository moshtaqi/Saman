import type { Habit, Task } from '@/types'

/**
 * Repairs stored records before the app ever reads them.
 *
 * Every screen dereferences these shapes without guarding — `task.recurrence.type`
 * and `habit.frequency.type` are read in selectors, rows, grids and stats. One
 * stored object missing either field throws on render, and because the object is
 * *persisted*, it throws again on the next launch too: the app is bricked until
 * the profile directory is deleted by hand. A backup file with the same defect
 * imports cleanly, so this is reachable without ever touching a debugger.
 *
 * These run from the stores' `merge`, not `migrate`. `migrate` only fires when
 * the persisted version differs from the current one, so a same-version payload —
 * exactly what an imported backup is — would skip it entirely.
 *
 * The policy is repair over reject: a record keeps its identity if it has one,
 * and only records with no usable id or title are dropped, because those cannot
 * be shown or edited back into shape by the user.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback)
const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)
const strList = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])

const PRIORITIES = new Set(['low', 'medium', 'high', 'urgent'])
const STATUSES = new Set(['todo', 'doing', 'done'])
/** yyyy-MM-dd in the Jalali calendar — the app's canonical storage key */
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/

function sanitizeRecurrence(value: unknown): Task['recurrence'] {
  if (!isRecord(value)) return { type: 'none' }
  const type = value.type
  if (type === 'daily' || type === 'none') return { type }
  if (type === 'weekly') {
    const weekdays = Array.isArray(value.weekdays)
      ? value.weekdays.filter((d): d is number => typeof d === 'number' && d >= 0 && d <= 6)
      : []
    return weekdays.length ? ({ type: 'weekly', weekdays } as Task['recurrence']) : { type: 'none' }
  }
  if (type === 'monthly') {
    const day = num(value.day, 0)
    return day >= 1 && day <= 31 ? ({ type: 'monthly', day } as Task['recurrence']) : { type: 'none' }
  }
  return { type: 'none' }
}

export function sanitizeTasks(value: unknown): Record<string, Task> {
  if (!isRecord(value)) return {}
  const out: Record<string, Task> = {}
  for (const [key, raw] of Object.entries(value)) {
    if (!isRecord(raw)) continue
    const id = str(raw.id) || key
    const title = str(raw.title)
    // a task with no id or no title cannot be rendered or repaired by hand
    if (!id || !title) continue
    const date = str(raw.date)
    if (!DATE_KEY.test(date)) continue
    const now = Date.now()
    out[id] = {
      id,
      title,
      description: typeof raw.description === 'string' ? raw.description : undefined,
      date,
      startTime: typeof raw.startTime === 'string' ? raw.startTime : undefined,
      endTime: typeof raw.endTime === 'string' ? raw.endTime : undefined,
      priority: (PRIORITIES.has(String(raw.priority)) ? raw.priority : 'medium') as Task['priority'],
      status: (STATUSES.has(String(raw.status)) ? raw.status : 'todo') as Task['status'],
      tags: strList(raw.tags),
      category: typeof raw.category === 'string' ? raw.category : undefined,
      estimatedDuration: typeof raw.estimatedDuration === 'number' ? raw.estimatedDuration : undefined,
      actualDuration: num(raw.actualDuration, 0),
      recurrence: sanitizeRecurrence(raw.recurrence),
      excludedDates: strList(raw.excludedDates),
      notes: typeof raw.notes === 'string' ? raw.notes : undefined,
      subtasks: Array.isArray(raw.subtasks)
        ? raw.subtasks
            .filter(isRecord)
            .filter((s) => typeof s.title === 'string' && s.title.length > 0)
            .map((s, i) => ({ id: str(s.id) || `s${i}`, title: str(s.title), done: s.done === true }))
        : undefined,
      createdAt: num(raw.createdAt, now),
      updatedAt: num(raw.updatedAt, now),
    }
  }
  return out
}

function sanitizeFrequency(value: unknown): Habit['frequency'] {
  if (!isRecord(value)) return { type: 'daily' }
  if (value.type === 'weekdays') {
    const weekdays = Array.isArray(value.weekdays)
      ? value.weekdays.filter((d): d is number => typeof d === 'number' && d >= 0 && d <= 6)
      : []
    return weekdays.length ? ({ type: 'weekdays', weekdays } as Habit['frequency']) : { type: 'daily' }
  }
  return { type: 'daily' }
}

export function sanitizeHabits(value: unknown): Habit[] {
  if (!Array.isArray(value)) return []
  const out: Habit[] = []
  for (const raw of value) {
    if (!isRecord(raw)) continue
    const id = str(raw.id)
    const title = str(raw.title)
    if (!id || !title) continue
    out.push({
      id,
      title,
      emoji: str(raw.emoji),
      frequency: sanitizeFrequency(raw.frequency),
      createdAt: num(raw.createdAt, Date.now()),
      completions: strList(raw.completions).filter((k) => DATE_KEY.test(k)).sort(),
    })
  }
  return out
}

export function sanitizeDoneOccurrences(value: unknown): Record<string, boolean> {
  if (!isRecord(value)) return {}
  const out: Record<string, boolean> = {}
  for (const [key, v] of Object.entries(value)) if (v === true) out[key] = true
  return out
}
