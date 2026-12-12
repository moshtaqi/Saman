import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { CustomOccasion, DateKey } from '@/types'
import { nanoid } from '@/lib/nanoid'

interface CalendarOverridesState {
  occasions: CustomOccasion[]
  addOccasion: (input: { date: DateKey; title: string; isHoliday: boolean }) => void
  removeOccasion: (id: string) => void
}

export const useCalendarOverridesStore = create<CalendarOverridesState>()(
  persist(
    (set) => ({
      occasions: [],
      addOccasion: ({ date, title, isHoliday }) => set((state) => ({
        occasions: [...state.occasions, { id: nanoid(), date, title: title.trim(), isHoliday, kind: 'personal' }],
      })),
      removeOccasion: (id) => set((state) => ({ occasions: state.occasions.filter((item) => item.id !== id) })),
    }),
    {
      name: 'sam:calendar-overrides',
      storage: createJSONStorage(() => localStorage),
      version: 1,
      migrate: (persisted) => ({ ...(persisted as Partial<CalendarOverridesState>), occasions: (persisted as Partial<CalendarOverridesState>)?.occasions ?? [] }),
    },
  ),
)
