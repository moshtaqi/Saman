import { describe, expect, it } from 'vitest'
import calendarData from './calendar-data.cjs'

const { normalizeRows, isValidCachedYear } = calendarData

describe('desktop calendar data', () => {
  it('normalizes yearly events, removes upstream prefixes, and deduplicates rows', () => {
    const rows = [
      { day_id: '14050314', year: 1405, month: 3, day: 14, event: '14 خردادرحلت حضرت امام خمینی', is_holiday: 1 },
      { day_id: '14050314', year: 1405, month: 3, day: 14, event: '14 خردادرحلت حضرت امام خمینی', is_holiday: 1 },
      ...Array.from({ length: 20 }, (_, index) => ({
        day_id: `140504${String(index + 1).padStart(2, '0')}`,
        year: 1405,
        month: 4,
        day: index + 1,
        event: `${index + 1} تیررویداد آزمایشی ${index + 1}`,
        is_holiday: 0,
      })),
    ]

    const data = normalizeRows(rows, 1405, 11, { sha256: 'a'.repeat(64), etag: 'fixture' })
    expect(data.events['1405-03-14']).toEqual([
      { title: 'رحلت حضرت امام خمینی', kind: 'official', isHoliday: true },
    ])
    expect(data.eventCount).toBe(21)
    expect(data.holidayCount).toBe(1)
    expect(isValidCachedYear(data, 1405)).toBe(true)
  })

  it('rejects a suspicious or empty yearly dataset', () => {
    expect(() => normalizeRows([], 1405, 11)).toThrow('failed validation')
  })

  it('cannot tell an empty year from a corrupt one, which is why the service checks first', () => {
    // The upstream database declares 1370-1420 but carries no rows at all for
    // 1390-1399. At this layer that is indistinguishable from a truncated
    // download - both land in the same failure - so calendar-service.cjs tests
    // for an empty row set before calling in, and reports the gap honestly
    // instead of telling the user their download was invalid.
    expect(() => normalizeRows([], 1395, 11, { sha256: 'a'.repeat(64) })).toThrow(/failed validation/)
  })
})
