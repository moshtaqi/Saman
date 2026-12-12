const fs = require('node:fs')
const fsPromises = require('node:fs/promises')
const path = require('node:path')
const crypto = require('node:crypto')
const initSqlJs = require('sql.js')
const { normalizeRows, isValidCachedYear } = require('./calendar-data.cjs')

const DATABASE_URL = 'https://raw.githubusercontent.com/samanzamani/PersianHoliday/main/persian_holiday.db'
const MAX_DATABASE_BYTES = 20 * 1024 * 1024
const SQLITE_HEADER = Buffer.from('SQLite format 3\0', 'binary')
const activeRefreshes = new Map()
let activeSourceLoad = null
let sqlModulePromise = null

function assertYear(year) {
  if (!Number.isInteger(year) || year < 1370 || year > 1420) {
    throw new Error('این سال در منبع به‌روزرسانی تقویم پشتیبانی نمی‌شود.')
  }
}

function assertDatabaseBytes(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength < SQLITE_HEADER.length || bytes.byteLength > MAX_DATABASE_BYTES) {
    throw new Error('Calendar database has an invalid size')
  }
  if (!Buffer.from(bytes.subarray(0, SQLITE_HEADER.length)).equals(SQLITE_HEADER)) {
    throw new Error('Calendar database has an invalid SQLite signature')
  }
}

async function atomicWrite(target, contents) {
  const temporary = `${target}.${process.pid}.${Date.now()}.tmp`
  await fsPromises.mkdir(path.dirname(target), { recursive: true })
  await fsPromises.writeFile(temporary, contents)
  await fsPromises.rename(temporary, target)
}

function sha256(bytes) {
  return crypto.createHash('sha256').update(bytes).digest('hex')
}

function changeSummary(previous, next) {
  if (!previous) return undefined
  const previousDates = new Set(Object.keys(previous.events))
  const nextDates = new Set(Object.keys(next.events))
  return {
    eventDelta: next.eventCount - previous.eventCount,
    holidayDelta: next.holidayCount - previous.holidayCount,
    addedDates: [...nextDates].filter((key) => !previousDates.has(key)).length,
    removedDates: [...previousDates].filter((key) => !nextDates.has(key)).length,
  }
}

function createCalendarService(app, net) {
  const cacheDirectory = () => path.join(app.getPath('userData'), 'calendar')
  const cachePath = (year) => path.join(cacheDirectory(), `iran-${year}.json`)
  const sourcePath = () => path.join(cacheDirectory(), 'persian-holiday.db')
  const sourceMetadataPath = () => path.join(cacheDirectory(), 'persian-holiday.meta.json')

  async function getCachedYear(year) {
    assertYear(year)
    try {
      const value = JSON.parse(await fsPromises.readFile(cachePath(year), 'utf8'))
      return isValidCachedYear(value, year) ? value : null
    } catch {
      return null
    }
  }

  async function readCachedSource() {
    try {
      const [bytes, metadata] = await Promise.all([
        fsPromises.readFile(sourcePath()),
        fsPromises.readFile(sourceMetadataPath(), 'utf8').then(JSON.parse),
      ])
      assertDatabaseBytes(bytes)
      const digest = sha256(bytes)
      if (metadata?.sha256 !== digest) throw new Error('Cached calendar checksum mismatch')
      return { bytes: new Uint8Array(bytes), sha256: digest, etag: typeof metadata.etag === 'string' ? metadata.etag : undefined }
    } catch {
      return null
    }
  }

  async function fetchVerifiedSource() {
    const cached = await readCachedSource()
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 30000)
    try {
      const headers = cached?.etag ? { 'If-None-Match': cached.etag } : undefined
      const response = await net.fetch(DATABASE_URL, { signal: controller.signal, headers })
      if (response.status === 304 && cached) return cached
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const announcedSize = Number(response.headers.get('content-length') ?? 0)
      if (announcedSize > MAX_DATABASE_BYTES) throw new Error('Calendar database is too large')

      const bytes = new Uint8Array(await response.arrayBuffer())
      assertDatabaseBytes(bytes)
      const integrity = {
        sha256: sha256(bytes),
        etag: response.headers.get('etag') ?? undefined,
      }
      await atomicWrite(sourcePath(), bytes)
      await atomicWrite(sourceMetadataPath(), JSON.stringify({ ...integrity, downloadedAt: Date.now(), url: DATABASE_URL }))
      return { bytes, ...integrity }
    } catch (error) {
      if (cached) return cached
      throw error
    } finally {
      clearTimeout(timeout)
    }
  }

  async function loadSource() {
    if (!activeSourceLoad) activeSourceLoad = fetchVerifiedSource().finally(() => { activeSourceLoad = null })
    return activeSourceLoad
  }

  async function normalizeYear(year) {
    const source = await loadSource()
    if (!sqlModulePromise) {
      const wasmBinary = fs.readFileSync(require.resolve('sql.js/dist/sql-wasm.wasm'))
      sqlModulePromise = initSqlJs({ wasmBinary })
    }
    const SQL = await sqlModulePromise
    const database = new SQL.Database(source.bytes)
    try {
      const integrityResult = database.exec('PRAGMA integrity_check')
      if (integrityResult[0]?.values[0]?.[0] !== 'ok') throw new Error('Calendar database integrity check failed')
      const versionResult = database.exec('SELECT version FROM version LIMIT 1')
      const sourceVersion = versionResult[0]?.values[0]?.[0]
      if (!Number.isFinite(Number(sourceVersion))) throw new Error('Calendar source version is missing')
      const statement = database.prepare(
        'SELECT day_id, year, month, day, event, is_holiday, date FROM events WHERE year = ? ORDER BY day_id, id',
      )
      statement.bind([year])
      const rows = []
      while (statement.step()) rows.push(statement.getAsObject())
      statement.free()
      // The source declares 1370-1420 but genuinely carries no rows for
      // 1390-1399. That is a gap in the upstream data, not a failed download or
      // a corrupt file, and saying so kept users hunting for a network problem
      // that was not there. The bundled calendar still covers the year.
      if (rows.length === 0) throw new Error('YEAR_NOT_IN_SOURCE')
      return normalizeRows(rows, year, Number(sourceVersion), { sha256: source.sha256, etag: source.etag })
    } finally {
      database.close()
    }
  }

  async function refreshYear(year) {
    assertYear(year)
    if (activeRefreshes.has(year)) return activeRefreshes.get(year)
    const refresh = (async () => {
      const previous = await getCachedYear(year)
      try {
        const data = await normalizeYear(year)
        data.changes = changeSummary(previous, data)
        await atomicWrite(cachePath(year), JSON.stringify(data))
        return data
      } catch (error) {
        if (error?.message === 'YEAR_NOT_IN_SOURCE') {
          throw new Error('منبع به‌روزرسانی برای این سال داده‌ای ندارد؛ تقویم درون‌برنامه‌ای استفاده می‌شود.')
        }
        if (error?.message === 'Calendar dataset failed validation') {
          throw new Error('داده‌های دریافت‌شده معتبر نبود؛ تقویم آفلاین بدون تغییر باقی ماند.')
        }
        throw new Error('به‌روزرسانی تقویم انجام نشد؛ اتصال اینترنت را بررسی و دوباره تلاش کنید.')
      }
    })().finally(() => activeRefreshes.delete(year))
    activeRefreshes.set(year, refresh)
    return refresh
  }

  return { getCachedYear, refreshYear }
}

module.exports = { createCalendarService }
