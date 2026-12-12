import type { StateStorage } from 'zustand/middleware'

let pending: { name: string; value: string } | undefined
let timer: number | undefined

export function flushNotesPersistence() {
  if (!pending) return
  localStorage.setItem(pending.name, pending.value)
  pending = undefined
  if (timer !== undefined) window.clearTimeout(timer)
  timer = undefined
}

export const debouncedNotesStorage: StateStorage = {
  getItem: (name) => localStorage.getItem(name),
  setItem: (name, value) => {
    pending = { name, value }
    if (timer !== undefined) window.clearTimeout(timer)
    timer = window.setTimeout(flushNotesPersistence, 300)
  },
  removeItem: (name) => {
    if (pending?.name === name) pending = undefined
    localStorage.removeItem(name)
  },
}

window.addEventListener('pagehide', flushNotesPersistence)
