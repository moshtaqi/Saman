import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { Settings } from '@/types'

export const DEFAULT_SETTINGS: Settings = {
  userName: '',
  theme: 'dark',
  pomodoro: {
    focusMin: 25,
    shortBreakMin: 5,
    longBreakMin: 15,
    longBreakEvery: 4,
  },
  // On by default: closing the window keeps the app running in the tray so the
  // pomodoro keeps its clock, and notifications are how a hidden app can say
  // anything at all. Without both, a break would begin with nothing to show it.
  notificationsEnabled: true,
  taskRemindersEnabled: false,
  reminderLeadMin: 10,
  minimizeToTray: true,
  launchAtLogin: false,
  showGregorianSecondary: false,
}

interface SettingsState extends Settings {
  setSettings: (patch: Partial<Settings>) => void
  setPomodoroConfig: (patch: Partial<Settings['pomodoro']>) => void
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      setSettings: (patch) => set(patch),
      setPomodoroConfig: (patch) => set((s) => ({ pomodoro: { ...s.pomodoro, ...patch } })),
    }),
    {
      name: 'sam:settings',
      storage: createJSONStorage(() => localStorage),
      version: 3,
      migrate: (persisted, from) => {
        const previous = (persisted ?? {}) as Partial<SettingsState>
        const next = {
          ...DEFAULT_SETTINGS,
          ...previous,
          pomodoro: { ...DEFAULT_SETTINGS.pomodoro, ...previous?.pomodoro },
        }
        // v3 turns background running on. Existing profiles stored `false` from
        // the old defaults, and leaving them there would mean the feature only
        // ever reached new installs — so the switch is made once, here.
        if (from < 3) {
          next.minimizeToTray = true
          next.notificationsEnabled = true
        }
        return next
      },
    },
  ),
)
