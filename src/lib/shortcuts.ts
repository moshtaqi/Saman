/**
 * The one place the keyboard map is defined.
 *
 * The chips rendered in the sidebar and across the dashboard used to be written
 * by hand next to each control while the handler lived somewhere else, so most of
 * them advertised keys nothing implemented — and two (`P`, `N`) named one action
 * and performed another. Both the labels and the handler now read from here, so a
 * chip cannot claim a key the app does not honour.
 */

export interface NavShortcut {
  /** every character this key can emit — a Persian layout sends «،» not «,» */
  key: string
  altKeys?: string[]
  /** what the chip prints */
  label: string
  to: string
}

export const NAV_SHORTCUTS: NavShortcut[] = [
  { key: 'h', label: 'H', to: '/' },
  { key: 'c', label: 'C', to: '/calendar' },
  { key: 'p', label: 'P', to: '/planner' },
  { key: 'f', label: 'F', to: '/focus' },
  { key: 'a', label: 'A', to: '/habits' },
  { key: 's', label: 'S', to: '/stats' },
  { key: 'n', label: 'N', to: '/notes' },
  { key: ',', altKeys: ['،'], label: '،', to: '/settings' },
]

export const NAV_BY_ROUTE: Record<string, string> = Object.fromEntries(
  NAV_SHORTCUTS.map((s) => [s.to, s.label]),
)

/** Action keys, kept off the single letters the navigation owns. */
export const ACTION_KEYS = {
  /** add a task */
  quickAdd: { key: 'Insert', label: 'Ins' },
  /** start a focus session — Shift+F rather than F5, which reloads the window */
  startFocus: { key: 'F', shift: true, label: 'Shift+F' },
  /** show or hide the floating timer card */
  toggleOverlay: { key: 'O', shift: true, label: 'Shift+O' },
  /** command palette / help */
  help: { key: 'F1', label: 'F1' },
  search: { key: '/', label: '/' },
  /** act on the focused task row */
  editRow: { key: 'Enter', label: 'Enter' },
  deleteRow: { key: 'Delete', label: 'Del' },
} as const


/**
 * The keyboard map as a document, for the settings screen.
 *
 * The chips used to be printed beside the controls themselves, which put a key
 * cap on almost every button in the app and made a dense Persian interface
 * denser. The bindings did not change; only where they are written down.
 */
export interface ShortcutDoc {
  keys: string
  what: string
}

export const SHORTCUT_GROUPS: Array<{ title: string; items: ShortcutDoc[] }> = [
  {
    title: 'رفتن به بخش‌ها',
    items: NAV_SHORTCUTS.map((s) => ({
      keys: s.label,
      what: { '/': 'خانه', '/calendar': 'تقویم', '/planner': 'برنامه‌ها', '/focus': 'تمرکز',
              '/habits': 'عادت‌ها', '/stats': 'آمار', '/notes': 'یادداشت‌ها', '/settings': 'تنظیمات' }[s.to] ?? s.to,
    })),
  },
  {
    title: 'کارها',
    items: [
      { keys: ACTION_KEYS.quickAdd.label, what: 'افزودن کار' },
      { keys: ACTION_KEYS.editRow.label, what: 'ویرایش کارِ انتخاب‌شده' },
      { keys: ACTION_KEYS.deleteRow.label, what: 'حذف کارِ انتخاب‌شده' },
    ],
  },
  {
    title: 'تمرکز و جست‌وجو',
    items: [
      { keys: ACTION_KEYS.startFocus.label, what: 'شروع جلسهٔ تمرکز' },
      { keys: ACTION_KEYS.toggleOverlay.label, what: 'کارت شناور تایمر روی صفحه' },
      { keys: ACTION_KEYS.search.label, what: 'جست‌وجوی سراسری' },
      { keys: 'Ctrl+K', what: 'پالت دستورات' },
      { keys: ACTION_KEYS.help.label, what: 'راهنما و پالت دستورات' },
      { keys: 'Esc', what: 'بستن پنجرهٔ باز' },
    ],
  },
  {
    title: 'تقویم',
    items: [
      { keys: '→ ←', what: 'روز قبل و بعد' },
      { keys: '↑ ↓', what: 'هفتهٔ قبل و بعد' },
      { keys: 'Home / End', what: 'ابتدا و انتهای هفته' },
      { keys: 'PageUp / PageDown', what: 'ماه قبل و بعد' },
    ],
  },
]
