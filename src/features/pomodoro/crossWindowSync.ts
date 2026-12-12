import { usePomodoroStore } from '@/stores/pomodoro'

/**
 * Keeps the timer identical in every window showing it.
 *
 * The overlay card is a second webview, which means a second copy of the store:
 * same localStorage, separate memory. Without this, the two drift the moment a
 * phase changes — the main window would roll into a break while the card sat on
 * a finished focus session.
 *
 * Only the main window runs the pomodoro engine (see `main.tsx`), so traffic is
 * one-directional most of the time: the engine writes, the card reads. The card
 * does issue commands, though — start, pause, skip — and those land in the same
 * persisted slice, so the sync has to run at both ends.
 *
 * Two mechanisms on purpose. The `storage` event is the fast path and fires
 * within a frame, but it is delivered only to *other* documents and has been
 * unreliable across embedded webviews; the poll is a cheap safety net that
 * compares a signature rather than rehydrating blindly. A timer is not worth
 * being clever about.
 */
const KEY = 'sam:pomodoro'
const POLL_MS = 2000

/** The only fields worth reacting to; the rest do not change how time reads. */
function signatureOf(raw: string | null): string {
  if (!raw) return ''
  try {
    const state = JSON.parse(raw)?.state ?? {}
    return [state.phase, state.endAt ?? '', state.pausedRemainingSec ?? '', state.cycleCount ?? ''].join('|')
  } catch {
    return ''
  }
}

function localSignature(): string {
  const s = usePomodoroStore.getState()
  return [s.phase, s.endAt ?? '', s.pausedRemainingSec ?? '', s.cycleCount ?? ''].join('|')
}

export function startPomodoroSync(): () => void {
  if (typeof window === 'undefined') return () => {}

  const pull = () => void usePomodoroStore.persist?.rehydrate()

  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY) pull()
  }
  window.addEventListener('storage', onStorage)

  const poll = window.setInterval(() => {
    try {
      if (signatureOf(localStorage.getItem(KEY)) !== localSignature()) pull()
    } catch {
      /* a storage that refuses to be read cannot be synced from */
    }
  }, POLL_MS)

  return () => {
    window.removeEventListener('storage', onStorage)
    window.clearInterval(poll)
  }
}
