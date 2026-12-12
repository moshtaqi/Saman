import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { ID } from '@/types'
import { useSettingsStore } from './settings'
import { useSessionsStore } from './sessions'
import { useTasksStore } from './tasks'

export type Phase = 'idle' | 'focus' | 'shortBreak' | 'longBreak'

export const PHASE_LABELS: Record<Phase, string> = {
  idle: 'آماده',
  focus: 'تمرکز',
  shortBreak: 'استراحت کوتاه',
  longBreak: 'استراحت بلند',
}

interface PomodoroState {
  phase: Phase
  /** epoch ms of phase end while running */
  endAt?: number
  /** seconds left while paused */
  pausedRemainingSec?: number
  /** epoch ms of current phase start */
  startedAt?: number
  /** length this phase began with; changing the setting mid-session must not rewrite it */
  phaseSec?: number
  taskId?: ID
  cycleCount: number
  /**
   * The last automatic phase change, or undefined if none has happened this
   * session. A timer that ran out used to roll straight into the break with no
   * announcement at all, so the only way to notice was to be looking at it.
   * Set only for transitions the clock makes on its own — skipping is the
   * user's own doing and needs no interruption.
   */
  lastTransition?: { id: number; to: Phase; from: Phase }

  startFocus: (taskId?: ID) => void
  pause: () => void
  resume: () => void
  reset: () => void
  skip: () => void
  setTaskId: (taskId?: ID) => void
  /** called ~4×/s by a global ticker */
  tick: () => void
}

function durationFor(phase: Exclude<Phase, 'idle'>): number {
  const cfg = useSettingsStore.getState().pomodoro
  switch (phase) {
    case 'focus':
      return cfg.focusMin * 60
    case 'shortBreak':
      return cfg.shortBreakMin * 60
    case 'longBreak':
      return cfg.longBreakMin * 60
  }
}

function nextAfterFocus(cycleCount: number): Exclude<Phase, 'idle'> {
  const every = useSettingsStore.getState().pomodoro.longBreakEvery
  return cycleCount % Math.max(1, every) === 0 ? 'longBreak' : 'shortBreak'
}

function notify(title: string, body: string) {
  const { pushToast } = useUiBus.getState()
  pushToast(title, body)
  try {
    if (
      useSettingsStore.getState().notificationsEnabled &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted'
    ) {
      new Notification(title, { body })
    }
  } catch {
    // notifications are best-effort
  }
}

/** Tiny decoupled event bus so the pomodoro engine never imports the ui store. */
export const useUiBus = create<{ pushToast: (title: string, body?: string) => void }>(() => ({
  pushToast: () => {},
}))

function beginPhase(phase: Exclude<Phase, 'idle'>, s: Partial<PomodoroState>): Partial<PomodoroState> {
  const sec = durationFor(phase)
  return { phase, endAt: Date.now() + sec * 1000, startedAt: Date.now(), phaseSec: sec, pausedRemainingSec: undefined, ...s }
}

export const usePomodoroStore = create<PomodoroState>()(
  persist(
    (set, get) => ({
      phase: 'idle',
      endAt: undefined,
      pausedRemainingSec: undefined,
      startedAt: undefined,
      taskId: undefined,
      cycleCount: 0,
      lastTransition: undefined,

      startFocus: (taskId) =>
        set((s) => beginPhase('focus', { taskId: taskId ?? s.taskId })),

      pause: () => {
        const { endAt } = get()
        if (!endAt) return
        set({ pausedRemainingSec: Math.max(0, Math.round((endAt - Date.now()) / 1000)), endAt: undefined })
      },

      resume: () => {
        const { pausedRemainingSec } = get()
        if (pausedRemainingSec === undefined) return
        set({ endAt: Date.now() + pausedRemainingSec * 1000, pausedRemainingSec: undefined })
      },

      reset: () => set({ phase: 'idle', endAt: undefined, pausedRemainingSec: undefined, startedAt: undefined }),

      skip: () => {
        const { phase, startedAt, phaseSec, taskId, cycleCount } = get()
        if (phase === 'idle') return
        if (phase === 'focus') {
          // time actually worked: what is left on the clock already excludes pauses
          const elapsedSec = Math.max(0, (phaseSec ?? durationFor('focus')) - remainingSeconds(get()))
          if (elapsedSec >= 60 && startedAt) {
            useSessionsStore.getState().recordSession({
              taskId,
              mode: 'focus',
              startedAt,
              endedAt: Date.now(),
              durationSec: elapsedSec,
              completed: false,
            })
          }
          set(beginPhase(nextAfterFocus(cycleCount), { cycleCount }))
        } else {
          set({ phase: 'idle', endAt: undefined, startedAt: undefined, pausedRemainingSec: undefined })
        }
      },

      setTaskId: (taskId) => set({ taskId }),

      tick: () => {
        const { phase, endAt, startedAt, phaseSec, taskId, cycleCount } = get()
        if (!endAt || Date.now() < endAt) return

        if (phase === 'focus') {
          const dur = phaseSec ?? durationFor('focus')
          useSessionsStore.getState().recordSession({
            taskId,
            mode: 'focus',
            startedAt: startedAt ?? endAt - dur * 1000,
            endedAt: endAt,
            durationSec: dur,
            completed: true,
          })
          if (taskId) useTasksStore.getState().addFocusMinutes(taskId, dur / 60)
          const nextCycle = cycleCount + 1
          const nextPhase = nextAfterFocus(nextCycle)
          set(beginPhase(nextPhase, {
            cycleCount: nextCycle,
            lastTransition: { id: Date.now(), from: 'focus', to: nextPhase },
          }))
          notify(
            'جلسه تمرکز تمام شد',
            nextPhase === 'shortBreak' ? 'زمان استراحت کوتاه رسیده' : 'وقت استراحت بلند است',
          )
        } else if (phase === 'shortBreak' || phase === 'longBreak') {
          const dur = phaseSec ?? durationFor(phase)
          useSessionsStore.getState().recordSession({
            taskId,
            mode: phase,
            startedAt: startedAt ?? endAt - dur * 1000,
            endedAt: endAt,
            durationSec: dur,
            completed: true,
          })
          set({
            phase: 'idle',
            endAt: undefined,
            startedAt: undefined,
            pausedRemainingSec: undefined,
            lastTransition: { id: Date.now(), from: phase, to: 'idle' },
          })
          notify('استراحت تمام شد', 'هر وقت آماده بودی، جلسه بعدی را شروع کن.')
        }
      },
    }),
    {
      name: 'sam:pomodoro',
      storage: createJSONStorage(() => localStorage),
      version: 2,
      migrate: (persisted) => persisted as Partial<PomodoroState>,
      partialize: (s) => ({
        phase: s.phase,
        endAt: s.endAt,
        pausedRemainingSec: s.pausedRemainingSec,
        startedAt: s.startedAt,
        phaseSec: s.phaseSec,
        taskId: s.taskId,
        cycleCount: s.cycleCount,
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<PomodoroState>
        // A timer that expired while the app was closed completes on the first tick.
        return { ...current, ...p }
      },
    },
  ),
)

export function remainingSeconds(p: Pick<PomodoroState, 'endAt' | 'pausedRemainingSec'>): number {
  if (p.endAt) return Math.max(0, Math.round((p.endAt - Date.now()) / 1000))
  if (p.pausedRemainingSec !== undefined) return p.pausedRemainingSec
  return 0
}

export function totalSecondsOf(phase: Exclude<Phase, 'idle'>): number {
  return usePomodoroStore.getState().phaseSec ?? durationFor(phase)
}
