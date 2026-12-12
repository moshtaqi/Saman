import { useEffect, useState } from 'react'
import { cn } from '@/lib/cn'

/**
 * The app's own title bar.
 *
 * A native Windows chrome bar sat above an interface built entirely from ruled
 * slabs and hard offsets, in a completely different visual language. The window
 * is frameless now and this draws the bar instead: same 2px rules, same ink,
 * same press behaviour as every other control.
 *
 * The bar itself is a drag region; the controls opt out of it, or they would be
 * unclickable.
 *
 * The bar is forced to LTR even though the app is RTL. Window chrome is the
 * operating system's convention, not the document's: on Windows the title sits
 * top-left and minimise/maximise/close run left to right at the top-right, and
 * mirroring that with the rest of the layout put the close button where nobody
 * looks for it. The Persian title still renders as Persian inside it.
 */
export function TitleBar() {
  const [maximised, setMaximised] = useState(false)
  const desktop = typeof window !== 'undefined' ? window.desktop : undefined

  useEffect(() => {
    if (!desktop?.window) return
    void desktop.window.isMaximised().then(setMaximised)
    return desktop.window.onMaximised(setMaximised)
  }, [desktop])

  // in the browser build there is no window to control, so there is no bar
  if (!desktop?.window) return null

  const control =
    'flex h-full w-[46px] items-center justify-center border-l-2 border-line-strong text-ink-2 transition-colors duration-100'

  return (
    <header
      dir="ltr"
      className="app-titlebar app-chrome flex shrink-0 items-stretch justify-between border-b-2 border-line-strong bg-[#090909]"
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
    >
      <div className="flex items-center gap-2.5 pl-4">
        <span aria-hidden className="h-3 w-3 shrink-0 bg-accent" />
        <span className="text-[11px] font-black tracking-[0.04em] text-ink">سامان</span>
        <span className="text-[11px] font-bold text-faint">— دفتر عملیات روزانه</span>
      </div>

      <div className="flex items-stretch" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
        <button
          onClick={() => desktop.window?.minimise()}
          aria-label="کوچک‌کردن پنجره"
          title="کوچک‌کردن"
          className={cn(control, 'hover:bg-card-2 hover:text-ink')}
        >
          <svg width="11" height="11" viewBox="0 0 11 11" aria-hidden>
            <rect x="0" y="5" width="11" height="2" fill="currentColor" />
          </svg>
        </button>

        <button
          onClick={() => desktop.window?.toggleMaximise()}
          aria-label={maximised ? 'بازگرداندن اندازهٔ پنجره' : 'بزرگ‌کردن پنجره'}
          title={maximised ? 'بازگرداندن' : 'بزرگ‌کردن'}
          className={cn(control, 'hover:bg-card-2 hover:text-ink')}
        >
          {maximised ? (
            <svg width="11" height="11" viewBox="0 0 11 11" aria-hidden>
              <rect x="0" y="3" width="8" height="8" fill="none" stroke="currentColor" strokeWidth="2" />
              <path d="M3 3V1h7v7H8" fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
          ) : (
            <svg width="11" height="11" viewBox="0 0 11 11" aria-hidden>
              <rect x="0" y="0" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
          )}
        </button>

        <button
          onClick={() => desktop.window?.close()}
          aria-label="بستن پنجره"
          title="بستن"
          className={cn(control, 'hover:bg-danger hover:text-black')}
        >
          <svg width="11" height="11" viewBox="0 0 11 11" aria-hidden>
            <path d="M0 0l11 11M11 0L0 11" stroke="currentColor" strokeWidth="2" />
          </svg>
        </button>
      </div>
    </header>
  )
}
