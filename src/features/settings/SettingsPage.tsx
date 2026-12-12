import { useEffect, useRef, useState } from 'react'
import { Badge, Button, Label, Select, TextInput, Toggle } from '@/components/ui/primitives'
import { useSettingsStore } from '@/stores/settings'
import { useTasksStore } from '@/stores/tasks'
import { useCalendarOverridesStore } from '@/stores/calendarOverrides'
import { cn } from '@/lib/cn'
import { faNum } from '@/lib/fa'
import { SHORTCUT_GROUPS } from '@/lib/shortcuts'
import { getJalaliParts, isValidKey, todayKey } from '@/lib/date/service'
import { desktopCalendarUpdatesAvailable, useCalendarStore } from '@/stores/calendar'
import { useUiStore } from '@/stores/ui'
import { APP_VERSION } from '@/version'
import { applyBackupData, createBackupPayload, parseBackupPayload } from '@/lib/backup'
import { exportTasksToIcs, importTasksFromIcs } from '@/lib/ics'
import type { UpdaterState } from '@/types/desktop'
import { IconTrash } from '@/components/icons'

export function SettingsPage() {
  const settings = useSettingsStore()
  const setSettings = useSettingsStore((state) => state.setSettings)
  const setPomodoro = useSettingsStore((state) => state.setPomodoroConfig)

  async function requestNotifications(): Promise<boolean> {
    try {
      if (typeof Notification !== 'undefined' && Notification.permission === 'default') await Notification.requestPermission()
      return typeof Notification !== 'undefined' && Notification.permission === 'granted'
    } catch {
      return false
    }
  }

  async function enableNotifications(value: boolean) {
    if (!value) {
      setSettings({ notificationsEnabled: false, taskRemindersEnabled: false })
      return
    }
    setSettings({ notificationsEnabled: await requestNotifications() })
  }

  async function enableTaskReminders(value: boolean) {
    if (!value) {
      setSettings({ taskRemindersEnabled: false })
      return
    }
    const granted = await requestNotifications()
    setSettings({ notificationsEnabled: granted, taskRemindersEnabled: granted })
  }

  const [tab, setTab] = useState<TabId>('general')

  return (
    <div className="neo-page flex h-full max-w-4xl flex-col">
      <header className="mb-5 shrink-0">
        <h1 className="text-xl font-extrabold md:text-2xl">تنظیمات</h1>
        <p className="mt-1 text-sm text-faint">رفتار، داده‌ها و تقویم سامان را مدیریت کن</p>
      </header>

      {/* One long scroll of unrelated panels made everything equally hard to
          find. The sections were already distinct; they just needed a spine. */}
      <div className="grid min-h-0 flex-1 gap-5 md:grid-cols-[190px_minmax(0,1fr)]">
        <nav aria-label="بخش‌های تنظیمات" className="flex shrink-0 gap-1 overflow-x-auto md:flex-col md:overflow-visible">
          {TABS.map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              aria-current={tab === item.id ? 'page' : undefined}
              className={cn(
                'flex min-h-11 shrink-0 items-center gap-2 border-2 px-3 text-sm font-black transition-colors',
                tab === item.id
                  ? 'border-black bg-accent text-accent-ink shadow-[4px_4px_0_#f4f0e6]'
                  : 'border-transparent text-ink-2 hover:border-line-strong hover:text-ink',
              )}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="thin-scroll min-h-0 space-y-5 overflow-y-auto pb-6 md:pe-1">
          {tab === 'general' && (
            <>
              <section aria-label="پروفایل" className="bg-card p-5 shadow-card">
                <Label htmlFor="set-name">اسمت چیست؟</Label>
                <TextInput id="set-name" value={settings.userName} onChange={(event) => setSettings({ userName: event.target.value })} placeholder="مثلاً محمد" />
                <p className="mt-2 text-xs text-faint">در صفحهٔ خانه به تو سلام می‌کنیم.</p>
              </section>

              <section aria-label="ظاهر" className="bg-card p-5 shadow-card">
                <Label>حالت نمایش</Label>
                <p className="flex items-center gap-3 border-2 border-dashed border-line-strong px-4 py-3 text-sm font-bold text-ink-2">
                  <span aria-hidden className="h-4 w-4 shrink-0 border-2 border-black bg-accent" />
                  سامان تک‌ظاهر است: تیرهٔ نئوبروتالیست.
                </p>
                <SettingRow title="نمایش ثانویهٔ تاریخ میلادی" description="تاریخ میلادی را کنار تاریخ جلالی نشان بده.">
                  <Toggle checked={settings.showGregorianSecondary} onChange={(value) => setSettings({ showGregorianSecondary: value })} label="تاریخ میلادی ثانویه" />
                </SettingRow>
              </section>

              {isDesktop() && <DesktopBehaviorSection />}
            </>
          )}

          {tab === 'focus' && (
            <section aria-label="پومودورو" className="bg-card p-5 shadow-card">
              <h2 className="mb-3 text-sm font-black">تنظیمات پومودورو</h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <NumberField label="تمرکز (دقیقه)" value={settings.pomodoro.focusMin} min={5} max={180} onChange={(value) => setPomodoro({ focusMin: clamp(value, 1, 240) })} />
                <NumberField label="استراحت کوتاه" value={settings.pomodoro.shortBreakMin} min={1} max={60} onChange={(value) => setPomodoro({ shortBreakMin: clamp(value, 1, 90) })} />
                <NumberField label="استراحت بلند" value={settings.pomodoro.longBreakMin} min={5} max={120} onChange={(value) => setPomodoro({ longBreakMin: clamp(value, 1, 180) })} />
                <NumberField label="هر چند جلسه" value={settings.pomodoro.longBreakEvery} min={2} max={10} onChange={(value) => setPomodoro({ longBreakEvery: clamp(value, 1, 12) })} />
              </div>
            </section>
          )}

          {tab === 'notifications' && (
            <section aria-label="اعلان‌ها" className="bg-card p-5 shadow-card">
              <h2 className="text-sm font-black">اعلان و یادآوری</h2>
              <SettingRow title={isDesktop() ? 'اعلان ویندوز' : 'اعلان مرورگر'} description="پایان جلسهٔ تمرکز و استراحت را خبر کن.">
                <Toggle checked={settings.notificationsEnabled} onChange={(value) => void enableNotifications(value)} label="اعلان پایان جلسه" />
              </SettingRow>
              <SettingRow title="یادآوری زمان کارها" description="کارهای دارای ساعت شروع را حتی وقتی پنجره پنهان است یادآوری کن.">
                <Toggle checked={settings.taskRemindersEnabled} onChange={(value) => void enableTaskReminders(value)} label="یادآوری کارها" />
              </SettingRow>
              {settings.taskRemindersEnabled && (
                <div className="mt-3 max-w-xs">
                  <Label>زمان یادآوری پیش از شروع</Label>
                  <Select value={String(settings.reminderLeadMin)} onChange={(event) => setSettings({ reminderLeadMin: Number(event.target.value) })}>
                    {[0, 5, 10, 15, 30].map((value) => <option key={value} value={value}>{value === 0 ? 'همان زمان شروع' : `${faNum(value)} دقیقه قبل`}</option>)}
                  </Select>
                </div>
              )}
            </section>
          )}

          {tab === 'calendar' && <CalendarUpdatesSection />}
          {tab === 'shortcuts' && <ShortcutsSection />}

          {tab === 'data' && (
            <>
              <DataSection />
              {isDesktop() && <UpdatesSection />}
              <footer className="pb-2 text-center text-xs leading-relaxed text-faint">
                سامان · نسخهٔ {faNum(APP_VERSION)} · ساخته‌شده برای کاربران فارسی‌زبان
              </footer>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

type TabId = 'general' | 'focus' | 'notifications' | 'calendar' | 'shortcuts' | 'data'

const TABS: Array<{ id: TabId; label: string }> = [
  { id: 'general', label: 'عمومی' },
  { id: 'focus', label: 'تمرکز' },
  { id: 'notifications', label: 'اعلان‌ها' },
  { id: 'calendar', label: 'تقویم' },
  { id: 'shortcuts', label: 'میان‌برها' },
  { id: 'data', label: 'داده و به‌روزرسانی' },
]

/**
 * The keyboard map, in one place.
 *
 * These were printed as key caps beside almost every control in the app, which
 * put a small monospace box on a dense Persian interface everywhere you looked.
 * The bindings are unchanged — they are documented here instead of shouted on
 * every screen. The list is generated from the same table the handler reads, so
 * it cannot describe a key the app does not honour.
 */
function ShortcutsSection() {
  return (
    <section aria-label="میان‌برهای صفحه‌کلید" className="bg-card p-5 shadow-card">
      <h2 className="text-sm font-black">میان‌برهای صفحه‌کلید</h2>
      <p className="mt-1 text-xs text-faint">
        میان‌برهای تک‌حرفی وقتی در حال تایپ هستی یا پنجره‌ای باز است کار نمی‌کنند.
      </p>
      <div className="mt-4 space-y-5">
        {SHORTCUT_GROUPS.map((group) => (
          <div key={group.title}>
            <h3 className="mb-2 border-b-2 border-line-strong pb-1 text-xs font-black text-faint">{group.title}</h3>
            <ul>
              {group.items.map((item) => (
                <li key={item.keys + item.what} className="flex items-center justify-between gap-3 border-b border-line py-1.5 last:border-b-0">
                  <span className="text-sm font-bold text-ink-2">{item.what}</span>
                  <kbd className="neo-kbd shrink-0">{item.keys}</kbd>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}

function DesktopBehaviorSection() {
  const minimizeToTray = useSettingsStore((state) => state.minimizeToTray)
  const launchAtLogin = useSettingsStore((state) => state.launchAtLogin)
  const setSettings = useSettingsStore((state) => state.setSettings)
  return (
    <section aria-label="رفتار ویندوز" className="bg-card p-5 shadow-card">
      <h2 className="text-sm font-black">رفتار در ویندوز</h2>
      <SettingRow title="ادامه در ناحیهٔ اعلان" description="با بستن پنجره، زمان‌سنج و یادآوری‌ها در System Tray فعال بمانند.">
        <Toggle checked={minimizeToTray} onChange={(value) => setSettings({ minimizeToTray: value })} label="کوچک‌سازی به ناحیه اعلان" />
      </SettingRow>
      <SettingRow title="اجرای خودکار با ورود به ویندوز" description="سامان پس از ورود به حساب ویندوز اجرا شود.">
        <Toggle checked={launchAtLogin} onChange={(value) => setSettings({ launchAtLogin: value })} label="اجرای خودکار" />
      </SettingRow>
    </section>
  )
}

function CalendarUpdatesSection() {
  const year = getJalaliParts(todayKey()).jy
  const data = useCalendarStore((state) => state.years[year])
  const status = useCalendarStore((state) => state.statusByYear[year] ?? 'idle')
  const error = useCalendarStore((state) => state.errorsByYear[year])
  const refreshYear = useCalendarStore((state) => state.refreshYear)
  const pushToast = useUiStore((state) => state.pushToast)
  const canUpdate = desktopCalendarUpdatesAvailable()
  const busy = status === 'loading' || status === 'updating'

  async function updateCalendar() {
    if (!await refreshYear(year)) return
    const updated = useCalendarStore.getState().years[year]
    const changes = updated?.changes
    const detail = changes
      ? `${signedFa(changes.eventDelta)} مناسبت · ${signedFa(changes.holidayDelta)} تعطیلی نسبت به نسخهٔ قبل`
      : `مناسبت‌ها و تعطیلات سال ${faNum(year)} ذخیره شد.`
    pushToast('تقویم ایران به‌روز شد', detail, 'success')
  }

  return (
    <section aria-label="تقویم و تعطیلات ایران" className="bg-card p-5 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-black">تقویم و تعطیلات ایران</h2>
            {status === 'ready' && <Badge tone="accent">به‌روز</Badge>}
            {busy && <Badge tone="turq">در حال دریافت</Badge>}
            {status === 'error' && <Badge tone="danger">آفلاین</Badge>}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-faint">رویدادهای سال {faNum(year)} با تعطیلی جمعه‌ها، رویدادهای قمری و بررسی صحت منبع.</p>
        </div>
        <Button variant="soft" size="sm" disabled={!canUpdate || busy} onClick={() => void updateCalendar()}>{busy ? 'در حال به‌روزرسانی…' : `به‌روزرسانی ${faNum(year)}`}</Button>
      </div>

      <div className="mt-4 border-2 border-line bg-app px-4 py-3 text-xs leading-relaxed text-ink-2">
        {data ? (
          <>
            <p>{faNum(data.eventCount)} مناسبت · {faNum(data.holidayCount)} تعطیل رسمی · نسخهٔ منبع {faNum(data.source.version)}</p>
            <p className="mt-1 text-faint">آخرین دریافت: {new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(data.fetchedAt))}</p>
            <p dir="ltr" className="mt-1 truncate font-mono text-[10px] text-faint">SHA-256 {data.source.sha256.slice(0, 16)}…</p>
            {data.changes && <p className="mt-2 font-black text-accent-strong">تغییر آخر: {signedFa(data.changes.eventDelta)} مناسبت، {signedFa(data.changes.holidayDelta)} تعطیلی</p>}
          </>
        ) : <p>نسخهٔ آفلاین داخلی فعال است. نخستین به‌روزرسانی، دادهٔ سال را به‌صورت اتمی و قابل بازگشت ذخیره می‌کند.</p>}
      </div>
      {error && <p role="alert" className="mt-3 border-2 border-danger bg-danger/10 px-4 py-3 text-xs leading-relaxed text-danger">{error}</p>}
      <CustomOccasions />
      <p className="mt-4 text-xs leading-relaxed text-faint">منبع: <a href="https://github.com/samanzamani/PersianHoliday" target="_blank" rel="noreferrer" className="font-black text-accent-strong underline underline-offset-4">PersianHoliday / time.ir</a>. دانلود با ETag، اثر انگشت SHA-256 و آخرین نسخهٔ سالم محلی مدیریت می‌شود.</p>
    </section>
  )
}

function CustomOccasions() {
  const occasions = useCalendarOverridesStore((state) => state.occasions)
  const addOccasion = useCalendarOverridesStore((state) => state.addOccasion)
  const removeOccasion = useCalendarOverridesStore((state) => state.removeOccasion)
  const pushToast = useUiStore((state) => state.pushToast)
  const [date, setDate] = useState(todayKey())
  const [title, setTitle] = useState('')
  const [holiday, setHoliday] = useState(false)

  return (
    <div className="mt-5 border-t-2 border-line-strong pt-4">
      <h3 className="text-sm font-black">مناسبت‌های شخصی</h3>
      <form
        className="mt-3 grid gap-2 sm:grid-cols-[150px_1fr_auto]"
        onSubmit={(event) => {
          event.preventDefault()
          if (!title.trim() || !isValidKey(date)) return
          addOccasion({ date, title: title.trim(), isHoliday: holiday })
          pushToast('مناسبت شخصی افزوده شد', title.trim(), 'success')
          setTitle('')
        }}
      >
        <TextInput dir="ltr" value={date} onChange={(event) => setDate(event.target.value)} aria-label="تاریخ جلالی مناسبت" placeholder="1405-06-06" />
        <TextInput value={title} onChange={(event) => setTitle(event.target.value)} aria-label="عنوان مناسبت" placeholder="مثلاً سالگرد خانوادگی" />
        <Button type="submit" size="sm" disabled={!title.trim() || !isValidKey(date)}>افزودن</Button>
      </form>
      <label className="mt-2 flex w-fit cursor-pointer items-center gap-2 text-xs font-bold text-ink-2">
        <input type="checkbox" checked={holiday} onChange={(event) => setHoliday(event.target.checked)} className="h-5 w-5 accent-[var(--c-accent)]" /> این روز را تعطیل شخصی نشان بده
      </label>
      {occasions.length > 0 && (
        <ul className="mt-3 space-y-1">
          {occasions.slice().sort((a, b) => a.date.localeCompare(b.date)).map((item) => (
            <li key={item.id} className="flex items-center gap-2 border border-line px-3 py-2 text-xs">
              <span dir="ltr" className="tabular-nums text-faint">{faNum(item.date)}</span>
              <span className="min-w-0 flex-1 truncate font-bold">{item.title}</span>
              {item.isHoliday && <Badge tone="holiday">تعطیل</Badge>}
              <button onClick={() => removeOccasion(item.id)} aria-label={`حذف مناسبت ${item.title}`} className="flex h-10 w-10 items-center justify-center border border-line hover:border-danger hover:bg-danger hover:text-black"><IconTrash width={14} height={14} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function DataSection() {
  const pushToast = useUiStore((state) => state.pushToast)
  const addTask = useTasksStore((state) => state.addTask)
  const backupFileRef = useRef<HTMLInputElement>(null)
  const icsFileRef = useRef<HTMLInputElement>(null)
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)

  async function downloadBackup() {
    setBusy(true)
    try {
      const payload = await createBackupPayload()
      const text = JSON.stringify(payload, null, 2)
      await window.desktop?.backup.save(text, 'manual')
      downloadText(text, `saman-backup-${new Date().toISOString().slice(0, 10)}.json`, 'application/json')
      pushToast('پشتیبان بررسی و ساخته شد', isDesktop() ? 'یک نسخه در ویندوز و یک فایل دانلودی ذخیره شد.' : 'فایل دانلود شد.', 'success')
    } catch (error) {
      pushToast('ساخت پشتیبان ممکن نشد', error instanceof Error ? error.message : undefined, 'danger')
    } finally {
      setBusy(false)
    }
  }

  async function restore(file: File) {
    setBusy(true)
    try {
      const parsed = await parseBackupPayload(await file.text())
      if (window.desktop?.backup) {
        const current = await createBackupPayload()
        await window.desktop.backup.save(JSON.stringify(current, null, 2), 'before-restore')
      }
      applyBackupData(parsed.data)
      window.location.reload()
    } catch (error) {
      pushToast('بازیابی انجام نشد', error instanceof Error ? error.message : 'فایل پشتیبان معتبر نیست.', 'danger')
    } finally {
      setBusy(false)
      setPendingFile(null)
    }
  }

  function exportIcs() {
    const text = exportTasksToIcs(Object.values(useTasksStore.getState().tasks))
    downloadText(text, `saman-tasks-${new Date().toISOString().slice(0, 10)}.ics`, 'text/calendar;charset=utf-8')
    pushToast('تقویم iCalendar ساخته شد', 'برای Outlook، Google Calendar و Apple Calendar آماده است.', 'success')
  }

  async function importIcs(file: File) {
    try {
      const tasks = importTasksFromIcs(await file.text())
      for (const task of tasks) addTask(task)
      pushToast('تقویم وارد شد', `${faNum(tasks.length)} کار با تبدیل تاریخ میلادی به جلالی اضافه شد.`, 'success')
    } catch (error) {
      pushToast('ورود تقویم انجام نشد', error instanceof Error ? error.message : undefined, 'danger')
    }
  }

  return (
    <section aria-label="داده‌ها" className="bg-card p-5 shadow-card">
      <h2 className="text-sm font-black">داده‌های تو</h2>
      <p className="mt-1 text-xs leading-relaxed text-faint">پشتیبان‌ها پیش از بازیابی اعتبارسنجی می‌شوند، اثر انگشت دارند و نسخهٔ فعلی پیش از جایگزینی خودکار ذخیره می‌شود.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="soft" size="sm" disabled={busy} onClick={() => void downloadBackup()}>ساخت پشتیبان امن</Button>
        <Button variant="outline" size="sm" disabled={busy} onClick={() => backupFileRef.current?.click()}>بازیابی از JSON…</Button>
        <Button variant="outline" size="sm" onClick={exportIcs}>خروجی iCalendar</Button>
        <Button variant="outline" size="sm" onClick={() => icsFileRef.current?.click()}>ورود iCalendar…</Button>
        <input ref={backupFileRef} type="file" accept="application/json,.json" className="sr-only" aria-label="انتخاب فایل پشتیبان" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) setPendingFile(file) }} />
        <input ref={icsFileRef} type="file" accept="text/calendar,.ics" className="sr-only" aria-label="انتخاب فایل تقویم" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void importIcs(file) }} />
      </div>
      {pendingFile && (
        <div role="alertdialog" aria-label="تأیید بازیابی" className="mt-4 border-2 border-danger bg-danger/10 p-4">
          <p className="text-sm font-black text-ink">جایگزینی همهٔ داده‌های فعلی؟</p>
          <p className="mt-1 text-xs leading-relaxed text-ink-2">ابتدا یک پشتیبان خودکار از وضعیت فعلی گرفته می‌شود؛ سپس «{pendingFile.name}» اعتبارسنجی و اعمال خواهد شد.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant="danger" disabled={busy} onClick={() => void restore(pendingFile)}>تأیید و بازیابی</Button>
            <Button size="sm" variant="ghost" onClick={() => setPendingFile(null)}>انصراف</Button>
          </div>
        </div>
      )}
    </section>
  )
}

function UpdatesSection() {
  const pushToast = useUiStore((state) => state.pushToast)
  const [state, setState] = useState<UpdaterState>()
  useEffect(() => {
    void window.desktop?.updater.getState().then(setState)
    return window.desktop?.updater.onStatus(setState)
  }, [])

  async function run(action: 'check' | 'download' | 'install') {
    try {
      if (action === 'install') await window.desktop?.updater.install()
      else setState(await window.desktop!.updater[action]())
    } catch (error) {
      pushToast('به‌روزرسانی برنامه انجام نشد', cleanIpcError(error), 'danger')
    }
  }

  return (
    <section aria-label="به‌روزرسانی برنامه" className="bg-card p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-black">به‌روزرسانی برنامه</h2>
          <p className="mt-1 text-xs text-faint">نسخهٔ نصب‌شده: {faNum(state?.currentVersion ?? APP_VERSION)}</p>
        </div>
        {state?.configured ? <Badge tone="accent">کانال امن فعال</Badge> : <Badge tone="neutral">کانال انتشار تنظیم نشده</Badge>}
      </div>
      {!state?.configured ? (
        <p className="mt-3 border-2 border-line bg-app p-3 text-xs leading-relaxed text-ink-2">سازوکار بررسی، دانلود و نصب آماده است؛ برای انتشار عمومی باید نشانی SAMAN_UPDATE_URL و گواهی امضای کد در فرایند انتشار تنظیم شوند.</p>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" variant="soft" disabled={state.status === 'checking'} onClick={() => void run('check')}>بررسی نسخهٔ تازه</Button>
          {state.status === 'available' && <Button size="sm" onClick={() => void run('download')}>دانلود نسخهٔ {faNum(state.availableVersion ?? '')}</Button>}
          {state.status === 'downloaded' && <Button size="sm" onClick={() => void run('install')}>نصب و راه‌اندازی مجدد</Button>}
          {state.status === 'downloading' && <span className="self-center text-xs font-black">{faNum(state.percent ?? 0)}٪ دریافت شده</span>}
        </div>
      )}
    </section>
  )
}

function SettingRow({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <div className="mt-4 flex items-center justify-between gap-4 border-t border-line pt-4">
      <div><p className="text-sm font-bold">{title}</p><p className="mt-1 text-xs leading-relaxed text-faint">{description}</p></div>
      {children}
    </div>
  )
}

function NumberField({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  return (
    <div>
      <Label>{label}</Label>
      <Select value={String(value)} onChange={(event) => onChange(Number(event.target.value))} aria-label={label}>
        {range(min, max, min <= 5 ? 5 : 1).concat(value).filter((item, index, array) => item >= Math.min(min, value) && item <= max && array.indexOf(item) === index).sort((a, b) => a - b).map((item) => <option key={item} value={item}>{faNum(item)}</option>)}
      </Select>
    </div>
  )
}

function range(lo: number, hi: number, step: number): number[] {
  const output: number[] = []
  for (let value = lo; value <= hi; value += step) output.push(value)
  return output
}

function clamp(value: number, lo: number, hi: number): number {
  return Number.isFinite(value) ? Math.min(hi, Math.max(lo, Math.round(value))) : lo
}

function signedFa(value: number): string {
  return value > 0 ? `+${faNum(value)}` : faNum(value)
}

function cleanIpcError(error: unknown): string {
  const message = error instanceof Error ? error.message : 'خطای ناشناخته'
  return message.replace(/^Error invoking remote method '[^']+': Error: /, '')
}

function downloadText(text: string, fileName: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

function isDesktop(): boolean {
  return Boolean(window.desktop?.isDesktop)
}
