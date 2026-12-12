import { useEffect } from 'react'
import { createBackupPayload } from '@/lib/backup'

const LAST_BACKUP_KEY = 'sam:last-automatic-backup'
const ONE_DAY = 24 * 60 * 60 * 1000

export function useAutomaticBackups() {
  useEffect(() => {
    if (!window.desktop?.backup) return
    const backup = async () => {
      const previous = Number(localStorage.getItem(LAST_BACKUP_KEY) ?? 0)
      if (Date.now() - previous < ONE_DAY) return
      try {
        const payload = await createBackupPayload()
        await window.desktop!.backup.save(JSON.stringify(payload, null, 2), 'automatic')
        localStorage.setItem(LAST_BACKUP_KEY, String(Date.now()))
      } catch {
        // Automatic backup retries on the next launch; manual backup remains available.
      }
    }
    const initial = window.setTimeout(() => void backup(), 5000)
    const timer = window.setInterval(() => void backup(), 60 * 60 * 1000)
    return () => { window.clearTimeout(initial); window.clearInterval(timer) }
  }, [])
}
