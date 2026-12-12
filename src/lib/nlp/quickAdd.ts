import type { DateKey, JalaliWeekday, Priority, RecurrenceRule, TimeString } from '@/types'
import { addDaysToKey, jalaliWeekdayIndex, todayKey, toKey } from '@/lib/date/service'
import { faNum } from '@/lib/fa'

/**
 * Lightweight natural-language parser for the quick-add box.
 * Understands fragments like:
 *   «مطالعه فردا ساعت ۸ به مدت ۲ ساعت»
 *   «جلسه تیمی امروز ۱۴:۳۰ !فوری #کار»
 *
 * Architecture note: returns a partial task draft; unknown words stay in
 * title. Extendable with more patterns without changing callers.
 */
export interface QuickAddResult {
  title: string
  date: DateKey
  startTime?: TimeString
  durationMin?: number
  priority?: Priority
  recurrence?: RecurrenceRule
  tags: string[]
}

const DAY_WORDS: Array<[RegExp, (key: DateKey) => DateKey]> = [
  [/امروز/, (k) => k],
  [/پس[\s\u200c]*فردا/, (k) => addDaysToKey(k, 2)],
  [/فردا/, (k) => addDaysToKey(k, 1)],
  [/دیروز/, (k) => addDaysToKey(k, -1)],
  [/هفته\s*بعد/, (k) => addDaysToKey(k, 7)],
]

/**
 * Jalali weekday names → index (شنبه = 0). Five of the names end in «شنبه», so
 * the bare one is tried last or it would claim all of them.
 */
const WEEKDAY_WORDS: Array<[string, JalaliWeekday]> = [
  ['یک[\\s\\u200c]*شنبه', 1],
  ['دو[\\s\\u200c]*شنبه', 2],
  ['سه[\\s\\u200c]*شنبه', 3],
  ['چهار[\\s\\u200c]*شنبه', 4],
  ['پنج[\\s\\u200c]*شنبه', 5],
  ['شنبه', 0],
  ['جمعه', 6],
]

/** Finds a weekday name standing as its own word, optionally after «هر». */
function matchWeekday(text: string, prefix = ''): { text: string; weekday: JalaliWeekday } | null {
  for (const [name, weekday] of WEEKDAY_WORDS) {
    const match = text.match(new RegExp(`(?<!\\p{L})${prefix}${name}(?!\\p{L})`, 'u'))
    if (match) return { text: match[0], weekday }
  }
  return null
}

/** Days until `weekday`; a bare name said on that same day means the next one. */
function daysUntil(base: DateKey, weekday: number, allowToday: boolean): number {
  const delta = (weekday - jalaliWeekdayIndex(base) + 7) % 7
  return delta === 0 && !allowToday ? 7 : delta
}

/** 24-hour value of a spoken hour. «شب» runs past midnight: ۱۲ is 0, ۲ is 2. */
function toHour24(hour: number, period?: string): number {
  switch (period) {
    case 'صبح':
      return hour === 12 ? 0 : hour
    case 'ظهر':
      return hour < 5 ? hour + 12 : hour
    case 'شب':
      return hour === 12 ? 0 : hour >= 5 && hour < 12 ? hour + 12 : hour
    case undefined:
      return hour
    default: // عصر، بعدازظهر
      return hour < 12 ? hour + 12 : hour
  }
}

function normalizeDigits(s: string): string {
  return s.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
}

export function parseQuickAdd(raw: string, baseDate?: DateKey, now = new Date()): QuickAddResult {
  let text = normalizeDigits(raw).trim()
  const base = baseDate ?? todayKey()
  const result: QuickAddResult = {
    title: '',
    date: base,
    tags: [],
  }

  // relative clock: «نیم ساعت دیگر»، «۲۰ دقیقه دیگر»، «۲ ساعت دیگر»
  const relativeMatch = text.match(/(?:(نیم)|([\d.]+))\s*(دقیقه|ساعت)\s*(?:دیگر|بعد)/)
  if (relativeMatch) {
    const amount = relativeMatch[1] ? 0.5 : Number(relativeMatch[2])
    const relativeMinutes = relativeMatch[3] === 'ساعت' ? Math.round(amount * 60) : Math.round(amount)
    if (relativeMinutes > 0 && relativeMinutes <= 24 * 60) {
      const target = new Date(now.getTime() + relativeMinutes * 60_000)
      result.date = toKey(target)
      result.startTime = `${String(target.getHours()).padStart(2, '0')}:${String(target.getMinutes()).padStart(2, '0')}`
      text = text.replace(relativeMatch[0], ' ')
    }
  }

  // priority: leading/trailing !فوری !زیاد ...
  const prioMap: Array<[RegExp, Priority]> = [
    [/!\s*(فوری|بحرانی)/, 'urgent'],
    [/!\s*(مهم|زیاد|بالا)/, 'high'],
    [/!\s*(متوسط)/, 'medium'],
    [/!\s*(کم)/, 'low'],
  ]
  for (const [re, p] of prioMap) {
    const m = text.match(re)
    if (m) {
      result.priority = p
      text = text.replace(m[0], ' ')
      break
    }
  }

  // tags: #برنامه‌ریزی
  text = text.replace(/#([\p{L}\p{N}_-]+)/gu, (_, tag: string) => {
    result.tags.push(tag.trim())
    return ' '
  })

  // duration: «به مدت ۲ ساعت»، «۴۵ دقیقه»، «نیم ساعت». Read before the clock,
  // so the number in «۲ ساعت» is never mistaken for «ساعت ۲».
  let minutes = 0
  const half = text.match(/(?:به\s*مدت\s*)?نیم\s*ساعت/)
  if (half) {
    minutes += 30
    text = text.replace(half[0], ' ')
  }
  const hours = text.match(/(?:به\s*مدت\s*)?(?<![\d:.])(\d+(?:\.\d+)?)\s*ساعت(?!\s*\d)/)
  if (hours) {
    minutes += Math.round(parseFloat(hours[1]) * 60)
    text = text.replace(hours[0], ' ')
  }
  const mins = text.match(/(?:به\s*مدت\s*|و\s*)?(?<![\d:.])(\d+)\s*دقیقه/)
  if (mins) {
    minutes += parseInt(mins[1], 10)
    text = text.replace(mins[0], ' ')
  }
  if (minutes > 0) result.durationMin = Math.min(minutes, 24 * 60)

  // time: «ساعت ۸»، «۸:۳۰»، «۵ عصر» — a bare number is part of the title
  let pastMidnight = false
  if (!result.startTime) {
    const period = '(?:\\s*(صبح|ظهر|بعد\\s*از\\s*ظهر|عصر|شب)(?!\\p{L}))'
    const time =
      text.match(new RegExp(`ساعت\\s*(\\d{1,2})(?::(\\d{1,2}))?${period}?`, 'u')) ??
      text.match(new RegExp(`(\\d{1,2}):(\\d{1,2})${period}?`, 'u')) ??
      text.match(new RegExp(`(\\d{1,2})()${period}`, 'u'))
    if (time) {
      const hour = toHour24(parseInt(time[1], 10), time[3])
      const minute = time[2] ? parseInt(time[2], 10) : 0
      if (hour <= 23 && minute < 60) {
        result.startTime = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
        pastMidnight = time[3] === 'شب' && hour < 5
        text = text.replace(time[0], ' ')
      }
    }
  }

  // recurrence: removed before ordinary weekday matching
  const everyDay = text.match(/هر\s*روز/)
  const everyWeekday = everyDay ? null : matchWeekday(text, 'هر\\s*')
  if (everyDay) {
    result.recurrence = { type: 'daily' }
    text = text.replace(everyDay[0], ' ')
  } else if (everyWeekday) {
    result.recurrence = { type: 'weekdays', weekdays: [everyWeekday.weekday] }
    result.date = addDaysToKey(base, daysUntil(base, everyWeekday.weekday, true))
    text = text.replace(everyWeekday.text, ' ')
  }

  const everyWeek = text.match(/هر\s*هفته/)
  if (everyWeek) {
    result.recurrence ??= { type: 'weekly' }
    text = text.replace(everyWeek[0], ' ')
  }

  // day references
  for (const [re, shift] of DAY_WORDS) {
    const m = text.match(re)
    if (m) {
      result.date = shift(base)
      text = text.replace(m[0], ' ')
      break
    }
  }
  const weekly = result.recurrence?.type === 'weekly'
  if (result.date === base && (!result.recurrence || weekly)) {
    const named = matchWeekday(text)
    if (named) {
      result.date = addDaysToKey(base, daysUntil(base, named.weekday, weekly))
      text = text.replace(named.text, ' ')
    }
  }
  // «۱۲ شب» and «۲ شب» belong to the night of the day that was named
  if (pastMidnight) result.date = addDaysToKey(result.date, 1)

  // explicit date patterns can be added here without changing callers.
  result.title = text.replace(/\s+/g, ' ').trim()
  return result
}

export function describeQuickAdd(r: QuickAddResult): string {
  const parts: string[] = []
  if (r.startTime) parts.push(`ساعت ${faNum(r.startTime)}`)
  if (r.durationMin) parts.push(`مدت ${faNum(r.durationMin)} دقیقه`)
  return parts.join(' • ')
}
