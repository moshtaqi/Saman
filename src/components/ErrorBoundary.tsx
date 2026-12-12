import { Component, type ErrorInfo, type ReactNode } from 'react'
import { BACKUP_KEYS } from '@/lib/backup'

/**
 * The last line of defence.
 *
 * Without this, a single throw anywhere in the tree unmounts everything and
 * leaves a black window with no text, no controls and no way back — React's
 * documented behaviour since 16. That is survivable when the cause is transient,
 * and unrecoverable when the cause is persisted: a stored object of the wrong
 * shape throws again on every launch, so the app is bricked until someone finds
 * and deletes the profile directory by hand.
 *
 * So this offers both exits. «تلاش دوباره» remounts, which is enough for a
 * transient fault. «پاک‌کردن داده‌های ذخیره‌شده» clears only Saman's own keys —
 * the same list the backup takes — which is the only recovery when the stored
 * data is itself the fault.
 */
interface State {
  error: Error | null
}

interface Props {
  children: ReactNode
  /**
   * When this changes the boundary forgets its error. Navigation passes the
   * pathname, so leaving a page that threw restores the app without a reload —
   * and without remounting the subtree on every route change, which is what a
   * `key` here would do.
   */
  resetKey?: string | number
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error }
  }

  componentDidUpdate(previous: Props) {
    if (this.state.error && previous.resetKey !== this.props.resetKey) this.setState({ error: null })
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // the window has no devtools in a packaged build, so leave a trace that
    // survives in the terminal when the app is started from one
    console.error('[saman] render failed', error, info.componentStack)
  }

  private retry = () => this.setState({ error: null })

  private clearData = () => {
    for (const key of BACKUP_KEYS) {
      try {
        localStorage.removeItem(key)
      } catch {
        /* a storage that refuses to clear cannot be recovered from here */
      }
    }
    window.location.reload()
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children

    return (
      <div dir="rtl" className="flex h-dvh flex-col items-center justify-center gap-5 bg-app p-6 text-ink">
        <div className="w-full max-w-lg border-2 border-danger bg-card p-6 shadow-[8px_8px_0_#000]">
          <div className="mb-4 flex items-center gap-3">
            <span aria-hidden className="h-4 w-4 shrink-0 border-2 border-black bg-danger" />
            <h1 className="text-xl font-black">سامان به مشکل خورد</h1>
          </div>

          <p className="text-sm leading-relaxed text-ink-2">
            بخشی از برنامه نتوانست نمایش داده شود. اطلاعات شما هنوز روی همین دستگاه ذخیره است.
          </p>

          <pre
            dir="ltr"
            className="thin-scroll mt-4 max-h-32 overflow-auto border border-line bg-app p-3 text-left text-[11px] leading-relaxed text-faint"
          >
            {error.message || String(error)}
          </pre>

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              onClick={this.retry}
              className="min-h-11 border-2 border-black bg-accent px-5 text-sm font-black text-accent-ink shadow-[4px_4px_0_#000] transition-transform active:translate-x-1 active:translate-y-1 active:shadow-none"
            >
              تلاش دوباره
            </button>
            <button
              onClick={() => window.location.reload()}
              className="min-h-11 border-2 border-line-strong px-5 text-sm font-black text-ink-2 transition-colors hover:bg-card-2 hover:text-ink"
            >
              بارگذاری دوباره برنامه
            </button>
          </div>

          {/* the destructive exit is separated and spelled out, because it is
              the only one that works when the stored data is itself the fault */}
          <div className="mt-5 border-t-2 border-line pt-4">
            <p className="text-xs leading-relaxed text-faint">
              اگر با هر بار باز کردن برنامه همین صفحه را می‌بینید، داده‌های ذخیره‌شده مشکل دارند. پاک‌کردن آن‌ها
              کارها، عادت‌ها و یادداشت‌های این دستگاه را حذف می‌کند و قابل بازگشت نیست.
            </p>
            <button
              onClick={this.clearData}
              className="mt-3 min-h-11 border-2 border-danger px-4 text-xs font-black text-danger transition-colors hover:bg-danger hover:text-black"
            >
              پاک‌کردن داده‌های ذخیره‌شده و شروع دوباره
            </button>
          </div>
        </div>
      </div>
    )
  }
}
