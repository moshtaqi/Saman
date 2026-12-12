import { useEffect, useState } from 'react'
import { remainingSeconds, totalSecondsOf } from '@/stores/pomodoro'

/** Re-renders once per second while a pomodoro phase is running. */
export function usePomodoroClock(running: boolean): number {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(id)
  }, [running])

  return now
}

export function formatClock(totalSec: number): string {
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  const mm = String(m).padStart(2, '0')
  const ss = String(s).padStart(2, '0')
  return `${mm}:${ss}`
}

export { remainingSeconds, totalSecondsOf }
