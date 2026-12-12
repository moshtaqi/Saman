import { APP_VERSION } from '@/version'
import { flushNotesPersistence } from '@/lib/debouncedNotesStorage'

export const BACKUP_KEYS = [
  'sam:tasks',
  'sam:sessions',
  'sam:habits',
  'sam:notes',
  'sam:settings',
  'sam:pomodoro',
  'sam:calendar-overrides',
] as const

export type BackupKey = (typeof BACKUP_KEYS)[number]
export type BackupData = Record<BackupKey, string | null>

export interface BackupPayload {
  app: 'saman'
  schemaVersion: 2
  version: string
  exportedAt: string
  checksum: string
  data: BackupData
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function validateSlice(key: BackupKey, raw: string | null): void {
  if (raw === null) return
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    throw new Error(`بخش ${key} JSON معتبر نیست.`)
  }
  if (!isRecord(value) || !isRecord(value.state) || typeof value.version !== 'number') {
    throw new Error(`ساختار بخش ${key} معتبر نیست.`)
  }
  const state = value.state
  const valid = key === 'sam:tasks'
    ? isRecord(state.tasks) && isRecord(state.doneOccurrences)
    : key === 'sam:sessions'
      ? Array.isArray(state.sessions)
      : key === 'sam:habits'
        ? Array.isArray(state.habits)
        : key === 'sam:notes'
          ? Array.isArray(state.notes)
          : key === 'sam:settings'
            ? isRecord(state.pomodoro)
            : key === 'sam:pomodoro'
              ? typeof state.phase === 'string'
              : Array.isArray(state.occasions)
  if (!valid) throw new Error(`داده‌های بخش ${key} ناقص است.`)
}

async function digest(data: BackupData): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(data))
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export async function createBackupPayload(): Promise<BackupPayload> {
  flushNotesPersistence()
  const data = Object.fromEntries(BACKUP_KEYS.map((key) => [key, localStorage.getItem(key)])) as BackupData
  for (const key of BACKUP_KEYS) validateSlice(key, data[key])
  return {
    app: 'saman',
    schemaVersion: 2,
    version: APP_VERSION,
    exportedAt: new Date().toISOString(),
    checksum: await digest(data),
    data,
  }
}

export async function parseBackupPayload(text: string): Promise<BackupPayload> {
  if (text.length > 12 * 1024 * 1024) throw new Error('حجم فایل پشتیبان بیش از حد مجاز است.')
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('فایل انتخاب‌شده JSON معتبر نیست.')
  }
  if (!isRecord(parsed)) throw new Error('ساختار فایل پشتیبان معتبر نیست.')
  const rawData = isRecord(parsed.data) ? parsed.data : parsed
  const present = BACKUP_KEYS.filter((key) => typeof rawData[key] === 'string' || rawData[key] === null)
  if (present.length === 0) throw new Error('هیچ داده‌ای از سامان در این فایل پیدا نشد.')

  const data = Object.fromEntries(BACKUP_KEYS.map((key) => [key, typeof rawData[key] === 'string' ? rawData[key] : null])) as BackupData
  for (const key of BACKUP_KEYS) validateSlice(key, data[key])
  if (typeof parsed.checksum === 'string' && parsed.checksum !== await digest(data)) {
    throw new Error('اثر انگشت فایل با محتوا هم‌خوان نیست؛ فایل ممکن است ناقص باشد.')
  }
  return {
    app: 'saman',
    schemaVersion: 2,
    version: typeof parsed.version === 'string' ? parsed.version : 'legacy',
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
    checksum: await digest(data),
    data,
  }
}

export function applyBackupData(data: BackupData): void {
  const previous = Object.fromEntries(BACKUP_KEYS.map((key) => [key, localStorage.getItem(key)])) as BackupData
  try {
    for (const key of BACKUP_KEYS) {
      if (data[key] === null) localStorage.removeItem(key)
      else localStorage.setItem(key, data[key])
    }
  } catch (error) {
    for (const key of BACKUP_KEYS) {
      if (previous[key] === null) localStorage.removeItem(key)
      else localStorage.setItem(key, previous[key])
    }
    throw error
  }
}
