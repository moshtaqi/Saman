const PERSIAN_MONTH_NAMES = [
  ['فروردین'],
  ['اردیبهشت'],
  ['خرداد'],
  ['تیر'],
  ['مرداد', 'اَمرداد'],
  ['شهریور'],
  ['مهر'],
  ['آبان'],
  ['آذر'],
  ['دی'],
  ['بهمن'],
  ['اسفند'],
]

function classifyOccasion(title, isHoliday) {
  if (isHoliday) return 'official'
  if (/شهادت|ولادت|رحلت|وفات|امام|پیامبر|رسول|محرم|صفر|رمضان|شعبان|ذوال|عید|مبعث|غدیر|عرفه|تاسوعا|عاشورا/.test(title)) {
    return 'religious'
  }
  if (/جشن|بزرگداشت|ادب|شعر|کتاب|هنر|سینما|فردوسی|حافظ|سعدی|مولوی|خیام|عطار|زرتشت|کوروش/.test(title)) {
    return 'cultural'
  }
  if (/سالروز|قیام|انقلاب|عملیات|مشروطیت|کودتا|فتح|شهادت/.test(title)) return 'historical'
  return 'national'
}

function cleanEventTitle(row) {
  if (typeof row.event !== 'string') return null
  let title = row.event.replace(/\s+/g, ' ').trim()

  // The upstream database occasionally contains one accidental month-wide
  // concatenation row. Real occasion titles stay comfortably below this limit.
  if (title.length < 2 || title.length > 220) return null

  const monthNames = PERSIAN_MONTH_NAMES[Number(row.month) - 1] ?? []
  for (const monthName of monthNames) {
    const prefix = `${Number(row.day)} ${monthName}`
    if (title.startsWith(prefix)) {
      title = title.slice(prefix.length).trim()
      break
    }
  }

  return title.length >= 2 && title.length <= 180 ? title : null
}

function canonicalEventTitle(title) {
  return title
    .normalize('NFKC')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u064B-\u065F\u0670\u200C\u200D]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleLowerCase('fa')
}

function normalizeRows(rows, year, sourceVersion, sourceIntegrity = {}) {
  const events = {}
  let eventCount = 0
  const holidayDates = new Set()
  const seen = new Set()

  for (const row of rows) {
    const month = Number(row.month)
    const day = Number(row.day)
    const dayId = String(row.day_id ?? '')
    if (Number(row.year) !== year || month < 1 || month > 12 || day < 1 || day > 31) continue
    if (dayId !== `${year}${String(month).padStart(2, '0')}${String(day).padStart(2, '0')}`) continue

    const title = cleanEventTitle(row)
    if (!title) continue

    const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    const duplicateKey = `${dateKey}\u0000${canonicalEventTitle(title)}`
    if (seen.has(duplicateKey)) continue
    seen.add(duplicateKey)

    const isHoliday = Number(row.is_holiday) === 1
    const list = events[dateKey] ?? []
    list.push({ title, kind: classifyOccasion(title, isHoliday), isHoliday })
    events[dateKey] = list
    eventCount += 1
    if (isHoliday) holidayDates.add(dateKey)
  }

  if (eventCount < 20 || eventCount > 2000) {
    throw new Error('Calendar dataset failed validation')
  }

  return {
    schemaVersion: 1,
    year,
    fetchedAt: Date.now(),
    source: {
      id: 'persian-holiday-time-ir',
      title: 'PersianHoliday · داده‌های time.ir',
      url: 'https://github.com/samanzamani/PersianHoliday',
      version: Number(sourceVersion),
      sha256: sourceIntegrity.sha256,
      etag: sourceIntegrity.etag,
    },
    eventCount,
    holidayCount: holidayDates.size,
    events,
  }
}

function isValidCachedYear(value, expectedYear) {
  return Boolean(
    value &&
      value.schemaVersion === 1 &&
      value.year === expectedYear &&
      Number.isFinite(value.fetchedAt) &&
      value.source?.id === 'persian-holiday-time-ir' &&
      typeof value.source?.sha256 === 'string' &&
      Number.isFinite(value.eventCount) &&
      Number.isFinite(value.holidayCount) &&
      value.events &&
      typeof value.events === 'object',
  )
}

module.exports = { normalizeRows, isValidCachedYear }
