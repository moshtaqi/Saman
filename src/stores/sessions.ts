import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { ID, PomodoroSession } from '@/types'
import { nanoid } from '@/lib/nanoid'

interface SessionsState {
  sessions: PomodoroSession[]
  recordSession: (s: Omit<PomodoroSession, 'id'>) => void
}

const MAX_LOCAL_SESSIONS = 20_000

export const useSessionsStore = create<SessionsState>()(
  persist(
    (set) => ({
      sessions: [],
      recordSession: (s) =>
        set((state) => ({
          sessions: [...state.sessions, { ...s, id: nanoid() }].slice(-MAX_LOCAL_SESSIONS),
        })),
    }),
    {
      name: 'sam:sessions', storage: createJSONStorage(() => localStorage), version: 2,
      migrate: (persisted) => ({ ...(persisted as Partial<SessionsState>), sessions: (persisted as Partial<SessionsState>)?.sessions ?? [] }),
    },
  ),
)

export function focusMinutesForTask(sessions: PomodoroSession[], taskId?: ID): number {
  if (!taskId) return 0
  return (
    sessions
      .filter((s) => s.taskId === taskId && s.mode === 'focus' && s.completed)
      .reduce((acc, s) => acc + s.durationSec, 0) / 60
  )
}

export function pomodoroCountForTask(sessions: PomodoroSession[], taskId?: ID): number {
  if (!taskId) return 0
  return sessions.filter((s) => s.taskId === taskId && s.mode === 'focus' && s.completed).length
}

/** Pomodoros completed for a task on a given day (midnight ms boundaries). */
export function pomodoroCountOnDay(sessions: PomodoroSession[], dayStartMs: number, dayEndMs: number): number {
  return sessions.filter(
    (s) => s.mode === 'focus' && s.completed && s.startedAt >= dayStartMs && s.startedAt < dayEndMs,
  ).length
}
