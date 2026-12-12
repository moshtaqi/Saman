import { describe, expect, it } from 'vitest'
import { dayCharacter } from '@/lib/dayCharacter'
import { fromJalaliParts, toKey } from '@/lib/date/service'

const key = (jy: number, jm: number, jd: number) => toKey(fromJalaliParts(jy, jm, jd))

describe('dayCharacter', () => {
  it('is stable for a given date', () => {
    const a = dayCharacter(key(1405, 5, 12))
    const b = dayCharacter(key(1405, 5, 12))
    expect(a).toEqual(b)
  })

  it('varies between neighbouring days', () => {
    const days = [10, 11, 12, 13, 14, 15, 16].map((d) => dayCharacter(key(1405, 5, d)))
    const signatures = new Set(days.map((d) => `${d.chipTilt}|${d.chipShadow}|${d.slashOffset}`))
    // a week should not render as one repeated composition
    expect(signatures.size).toBeGreaterThan(3)
  })

  it('keeps every generated value inside the layout ranges', () => {
    for (let d = 1; d <= 29; d++) {
      const c = dayCharacter(key(1405, 7, d))
      expect(c.chipTilt).toBeGreaterThanOrEqual(-2)
      expect(c.chipTilt).toBeLessThanOrEqual(2)
      expect(c.slashOffset).toBeGreaterThanOrEqual(18)
      expect(c.slashOffset).toBeLessThanOrEqual(43)
      expect(c.greetingTilt).toBeGreaterThanOrEqual(-1)
      expect(c.greetingTilt).toBeLessThanOrEqual(1)
    }
  })

  it('marks Nowruz and Yalda with their own greeting', () => {
    expect(dayCharacter(key(1405, 1, 1)).greetingOverride).toBe('نوروز مبارک')
    expect(dayCharacter(key(1405, 1, 1)).occasionLabel).toBe('نوروز')
    expect(dayCharacter(key(1405, 9, 30)).occasionLabel).toBe('شب یلدا')
  })

  it('colours an ordinary official holiday without inventing a greeting', () => {
    const c = dayCharacter(key(1405, 5, 12), [{ title: 'تعطیل رسمی', kind: 'official', isHoliday: true }])
    expect(c.band).toBe('var(--c-pink)')
    expect(c.greetingOverride).toBeUndefined()
  })

  it('leaves a plain day on the default band', () => {
    expect(dayCharacter(key(1405, 5, 12)).band).toBe('var(--c-accent)')
  })
})
