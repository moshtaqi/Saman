const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹']

/** Convert latin digits in any string/number to Persian digits. */
export function faNum(value: string | number): string {
  return String(value).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)])
}

export function faNumPad(value: number): string {
  return faNum(String(value).padStart(2, '0'))
}

/** «۳ از ۷». A slash between two numbers flips in right-to-left text and reads as 7/3. */
export function faOutOf(part: number, whole: number): string {
  return `${faNum(part)} از ${faNum(whole)}`
}

const ONE_HOUR = 60

/** ۱۵۵ → «۲ ساعت و ۳۵ دقیقه»، ۶۰ → «۱ ساعت»، ۴۰ → «۴۰ دقیقه» */
export function durationLabel(minutes: number): string {
  const m = Math.max(0, Math.round(minutes))
  if (m === 0) return '۰ دقیقه'
  const h = Math.floor(m / ONE_HOUR)
  const rem = m % ONE_HOUR
  if (h === 0) return `${faNum(rem)} دقیقه`
  if (rem === 0) return `${faNum(h)} ساعت`
  return `${faNum(h)} ساعت و ${faNum(rem)} دقیقه`
}

/**
 * Folds the many ways the same Persian word can be typed into one comparable form:
 * Arabic ي/ك/ة for Persian ی/ک/ه, Arabic-Indic and Persian digits to latin, and the
 * zero-width non-joiner and harakat dropped entirely — so «یادداشتها» finds
 * «یادداشت‌ها» and an Arabic keyboard finds Persian text.
 */
export function normalizeFa(value: string): string {
  return value
    .replace(/[\u064A\u0649]/g, '\u06CC') // ي ى → ی
    .replace(/\u0643/g, '\u06A9') // ك → ک
    .replace(/[\u0624\u0648]/g, '\u0648') // ؤ → و
    .replace(/[\u0629\u06C0]/g, '\u0647') // ة ۀ → ه
    .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627') // أ إ آ ٱ → ا
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)) // ٠-٩
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0)) // ۰-۹
    .replace(/[\u200B-\u200F\u0640]/g, '') // ZWNJ, ZWJ, bidi marks, kashida
    .replace(/[\u064B-\u0655]/gu, '') // harakat and hamza marks
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

/** Accent- and keyboard-tolerant «contains», for search and filter fields. */
export function faIncludes(haystack: string | undefined, needle: string): boolean {
  if (!haystack) return false
  return normalizeFa(haystack).includes(normalizeFa(needle))
}
