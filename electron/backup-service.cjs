const fs = require('node:fs/promises')
const path = require('node:path')

const MAX_BACKUP_BYTES = 12 * 1024 * 1024
const KEEP_BACKUPS = 5

function safeFileName(value) {
  return typeof value === 'string' && /^saman-backup-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}(?:-\d+)?\.json$/.test(value)
}

function assertPayload(payload) {
  if (typeof payload !== 'string' || Buffer.byteLength(payload, 'utf8') > MAX_BACKUP_BYTES) {
    throw new Error('حجم فایل پشتیبان معتبر نیست.')
  }
  let parsed
  try {
    parsed = JSON.parse(payload)
  } catch {
    throw new Error('فایل پشتیبان JSON معتبر نیست.')
  }
  if (parsed?.app !== 'saman' || !parsed.data || typeof parsed.data !== 'object') {
    throw new Error('این فایل، پشتیبان معتبر سامان نیست.')
  }
  return parsed
}

function createBackupService(app) {
  const directory = () => path.join(app.getPath('userData'), 'backups')

  async function list() {
    await fs.mkdir(directory(), { recursive: true })
    const names = (await fs.readdir(directory())).filter(safeFileName).sort().reverse()
    return Promise.all(names.map(async (name) => {
      const stat = await fs.stat(path.join(directory(), name))
      return { name, createdAt: stat.mtimeMs, size: stat.size }
    }))
  }

  async function save(payload, reason = 'manual') {
    assertPayload(payload)
    await fs.mkdir(directory(), { recursive: true })
    const stamp = new Date().toISOString().replaceAll(':', '-').replace(/\.\d{3}Z$/, '')
    const suffix = reason === 'before-restore' ? '-1' : ''
    const name = `saman-backup-${stamp}${suffix}.json`
    const target = path.join(directory(), name)
    const temporary = `${target}.${process.pid}.tmp`
    await fs.writeFile(temporary, payload, { encoding: 'utf8', flag: 'wx' })
    await fs.rename(temporary, target)

    const backups = await list()
    await Promise.all(backups.slice(KEEP_BACKUPS).map((entry) => fs.unlink(path.join(directory(), entry.name)).catch(() => {})))
    return { name, createdAt: Date.now(), size: Buffer.byteLength(payload, 'utf8') }
  }

  async function read(name) {
    if (!safeFileName(name)) throw new Error('نام فایل پشتیبان معتبر نیست.')
    const payload = await fs.readFile(path.join(directory(), name), 'utf8')
    assertPayload(payload)
    return payload
  }

  return { list, save, read, assertPayload }
}

module.exports = { createBackupService }
