import { useEffect } from 'react'
import { useSettingsStore } from '@/stores/settings'
import { useTasksStore } from '@/stores/tasks'
import { useUiStore } from '@/stores/ui'
import { occurrencesForDate } from '@/lib/selectors'
import { isTaskDone } from '@/lib/stats'
import { faNum } from '@/lib/fa'
import { fromKey, todayKey } from '@/lib/date/service'

const NOTIFIED_KEY = 'sam:reminders-notified'

function readNotified(): Record<string, number> {
  try {
    const parsed = JSON.parse(localStorage.getItem(NOTIFIED_KEY) ?? '{}')
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function useTaskReminders() {
  const enabled = useSettingsStore((state) => state.taskRemindersEnabled)
  const leadMinutes = useSettingsStore((state) => state.reminderLeadMin)

  useEffect(() => {
    if (!enabled) return
    const check = () => {
      const now = Date.now()
      const dateKey = todayKey()
      const state = useTasksStore.getState()
      const notified = readNotified()
      let changed = false
      for (const task of occurrencesForDate(Object.values(state.tasks), dateKey)) {
        if (!task.startTime || isTaskDone(task, dateKey, state.doneOccurrences)) continue
        const [hour, minute] = task.startTime.split(':').map(Number)
        const startsAt = fromKey(dateKey)
        startsAt.setHours(hour, minute, 0, 0)
        const reminderAt = startsAt.getTime() - leadMinutes * 60_000
        const occurrence = `${task.id}|${dateKey}|${task.startTime}|${leadMinutes}`
        if (now >= reminderAt && now < startsAt.getTime() + 60_000 && !notified[occurrence]) {
          const body = leadMinutes > 0 ? `${faNum(leadMinutes)} دقیقه تا شروع «${task.title}»` : `زمان شروع «${task.title}» رسیده است.`
          useUiStore.getState().pushToast('یادآوری کار', body, 'info')
          try {
            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification('سامان · یادآوری کار', { body })
          } catch {
            // Native notifications are best-effort; the in-app toast already fired.
          }
          notified[occurrence] = now
          changed = true
        }
      }
      const cutoff = now - 45 * 24 * 60 * 60 * 1000
      for (const [key, timestamp] of Object.entries(notified)) {
        if (timestamp < cutoff) { delete notified[key]; changed = true }
      }
      if (changed) localStorage.setItem(NOTIFIED_KEY, JSON.stringify(notified))
    }
    check()
    const timer = window.setInterval(check, 20_000)
    return () => window.clearInterval(timer)
  }, [enabled, leadMinutes])
}
