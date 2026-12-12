import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/cn'
import { faNum } from '@/lib/fa'
import { useSettingsStore } from '@/stores/settings'
import { PHASE_LABELS, usePomodoroStore, type Phase } from '@/stores/pomodoro'
import { IconCheck, IconTarget, IconX } from '@/components/icons'

/**
 * Announces a phase the clock started on its own.
 *
 * When a focus session ran out the break simply began — no sound, no card,
 * nothing on screen unless you happened to be watching the timer. You would
 * come back and find a break half spent, or worse, still be working through it.
 *
 * Only automatic transitions raise this. Skipping is deliberate and needs no
 * interruption.
 */

/** How long the card stays before retiring itself. */
const DWELL_MS = 9000

interface Shown {
  id: number
  from: Phase
  to: Phase
}

/**
 * A short, soft two-note chime, synthesised rather than shipped.
 *
 * A file would be another asset to bundle and license; two sine partials with a
 * slow attack and a long exponential tail give a rounded bell with no click at
 * either end. Kept quiet on purpose — this interrupts someone who is
 * concentrating, so it should read as a nudge, not an alarm.
 */
function playChime(): void {
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return
    const ctx = new Ctor()
    const now = ctx.currentTime
    // a perfect fifth, low enough not to be shrill
    const voices: Array<[number, number]> = [
      [528, 0],
      [792, 0.16],
    ]
    for (const [frequency, delay] of voices) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = frequency
      const start = now + delay
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(0.11, start + 0.05)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.5)
      osc.connect(gain).connect(ctx.destination)
      osc.start(start)
      osc.stop(start + 1.6)
    }
    // release the hardware once the tail has died
    window.setTimeout(() => void ctx.close().catch(() => {}), 2200)
  } catch {
    /* audio is a courtesy; a device that refuses it must not break the timer */
  }
}

const COPY: Record<Phase, { title: string; body: string }> = {
  focus: { title: 'وقت تمرکز', body: 'جلسهٔ تمرکز شروع شد.' },
  shortBreak: { title: 'استراحت کوتاه شروع شد', body: 'چند دقیقه از صفحه فاصله بگیر.' },
  longBreak: { title: 'استراحت بلند شروع شد', body: 'یک استراحت حسابی بکن.' },
  idle: { title: 'استراحت تمام شد', body: 'هر وقت آماده بودی، جلسهٔ بعدی را شروع کن.' },
}

export function PhaseAlert() {
  const transition = usePomodoroStore((s) => s.lastTransition)
  const cfg = useSettingsStore((s) => s.pomodoro)
  const [shown, setShown] = useState<Shown | null>(null)
  const lastSeen = useRef<number | undefined>(undefined)

  useEffect(() => {
    if (!transition || transition.id === lastSeen.current) return
    lastSeen.current = transition.id
    setShown({ id: transition.id, from: transition.from, to: transition.to })
    playChime()
  }, [transition])

  useEffect(() => {
    if (!shown) return
    const timer = window.setTimeout(() => setShown(null), DWELL_MS)
    return () => window.clearTimeout(timer)
  }, [shown])

  if (!shown) return null

  const copy = COPY[shown.to]
  const isBreak = shown.to === 'shortBreak' || shown.to === 'longBreak'
  const minutes =
    shown.to === 'shortBreak' ? cfg.shortBreakMin : shown.to === 'longBreak' ? cfg.longBreakMin : undefined

  return (
    <div
      dir="rtl"
      role="status"
      aria-live="polite"
      // Physically bottom-right, not logically: `end` resolves to the LEFT in an
      // RTL document, which put it on the wrong side. System notifications sit
      // bottom-right on Windows whatever the language, so this follows the OS
      // rather than the text direction.
      className="fixed bottom-5 right-5 z-[80] w-[min(21rem,calc(100vw-2.5rem))] animate-toast-in"
    >
      <div
        className={cn(
          'border-3 border-black bg-card shadow-[8px_8px_0_#000]',
          isBreak ? 'shadow-[8px_8px_0_var(--c-mint)]' : 'shadow-[8px_8px_0_var(--c-accent)]',
        )}
      >
        <div
          className={cn(
            'flex items-center justify-between gap-3 border-b-3 border-black px-4 py-2',
            isBreak ? 'bg-[var(--c-mint)] text-black' : 'bg-[var(--c-accent)] text-accent-ink',
          )}
        >
          <span className="flex items-center gap-2 text-xs font-black">
            {isBreak ? <IconCheck width={15} height={15} strokeWidth={3} /> : <IconTarget width={15} height={15} />}
            {PHASE_LABELS[shown.from]} تمام شد
          </span>
          <button
            onClick={() => setShown(null)}
            aria-label="بستن اعلان"
            className="flex h-6 w-6 shrink-0 items-center justify-center border-2 border-black hover:bg-black hover:text-[var(--c-bone)]"
          >
            <IconX width={12} height={12} strokeWidth={3} />
          </button>
        </div>

        <div className="px-4 py-3">
          <p className="text-base font-black text-ink">{copy.title}</p>
          <p className="mt-1 text-xs font-bold leading-relaxed text-ink-2">{copy.body}</p>
          {minutes !== undefined && (
            <p className="mt-2.5 inline-block border-2 border-line-strong px-2.5 py-1 text-[11px] font-black tabular-nums text-ink">
              {faNum(minutes)} دقیقه
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
