import type { Occasion } from '@/types'
import { getJalaliParts } from '@/lib/date/service'

/**
 * The poster's character for a given day.
 *
 * The dashboard is the first thing seen every morning and it used to be byte
 * identical forever. This varies the composition inside the existing grammar —
 * angles, which accent backs the day chip, where the slash sits — from a hash of
 * the date, so the page is never quite the same twice but never random either:
 * the same date always renders the same way.
 *
 * A handful of dates the calendar already knows about override the whole thing.
 */
export interface DayCharacter {
  /** rotation of the day-number chip, degrees */
  chipTilt: number
  /** colour printed behind the day chip as its offset shadow */
  chipShadow: string
  /** the band across the top of the poster */
  band: string
  /** rotation of the greeting block */
  greetingTilt: number
  /** rotation of the giant year numeral */
  yearTilt: number
  /** horizontal placement of the underline slash, as a percentage */
  slashOffset: number
  slashTilt: number
  /** set when the day is an occasion the app recognises by name */
  occasionLabel?: string
  /** replaces the time-of-day greeting on a festival */
  greetingOverride?: string
}

// the chip is already accent-coloured, so its offset has to be a contrasting ink
const ACCENTS = ['var(--c-pink)', 'var(--c-cobalt)', 'var(--c-mint)']

/** FNV-1a — small, stable, and dependency-free. */
function hash(input: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/**
 * Festivals worth marking, keyed on the fixed Jalali month/day rather than on
 * the occasion title — the remote calendar's wording changes between releases,
 * the date does not.
 */
const FESTIVALS: Record<string, { band: string; chipShadow: string; greeting: string; label: string }> = {
  '1-1': { band: 'var(--c-mint)', chipShadow: 'var(--c-cobalt)', greeting: 'نوروز مبارک', label: 'نوروز' },
  '1-2': { band: 'var(--c-mint)', chipShadow: 'var(--c-cobalt)', greeting: 'نوروز مبارک', label: 'نوروز' },
  '1-3': { band: 'var(--c-mint)', chipShadow: 'var(--c-cobalt)', greeting: 'نوروز مبارک', label: 'نوروز' },
  '1-13': { band: 'var(--c-mint)', chipShadow: 'var(--c-accent)', greeting: 'سیزده‌بدر خوش', label: 'سیزده‌بدر' },
  '7-16': { band: 'var(--c-accent)', chipShadow: 'var(--c-pink)', greeting: 'مهرگان خجسته', label: 'مهرگان' },
  '9-30': { band: 'var(--c-pink)', chipShadow: 'var(--c-cobalt)', greeting: 'شب یلدا مبارک', label: 'شب یلدا' },
  '11-22': { band: 'var(--c-cobalt)', chipShadow: 'var(--c-accent)', greeting: 'سالگرد انقلاب', label: '۲۲ بهمن' },
  '12-29': { band: 'var(--c-accent)', chipShadow: 'var(--c-pink)', greeting: 'سال نو نزدیک است', label: 'پایان سال' },
}

export function dayCharacter(dateKey: string, occasions: Occasion[] = []): DayCharacter {
  const h = hash(dateKey)
  const { jm, jd } = getJalaliParts(dateKey)

  // deterministic per-date variation inside the committed grammar
  const base: DayCharacter = {
    chipTilt: ((h >>> 2) % 5) - 2,
    chipShadow: ACCENTS[(h >>> 5) % ACCENTS.length],
    band: 'var(--c-accent)',
    greetingTilt: ((h >>> 8) % 3) - 1,
    yearTilt: ((h >>> 11) % 3) - 1,
    slashOffset: 18 + ((h >>> 14) % 26),
    slashTilt: ((h >>> 18) % 5) - 2,
  }

  const festival = FESTIVALS[`${jm}-${jd}`]
  if (festival) {
    return {
      ...base,
      band: festival.band,
      chipShadow: festival.chipShadow,
      greetingOverride: festival.greeting,
      occasionLabel: festival.label,
    }
  }

  // any other official holiday still gets its own colour, just not a greeting
  if (occasions.some((o) => o.isHoliday || o.kind === 'official')) {
    return { ...base, band: 'var(--c-pink)', chipShadow: 'var(--c-accent)' }
  }

  return base
}
