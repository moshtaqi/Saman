import { create } from 'zustand'
import type { DateKey, ID } from '@/types'
import { toKey, today } from '@/lib/date/service'

export interface ToastAction {
  label: string
  run: () => void
}

interface Toast {
  id: string
  title: string
  body?: string
  kind: 'info' | 'success' | 'danger'
  action?: ToastAction
}

export interface UiState {
  commandOpen: boolean
  searchOpen: boolean
  /** natural-language quick capture */
  quickAddOpen: boolean
  /** the full task form — create with details, or edit an existing task */
  taskEditorOpen: boolean
  focusModeOpen: boolean
  editingTaskId?: ID
  /** prefill date for task creation */
  draftDate?: DateKey
  /** carried over when quick-add escalates to the full form */
  draftTitle?: string
  draftStartTime?: string
  selectedDateKey: DateKey
  calendarAnchorMs: number
  targetNoteId?: ID
  targetHabitId?: ID
  toasts: Toast[]

  setCommandOpen: (v: boolean) => void
  setSearchOpen: (v: boolean) => void
  openQuickAdd: (dateKey?: DateKey) => void
  closeQuickAdd: () => void
  openTaskEditor: (opts?: { dateKey?: DateKey; title?: string; startTime?: string }) => void
  closeTaskEditor: () => void
  editTask: (id?: ID) => void
  setFocusModeOpen: (v: boolean) => void
  selectDate: (key: DateKey) => void
  setCalendarAnchor: (ms: number) => void
  targetNote: (id?: ID) => void
  targetHabit: (id?: ID) => void
  pushToast: (title: string, body?: string, kind?: Toast['kind'], action?: ToastAction) => void
  dismissToast: (id: string) => void
}

/** True while any dialog, sheet or overlay owns the screen. */
export function anyOverlayOpen(s: UiState): boolean {
  return s.commandOpen || s.searchOpen || s.quickAddOpen || s.taskEditorOpen || s.focusModeOpen
}

let toastSeq = 0

export const useUiStore = create<UiState>((set) => ({
  commandOpen: false,
  searchOpen: false,
  quickAddOpen: false,
  taskEditorOpen: false,
  focusModeOpen: false,
  editingTaskId: undefined,
  draftDate: undefined,
  draftTitle: undefined,
  draftStartTime: undefined,
  selectedDateKey: toKey(today()),
  calendarAnchorMs: Date.now(),
  targetNoteId: undefined,
  targetHabitId: undefined,
  toasts: [],

  setCommandOpen: (v) => set({ commandOpen: v }),
  setSearchOpen: (v) => set({ searchOpen: v }),

  openQuickAdd: (dateKey) =>
    set({
      quickAddOpen: true,
      taskEditorOpen: false,
      editingTaskId: undefined,
      draftDate: dateKey,
      draftTitle: undefined,
      draftStartTime: undefined,
    }),
  closeQuickAdd: () => set({ quickAddOpen: false, draftTitle: undefined, draftStartTime: undefined }),

  openTaskEditor: (opts) =>
    set({
      taskEditorOpen: true,
      quickAddOpen: false,
      editingTaskId: undefined,
      draftDate: opts?.dateKey,
      draftTitle: opts?.title,
      draftStartTime: opts?.startTime,
    }),
  closeTaskEditor: () =>
    set({
      taskEditorOpen: false,
      editingTaskId: undefined,
      draftDate: undefined,
      draftTitle: undefined,
      draftStartTime: undefined,
    }),

  editTask: (id) =>
    set({
      editingTaskId: id,
      taskEditorOpen: Boolean(id),
      quickAddOpen: false,
      draftDate: undefined,
      draftTitle: undefined,
      draftStartTime: undefined,
    }),

  setFocusModeOpen: (v) => set({ focusModeOpen: v }),
  selectDate: (key) => set({ selectedDateKey: key }),
  setCalendarAnchor: (ms) => set({ calendarAnchorMs: ms }),
  targetNote: (id) => set({ targetNoteId: id }),
  targetHabit: (id) => set({ targetHabitId: id }),

  pushToast: (title, body, kind = 'info', action) => {
    const id = `t${++toastSeq}`
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, title, body, kind, action }] }))
    window.setTimeout(
      () => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
      action ? 8000 : 4500,
    )
  },

  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))
