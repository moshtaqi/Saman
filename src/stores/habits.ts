import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { DateKey, Habit, ID, JalaliWeekday } from '@/types'
import { nanoid } from '@/lib/nanoid'
import { sanitizeHabits } from '@/lib/sanitize'
import { jalaliWeekdayIndex, todayKey, toKey, today } from '@/lib/date/service'

interface HabitsState {
  habits: Habit[]
  addHabit: (input: Pick<Habit, 'title' | 'emoji'> & { frequency?: Habit['frequency'] }) => void
  updateHabit: (id: ID, patch: Partial<Habit>) => void
  removeHabit: (id: ID) => void
  /** put a removed habit back where it was, streak intact (undo) */
  restoreHabit: (habit: Habit, index: number) => void
  toggleCompletion: (id: ID, dateKey: DateKey) => void
}

export function habitOccursOn(habit: Habit, dateKey: DateKey): boolean {
  const f = habit.frequency
  if (f.type === 'daily') return true
  return f.weekdays.includes(jalaliWeekdayIndex(dateKey) as JalaliWeekday)
}

export function currentStreak(habit: Habit): number {
  let streak = 0
  let cursor = today()
  for (let i = 0; i < 366; i++) {
    const key = toKey(cursor)
    if (habitOccursOn(habit, key)) {
      if (habit.completions.includes(key)) streak++
      else if (i > 0) break // today may still be pending
      else if (i === 0 && habit.completions.includes(todayKey())) streak++
    }
    cursor = new Date(cursor.getTime() - 24 * 60 * 60 * 1000)
  }
  return streak
}

export const useHabitsStore = create<HabitsState>()(
  persist(
    (set) => ({
      habits: [],
      addHabit: ({ title, emoji, frequency }) =>
        set((s) => ({
          habits: [
            ...s.habits,
            {
              id: nanoid(),
              title,
              emoji,
              frequency: frequency ?? { type: 'daily' },
              createdAt: Date.now(),
              completions: [],
            },
          ],
        })),
      updateHabit: (id, patch) =>
        set((s) => ({
          habits: s.habits.map((h) => (h.id === id ? { ...h, ...patch } : h)),
        })),
      removeHabit: (id) => set((s) => ({ habits: s.habits.filter((h) => h.id !== id) })),
      restoreHabit: (habit, index) =>
        set((s) => {
          const habits = [...s.habits]
          habits.splice(Math.max(0, Math.min(index, habits.length)), 0, habit)
          return { habits }
        }),
      toggleCompletion: (id, dateKey) =>
        set((s) => ({
          habits: s.habits.map((h) => {
            if (h.id !== id) return h
            const has = h.completions.includes(dateKey)
            return {
              ...h,
              completions: has
                ? h.completions.filter((k) => k !== dateKey)
                : [...h.completions, dateKey].sort(),
            }
          }),
        })),
    }),
    {
      name: 'sam:habits', storage: createJSONStorage(() => localStorage), version: 2,
      // Without a migrate, zustand DISCARDS persisted state whose version does
      // not match the current one - every habit stored under an older version
      // would silently disappear on upgrade. It hands the payload straight to
      // `merge`, which is where the shape is actually checked.
      migrate: (persisted) => persisted,
      /**
       * A habit with no `frequency` threw inside `habitOccursOn` on render, which
       * unmounted the whole app; persisted, it did so on every launch. Repair
       * happens in `merge` so it covers imports, which keep the current version
       * and therefore never reach `migrate`.
       */
      merge: (persisted, current) => ({
        ...current,
        ...((persisted ?? {}) as Partial<HabitsState>),
        habits: sanitizeHabits((persisted as Partial<HabitsState>)?.habits),
      }),
    },
  ),
)
