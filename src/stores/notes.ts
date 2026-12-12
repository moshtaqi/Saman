import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { ID, Note } from '@/types'
import { nanoid } from '@/lib/nanoid'
import { debouncedNotesStorage } from '@/lib/debouncedNotesStorage'

interface NotesState {
  notes: Note[]
  addNote: (input?: Partial<Pick<Note, 'title' | 'body'>>) => Note
  updateNote: (id: ID, patch: Partial<Note>) => void
  removeNote: (id: ID) => void
  /** put a removed note back where it was (undo) */
  restoreNote: (note: Note, index: number) => void
}

export const useNotesStore = create<NotesState>()(
  persist(
    (set) => ({
      notes: [],
      addNote: (input) => {
        const now = Date.now()
        const note: Note = {
          id: nanoid(),
          title: input?.title ?? '',
          body: input?.body ?? '',
          pinned: false,
          createdAt: now,
          updatedAt: now,
        }
        set((s) => ({ notes: [note, ...s.notes] }))
        return note
      },
      updateNote: (id, patch) =>
        set((s) => ({
          notes: s.notes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n)),
        })),
      removeNote: (id) => set((s) => ({ notes: s.notes.filter((n) => n.id !== id) })),
      restoreNote: (note, index) =>
        set((s) => {
          const notes = [...s.notes]
          notes.splice(Math.max(0, Math.min(index, notes.length)), 0, note)
          return { notes }
        }),
    }),
    {
      name: 'sam:notes', storage: createJSONStorage(() => debouncedNotesStorage), version: 2,
      migrate: (persisted) => ({ ...(persisted as Partial<NotesState>), notes: (persisted as Partial<NotesState>)?.notes ?? [] }),
    },
  ),
)
