import type { DateKey, Priority, RecurrenceRule, TimeString } from '@/types'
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

/** Jalali weekday names → index (شنبه = 0). */
const WEEKDAY_WORDS: Array<[string[], number]> = [
  [['شنبه'], 0],
  [['یکشنبه', 'یک شنبه'], 1],
  [['دوشنبه', 'دو شنبه'], 2],
  [['سه\u200cشنبه', 'سه شنبه'], 3],
  [['چهارشنبه', 'چهار شنبه'], 4],
  [['پنجشنبه', 'پنج شنبه', 'پنج\u200cشنبه'], 5],
  [['جمعه'], 6],
]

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

  // time: ساعت X | X:YY | X YY صبح/عطر... keep simple: "ساعت ۸" or "۸:۳۰"
  const timeMatch = result.startTime ? null : text.match(/(?:ساعت\s*)?(\d{1,2})(?::(\d{1,2}))?\s*(صبح|ظهر|عصر|شب)?/)
  let consumedTime = ''
  if (timeMatch && (text.includes('ساعت') || timeMatch[2] !== undefined || timeMatch[3])) {
    let h = parseInt(timeMatch[1], 10)
    const m = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0
    const period = timeMatch[3]
    if ((period === 'عصر' || period === 'شب' || period === 'ظهر') && h < 12) h += 12
    if (h >= 0 && h <= 23 && m >= 0 && m < 60) {
      result.startTime = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
      consumedTime = timeMatch[0]
    }
  }
  if (consumedTime) text = text.replace(consumedTime, ' ')

  // duration: به مدت ۲ ساعت | ۴۵ دقیقه | نیم ساعت
  const durH = text.match(/(?:به\s*مدت\s*)?(\d+(?:\.\d+)?)\s*(?:ساعت)/)
  const durM = text.match(/(?:به\s*مدت\s*)?(\d+)\s*(?:دقیقه)/)
  const durHalf = /نیم\s*ساعت/.exec(text)
  let minutes = 0
  if (durHalf) {
    minutes = 30
    text = text.replace(durHalf[0], ' ')
  }
  if (durM) {
    minutes += parseInt(durM[1], 10)
    text = text.replace(durM[0], ' ')
  } else if (durH) {
    minutes += Math.round(parseFloat(durH[1]) * 60)
    text = text.replace(durH[0], ' ')
  }
  if (minutes > 0) result.durationMin = Math.min(minutes, 24 * 60)

  // recurrence: remove it before ordinary weekday matching, but keep the first
  // occurrence on the next matching day.
  const everyDay = text.match(/هر\s*روز/)
  if (everyDay) {
    result.recurrence = { type: 'daily' }
    text = text.replace(everyDay[0], ' ')
  } else {
    outerRecurring: for (const [names, idx] of WEEKDAY_WORDS) {
      for (const name of names) {
        const recurring = new RegExp(`هر\\s*${name}`, 'u')
        const match = text.match(recurring)
        if (!match) continue
        result.recurrence = { type: 'weekdays', weekdays: [idx as 0 | 1 | 2 | 3 | 4 | 5 | 6] }
        const current = jalaliWeekdayIndex(base)
        let delta = idx - current
        if (delta <= 0) delta += 7
        result.date = addDaysToKey(base, delta)
        text = text.replace(match[0], ' ')
        break outerRecurring
      }
    }
  }

  const everyWeek = text.match(/هر\s*هفته/)
  if (everyWeek) {
    result.recurrence = { type: 'weekly' }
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
  if ((!result.date || result.date === base) && !result.recurrence) {
    // weekday name like «شنبه» — next occurrence of that weekday
    outer: for (const [names, idx] of WEEKDAY_WORDS) {
      for (const name of names) {
        const re = new RegExp(name, 'u')
        if (re.test(text)) {
          const current = jalaliWeekdayIndex(base)
          let delta = idx - current
          if (delta <= 0) delta += 7
          result.date = addDaysToKey(base, delta)
          text = text.replace(re, ' ')
          break outer
        }
      }
    }
  }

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
