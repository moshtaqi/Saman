/**
 * Invented data for screenshots and browser tests: a month in the life of
 * somebody who does not exist. Returns localStorage entries, dated around `now`.
 */
const DAY = 86_400_000

const keyFormat = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', {
  year: 'numeric', month: '2-digit', day: '2-digit',
})

export function demoData(now = new Date()) {
  const noon = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12)
  const at = (offset) => new Date(noon.getFullYear(), noon.getMonth(), noon.getDate() + offset, 12)
  const key = (offset) => {
    const p = Object.fromEntries(keyFormat.formatToParts(at(offset)).map((x) => [x.type, x.value]))
    return `${p.year}-${p.month}-${p.day}`
  }
  /** 0 = شنبه */
  const weekday = (offset) => (at(offset).getDay() + 1) % 7

  const tasks = {}
  const doneOccurrences = {}
  const add = (id, title, offset, extra = {}) => {
    tasks[id] = {
      id, title, date: key(offset), priority: 'medium', status: 'todo', tags: [], actualDuration: 0,
      recurrence: { type: 'none' }, excludedDates: [], createdAt: noon.getTime() + offset * DAY, updatedAt: noon.getTime(), ...extra,
    }
  }

  add('read', 'خواندن ۲۰ صفحه کتاب', -20, { startTime: '07:30', endTime: '08:00', tags: ['شخصی'], recurrence: { type: 'daily' } })
  add('standup', 'هماهنگی کوتاه تیم', -20, { startTime: '09:00', endTime: '09:15', tags: ['کار'], recurrence: { type: 'weekdays', weekdays: [0, 1, 2, 3, 4] } })
  add('plants', 'آب دادن گلدان‌ها', -14, { tags: ['خانه'], recurrence: { type: 'weekly' }, priority: 'low' })
  add('rent', 'پرداخت اجاره', -11, { tags: ['خانه'], recurrence: { type: 'monthly' }, priority: 'high' })
  add('poster', 'طراحی پوستر جشنواره', 0, {
    startTime: '10:00', endTime: '12:00', priority: 'urgent', tags: ['کار', 'طراحی'], status: 'doing', actualDuration: 50,
    subtasks: [
      { id: 'a', title: 'انتخاب قلم', done: true }, { id: 'b', title: 'سه طرح اولیه', done: true },
      { id: 'c', title: 'نسخهٔ نهایی برای چاپ', done: false },
    ],
  })
  add('lunch', 'ناهار با نگار', 0, { startTime: '13:00', endTime: '14:00', tags: ['شخصی'] })
  add('review', 'بازبینی متن مقاله', 0, { startTime: '15:30', endTime: '16:30', priority: 'high', tags: ['کار'] })
  add('bread', 'خرید نان و میوه', 0, { priority: 'low', tags: ['خانه'], status: 'done', completedAt: noon.getTime() })
  add('mail', 'پاسخ به ایمیل چاپخانه', -1, { tags: ['کار'] })
  add('dentist', 'نوبت دندان‌پزشک', 2, { startTime: '17:00', endTime: '17:45', priority: 'high', tags: ['شخصی'] })
  add('print', 'تحویل پوستر به چاپخانه', 3, { startTime: '11:00', endTime: '12:00', priority: 'urgent', tags: ['کار', 'طراحی'] })
  add('film', 'تماشای فیلم با خانواده', 5, { startTime: '20:00', endTime: '22:00', tags: ['شخصی'] })
  add('talk', 'آماده کردن ارائه', 4, { startTime: '14:00', endTime: '16:00', priority: 'high', tags: ['کار'] })
  add('walk', 'پیاده‌روی در پارک', 1, { startTime: '18:00', endTime: '19:00', tags: ['سلامتی'] })
  for (let d = 1; d <= 9; d++) {
    if (d !== 4) doneOccurrences[`read|${key(-d)}`] = true
    if (weekday(-d) < 5 && d !== 6) doneOccurrences[`standup|${key(-d)}`] = true
  }
  doneOccurrences[`read|${key(0)}`] = true
  doneOccurrences[`standup|${key(0)}`] = true

  const habit = (id, title, emoji, skip, frequency = { type: 'daily' }) => ({
    id, title, emoji, frequency, createdAt: noon.getTime() - 40 * DAY,
    completions: Array.from({ length: 35 }, (_, i) => i).filter((i) => !skip(i)).map((i) => key(-i)).sort(),
  })
  const habits = [
    habit('water', 'هشت لیوان آب', '💧', (i) => i === 0 || i % 9 === 8),
    habit('sport', 'ورزش صبحگاهی', '🏃', (i) => i % 5 === 3),
    habit('write', 'نوشتن روزانه', '✍️', (i) => i === 0 || i % 4 === 3),
  ]

  const sessions = []
  const perDay = [2, 4, 3, 0, 5, 3, 4, 2, 0, 4, 6, 3, 2, 4]
  perDay.forEach((count, d) => {
    for (let i = 0; i < count; i++) {
      const startedAt = at(-d).getTime() - (4 * 60 - i * 35) * 60_000
      sessions.push({ id: `s${d}-${i}`, taskId: i % 2 ? 'poster' : undefined, mode: 'focus', startedAt, endedAt: startedAt + 25 * 60_000, durationSec: 1500, completed: true })
    }
  })

  const note = (id, title, body, offset, pinned = false) => ({ id, title, body, pinned, createdAt: noon.getTime() + offset * DAY, updatedAt: noon.getTime() + offset * DAY })
  const notes = [
    note('n1', 'ایده‌های پوستر', 'رنگ زمینه زرد تخت، عنوان بزرگ و کمی کج.\n\n• تاریخ باید از سه متری خوانده شود\n• نشان حامیان فقط پایین کار\n• یک نسخهٔ سیاه‌وسفید هم برای روزنامه', 0, true),
    note('n2', 'کتاب‌هایی برای زمستان', 'سمفونی مردگان\nشازده احتجاب\nچراغ‌ها را من خاموش می‌کنم', -2),
    note('n3', 'سؤال‌های چاپخانه', 'وزن کاغذ؟\nزمان تحویل؟\nنمونهٔ رنگ پیش از چاپ', -3),
  ]

  const slice = (state, version = 2) => JSON.stringify({ state, version })
  return {
    'sam:tasks': slice({ tasks, doneOccurrences }),
    'sam:habits': slice({ habits }),
    'sam:sessions': slice({ sessions }),
    'sam:notes': slice({ notes }),
  }
}
