export type ID = string

export const PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const
export type Priority = (typeof PRIORITIES)[number]

export const PRIORITY_LABELS: Record<Priority, string> = {
  low: 'کم',
  medium: 'متوسط',
  high: 'زیاد',
  urgent: 'فوری',
}

export type TaskStatus = 'todo' | 'doing' | 'done'

export const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'انجام نشده',
  doing: 'در حال انجام',
  done: 'انجام شده',
}

/** Weekday index in the Jalali week: 0 = شنبه … 6 = جمعه */
export type JalaliWeekday = 0 | 1 | 2 | 3 | 4 | 5 | 6

export type RecurrenceType = 'none' | 'daily' | 'weekly' | 'monthly' | 'weekdays'

export interface RecurrenceRule {
  type: RecurrenceType
  /** only for `weekdays` */
  weekdays?: JalaliWeekday[]
}

export const RECURRENCE_LABELS: Record<RecurrenceType, string> = {
  none: 'بدون تکرار',
  daily: 'هر روز',
  weekly: 'هر هفته',
  monthly: 'هر ماه',
  weekdays: 'روزهای مشخص',
}

/** Canonical date key: Jalali `yyyy-MM-dd` (e.g. `1405-06-04`). */
export type DateKey = string
/** `HH:mm` */
export type TimeString = string

/** A checklist item inside a task. */
export interface Subtask {
  id: ID
  title: string
  done: boolean
}

export interface Task {
  id: ID
  title: string
  description?: string
  date: DateKey
  startTime?: TimeString
  endTime?: TimeString
  priority: Priority
  status: TaskStatus
  tags: string[]
  category?: string
  estimatedDuration?: number // minutes
  actualDuration: number // minutes of recorded focus
  recurrence: RecurrenceRule
  /** recurring dates intentionally omitted by the user */
  excludedDates?: DateKey[]
  /** checklist steps; a task is not blocked by them, they only track progress */
  subtasks?: Subtask[]
  notes?: string
  createdAt: number
  updatedAt: number
  completedAt?: number
}

export type TaskInput = Partial<Omit<Task, 'id' | 'createdAt' | 'updatedAt'>> & { title: string }

export type SessionMode = 'focus' | 'shortBreak' | 'longBreak'

export interface PomodoroSession {
  id: ID
  taskId?: ID
  mode: SessionMode
  startedAt: number
  endedAt: number
  durationSec: number
  completed: boolean
}

export type HabitFrequency =
  | { type: 'daily' }
  | { type: 'weekdays'; weekdays: JalaliWeekday[] }

export interface Habit {
  id: ID
  title: string
  emoji: string
  frequency: HabitFrequency
  createdAt: number
  /** sorted list of completed date keys */
  completions: DateKey[]
}

export interface Note {
  id: ID
  title: string
  body: string
  pinned: boolean
  createdAt: number
  updatedAt: number
}

export interface PomodoroConfig {
  focusMin: number
  shortBreakMin: number
  longBreakMin: number
  longBreakEvery: number
}

export type ThemeMode = 'light' | 'dark' | 'system'

export interface Settings {
  userName: string
  theme: ThemeMode
  pomodoro: PomodoroConfig
  notificationsEnabled: boolean
  taskRemindersEnabled: boolean
  reminderLeadMin: number
  minimizeToTray: boolean
  launchAtLogin: boolean
  showGregorianSecondary: boolean
}

export type OccasionKind = 'official' | 'national' | 'religious' | 'cultural' | 'historical' | 'personal'

export interface Occasion {
  title: string
  kind: OccasionKind
  /** رسمی = روز تعطیل */
  isHoliday: boolean
}

export interface CustomOccasion extends Occasion {
  id: ID
  date: DateKey
}

export interface CalendarYearData {
  schemaVersion: 1
  year: number
  fetchedAt: number
  source: {
    id: 'persian-holiday-time-ir'
    title: string
    url: string
    version: number
    sha256: string
    etag?: string
  }
  eventCount: number
  /** Number of official holiday dates, excluding weekly Fridays. */
  holidayCount: number
  events: Record<DateKey, Occasion[]>
  changes?: {
    eventDelta: number
    holidayDelta: number
    addedDates: number
    removedDates: number
  }
}

export const OCCASION_KIND_LABELS: Record<OccasionKind, string> = {
  official: 'مناسبت رسمی',
  national: 'ملی',
  religious: 'مذهبی',
  cultural: 'فرهنگی',
  historical: 'تاریخی',
  personal: 'شخصی',
}
