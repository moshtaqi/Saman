import type { OccasionKind } from '@/types'

/**
 * Bundled dataset of Iranian occasions tied to fixed days of the *solar*
 * (Jalali) calendar. Movable lunar/religious dates belong to a remote
 * provider; this dataset guarantees graceful offline behavior.
 *
 * Tuple: [jalaliMonth(1..12), jalaliDay, title, kind, isOfficialHoliday]
 */
export type SolarOccasionEntry = [number, number, string, OccasionKind, boolean]

export const SOLAR_OCCASIONS: SolarOccasionEntry[] = [
  // ── فروردین ──
  [1, 1, 'جشن نوروز، آغاز سال نو', 'official', true],
  [1, 2, 'عیدنوروز', 'official', true],
  [1, 3, 'عیدنوروز', 'official', true],
  [1, 4, 'عیدنوروز', 'official', true],
  [1, 12, 'روز جمهوری اسلامی ایران', 'official', true],
  [1, 13, 'سیزده‌بهدر؛ روز طبیعت', 'official', true],
  [1, 20, 'روز ملی فناوری هسته‌ای', 'national', false],
  [1, 25, 'روز بزرگداشت عطار نیشابوری', 'cultural', false],
  [1, 29, 'روز ارتش جمهوری اسلامی ایران', 'national', false],

  // ── اردیبهشت ──
  [2, 1, 'روز بزرگداشت سعدی', 'cultural', false],
  [2, 3, 'روز بزرگداشت شیخ بهایی؛ روز ملی معماری', 'cultural', false],
  [2, 9, 'روز شوراها', 'national', false],
  [2, 10, 'روز ملی خلیج فارس', 'national', false],
  [2, 19, 'روز بزرگداشت شیخ صدوق', 'religious', false],
  [2, 25, 'روز پاسداشت زبان فارسی و بزرگداشت فردوسی', 'cultural', false],
  [2, 28, 'روز بزرگداشت حکیم عمر خیام', 'cultural', false],

  // ── خرداد ──
  [3, 1, 'روز بهره‌وری و بهینه‌سازی مصرف', 'national', false],
  [3, 3, 'فتح خرمشهر؛ روز مقاومت و پیروزی', 'national', false],
  [3, 14, 'رحلت امام خمینی', 'official', true],
  [3, 15, 'قیام ۱۵ خرداد', 'official', true],
  [3, 24, 'روز جهانی صنایع دستی', 'cultural', false],

  // ── تیر ──
  [4, 1, 'روز اصناف', 'national', false],
  [4, 7, 'روز قوه قضائیه', 'national', false],
  [4, 10, 'روز صنعت و معدن', 'national', false],
  [4, 14, 'روز قلم', 'cultural', false],
  [4, 25, 'روز بهزیستی و تأمین اجتماعی', 'national', false],
  [4, 27, 'صدور اعلامیه پذیرش قطعنامه ۵۹۸', 'historical', false],

  // ── مرداد ──
  [5, 5, 'روز ترویج آموزش و پژوهش', 'cultural', false],
  [5, 8, 'روز بزرگداشت سهروردی؛ روز ملی مهندسی', 'cultural', false],
  [5, 14, 'روز مشروطیت؛ روز اقوام ایرانی', 'historical', false],
  [5, 17, 'روز خبرنگار', 'national', false],
  [5, 28, 'کودتای ۲۸ مرداد', 'historical', false],
  [5, 30, 'روز بزرگداشت علامه مجلسی', 'religious', false],

  // ── شهریور ──
  [6, 1, 'روز پزشک و بزرگداشت ابوعلی سینا', 'cultural', false],
  [6, 5, 'روز بزرگداشت زکریای رازی؛ روز داروساز', 'cultural', false],
  [6, 17, 'جمعهٔ خونین ۱۷ شهریور', 'historical', false],
  [6, 21, 'روز سینما', 'cultural', false],
  [6, 27, 'روز شعر و ادب پارسی و بزرگداشت شهریار', 'cultural', false],
  [6, 31, 'روز گفت‌وگوی تمدن‌ها', 'national', false],

  // ── مهر ──
  [7, 1, 'روز آمار و برنامه‌ریزی', 'national', false],
  [7, 6, 'روز ملی چای و بزرگداشت کاشف‌السلطنه', 'cultural', false],
  [7, 8, 'روز بزرگداشت مولوی؛ روز ملی مولانا', 'cultural', false],
  [7, 13, 'روز نیروی انتظامی', 'national', false],
  [7, 14, 'روز دامپزشکی', 'national', false],
  [7, 20, 'روز بزرگداشت حافظ', 'cultural', false],
  [7, 24, 'روز پیوند اولیا و مربیان', 'cultural', false],
  [7, 26, 'روز تربیت بدنی و ورزش', 'national', false],

  // ── آبان ──
  [8, 8, 'روز ملی مهرورزی؛ روز بزرگداشت شیخ حر عاملی', 'cultural', false],
  [8, 13, 'روز ملی مبارزه با استکبار جهانی؛ روز دانش‌آموز', 'national', false],
  [8, 18, 'روز ملی کیفیت', 'national', false],
  [8, 24, 'روز کتاب، کتاب‌خوانی و کتابدار', 'cultural', false],

  // ── آذر ──
  [9, 5, 'روز بسیج مستضعفین', 'national', false],
  [9, 7, 'روز نیروی دریایی', 'national', false],
  [9, 13, 'روز بیمه', 'national', false],
  [9, 16, 'روز دانشجو', 'national', false],
  [9, 25, 'روز پژوهش', 'national', false],
  [9, 26, 'روز حمل‌ونقل و رانندگان', 'national', false],
  [9, 30, 'شب یلدا (چله)', 'cultural', false],

  // ── دی ──
  [10, 5, 'روز ایمنی در برابر زلزله و کاهش اثر بلایای طبیعی', 'national', false],
  [10, 7, 'روز نیروی هوایی', 'national', false],
  [10, 9, 'روز بصیرت و میثاق امت با ولایت', 'religious', false],
  [10, 19, 'قیام مردم قم', 'historical', false],

  // ── بهمن ──
  [11, 12, 'بازگشت امام خمینی به ایران', 'historical', false],
  [11, 22, 'پیروزی انقلاب اسلامی', 'official', true],
  [11, 29, 'روز اقتصاد مقاومتی', 'national', false],

  // ── اسفند ──
  [12, 5, 'روز بزرگداشت خواجه نصیرالدین طوسی؛ روز مهندسی', 'cultural', false],
  [12, 14, 'روز احسان و نیکوکاری', 'cultural', false],
  [12, 15, 'روز درختکاری', 'national', false],
  [12, 25, 'روز بزرگداشت پروین اعتصامی', 'cultural', false],
  [12, 29, 'روز ملی شدن صنعت نفت', 'official', true],
]
