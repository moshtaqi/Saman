import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { DateKey, ID, Task, TaskInput } from '@/types'
import { nanoid } from '@/lib/nanoid'
import { toKey, today } from '@/lib/date/service'
import { sanitizeDoneOccurrences, sanitizeTasks } from '@/lib/sanitize'

interface TasksState {
  tasks: Record<ID, Task>
  /** completion state of individual recurring occurrences: `${taskId}|${dateKey}` */
  doneOccurrences: Record<string, boolean>
  addTask: (input: TaskInput) => Task
  updateTask: (id: ID, patch: Partial<Task>) => void
  removeTask: (id: ID) => void
  /** re-insert a removed task together with its occurrence history (undo) */
  restoreTask: (task: Task, doneOccurrences?: Record<string, boolean>) => void
  setStatus: (id: ID, status: Task['status']) => void
  toggleOccurrence: (id: ID, dateKey: DateKey, baseDone: boolean) => void
  skipOccurrence: (id: ID, dateKey: DateKey) => void
  addFocusMinutes: (id: ID, minutes: number) => void
}

function makeTask(input: TaskInput): Task {
  const now = Date.now()
  return {
    id: nanoid(),
    title: input.title,
    description: input.description,
    date: input.date ?? toKey(today()),
    startTime: input.startTime,
    endTime: input.endTime,
    priority: input.priority ?? 'medium',
    status: input.status ?? 'todo',
    tags: input.tags ?? [],
    category: input.category,
    estimatedDuration: input.estimatedDuration ?? undefined,
    actualDuration: 0,
    recurrence: input.recurrence ?? { type: 'none' },
    excludedDates: input.excludedDates ?? [],
    notes: input.notes,
    subtasks: input.subtasks,
    createdAt: now,
    updatedAt: now,
  }
}

export const useTasksStore = create<TasksState>()(
  persist(
    (set) => ({
      tasks: {},
      doneOccurrences: {},
      addTask: (input) => {
        const task = makeTask(input)
        set((s) => ({ tasks: { ...s.tasks, [task.id]: task } }))
        return task
      },
      updateTask: (id, patch) =>
        set((s) => {
          const existing = s.tasks[id]
          if (!existing) return s
          return { tasks: { ...s.tasks, [id]: { ...existing, ...patch, updatedAt: Date.now() } } }
        }),
      removeTask: (id) =>
        set((s) => {
          const tasks = { ...s.tasks }
          delete tasks[id]
          const doneOccurrences = Object.fromEntries(
            Object.entries(s.doneOccurrences).filter(([k]) => !k.startsWith(`${id}|`)),
          )
          return { tasks, doneOccurrences }
        }),
      restoreTask: (task, doneOccurrences) =>
        set((s) => ({
          tasks: { ...s.tasks, [task.id]: task },
          doneOccurrences: { ...s.doneOccurrences, ...(doneOccurrences ?? {}) },
        })),
      setStatus: (id, status) =>
        set((s) => {
          const t = s.tasks[id]
          if (!t) return s
          return {
            tasks: {
              ...s.tasks,
              [id]: {
                ...t,
                status,
                completedAt: status === 'done' ? Date.now() : undefined,
                updatedAt: Date.now(),
              },
            },
          }
        }),
      toggleOccurrence: (id, dateKey, baseDone) =>
        set((s) => {
          const key = `${id}|${dateKey}`
          if (baseDone) {
            const next = { ...s.tasks }
            const t = next[id]
            if (t && t.recurrence.type === 'none') {
              next[id] = { ...t, status: 'todo', completedAt: undefined, updatedAt: Date.now() }
              return { tasks: next }
            }
            const doneOccurrences = { ...s.doneOccurrences }
            delete doneOccurrences[key]
            return { doneOccurrences }
          }
          const t = s.tasks[id]
          if (t && t.recurrence.type === 'none') {
            return {
              tasks: {
                ...s.tasks,
                [id]: { ...t, status: 'done', completedAt: Date.now(), updatedAt: Date.now() },
              },
            }
          }
          return { doneOccurrences: { ...s.doneOccurrences, [key]: true } }
        }),
      skipOccurrence: (id, dateKey) =>
        set((s) => {
          const task = s.tasks[id]
          if (!task || task.recurrence.type === 'none') return s
          const excludedDates = [...new Set([...(task.excludedDates ?? []), dateKey])].sort()
          return { tasks: { ...s.tasks, [id]: { ...task, excludedDates, updatedAt: Date.now() } } }
        }),
      addFocusMinutes: (id, minutes) =>
        set((s) => {
          const t = s.tasks[id]
          if (!t) return s
          return {
            tasks: {
              ...s.tasks,
              [id]: { ...t, actualDuration: t.actualDuration + minutes, updatedAt: Date.now() },
            },
          }
        }),
    }),
    {
      name: 'sam:tasks',
      storage: createJSONStorage(() => localStorage),
      version: 2,
      migrate: (persisted) => persisted,
      /**
       * `merge` runs on every rehydrate; `migrate` only runs when the stored
       * version differs. An imported backup carries the current version, so
       * validation has to live here or a malformed file walks straight in.
       */
      merge: (persisted, current) => {
        const state = (persisted ?? {}) as Partial<TasksState>
        return {
          ...current,
          ...state,
          tasks: sanitizeTasks(state.tasks),
          doneOccurrences: sanitizeDoneOccurrences(state.doneOccurrences),
        }
      },
    },
  ),
)
