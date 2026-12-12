import { describe, expect, it } from 'vitest'
import { parseQuickAdd } from '@/lib/nlp/quickAdd'

// ۱۴۰۵/۰۶/۰۴ = چهارشنبه
const BASE = '1405-06-04'

describe('Persian quick-add parser', () => {
  it('parses «مطالعه فردا ساعت ۸ به مدت ۲ ساعت»', () => {
    const r = parseQuickAdd('مطالعه فردا ساعت ۸ به مدت ۲ ساعت', BASE)
    expect(r.title).toBe('مطالعه')
    expect(r.date).toBe('1405-06-05')
    expect(r.startTime).toBe('08:00')
    expect(r.durationMin).toBe(120)
  })

  it('parses persian digits and explicit clock time', () => {
    const r = parseQuickAdd('جلسه تیمی امروز ۱۴:۳۰', BASE)
    expect(r.title).toBe('جلسه تیمی')
    expect(r.date).toBe(BASE)
    expect(r.startTime).toBe('14:30')
  })

  it('parses priority and tags', () => {
    const r = parseQuickAdd('تمرین !مهم #ورزش #سلامتی', BASE)
    expect(r.priority).toBe('high')
    expect(r.tags).toEqual(['ورزش', 'سلامتی'])
    expect(r.title).toBe('تمرین')
  })

  it('parses «پس‌فردا» and minutes', () => {
    const r = parseQuickAdd('بازبینی کد پس\u200cفردا ساعت ۱۰ به مدت ۴۵ دقیقه', BASE)
    expect(r.date).toBe('1405-06-06')
    expect(r.durationMin).toBe(45)
  })

  it('parses weekday names as next occurrence', () => {
    // از چهارشنبه، «شنبه» بعدی = ۱۴۰۵/۰۶/۰۷
    const r = parseQuickAdd('خرید هفتگی شنبه', BASE)
    expect(r.date).toBe('1405-06-07')
    expect(r.title).toBe('خرید هفتگی')
  })

  it('parses عصر as afternoon', () => {
    const r = parseQuickAdd('قدم زدن امروز ساعت ۵ عصر', BASE)
    expect(r.startTime).toBe('17:00')
  })

  it('falls back to title-only when nothing matches', () => {
    const r = parseQuickAdd('فقط یک کار ساده', BASE)
    expect(r.title).toBe('فقط یک کار ساده')
    expect(r.startTime).toBeUndefined()
    expect(r.date).toBe(BASE)
  })

  it('parses a relative Persian time phrase', () => {
    const now = new Date(2026, 7, 28, 10, 0, 0)
    const r = parseQuickAdd('تماس نیم ساعت دیگر', undefined, now)
    expect(r.title).toBe('تماس')
    expect(r.startTime).toBe('10:30')
  })

  it('parses a recurring named weekday', () => {
    const r = parseQuickAdd('مرور هفتگی هر دوشنبه ساعت ۹', BASE)
    expect(r.title).toBe('مرور هفتگی')
    expect(r.recurrence).toEqual({ type: 'weekdays', weekdays: [2] })
    expect(r.startTime).toBe('09:00')
  })
})
