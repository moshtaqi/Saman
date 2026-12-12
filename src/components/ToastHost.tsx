import { useUiStore } from '@/stores/ui'
import { IconX } from '@/components/icons'
import { cn } from '@/lib/cn'

const PIP: Record<string, string> = {
  info: 'bg-turq', success: 'bg-success', danger: 'bg-danger',
}

export function ToastHost() {
  const toasts = useUiStore((s) => s.toasts)
  const dismiss = useUiStore((s) => s.dismissToast)

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 z-[70] flex flex-col items-start gap-2 px-4 start-0"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className="pointer-events-auto flex w-full max-w-sm items-center gap-3 border-2 border-line-strong bg-card py-2.5 pe-2 ps-4 shadow-[6px_6px_0_#000] animate-toast-in"
        >
          <span aria-hidden className={cn('h-3 w-3 shrink-0 border border-black', PIP[t.kind])} />
          <div className="min-w-0 flex-1 py-0.5">
            <p className="truncate text-sm font-bold text-ink">{t.title}</p>
            {t.body && <p className="mt-0.5 truncate text-xs text-ink-2">{t.body}</p>}
          </div>
          {/* the undo affordance has to be a real control — the old toast only
              responded to a click anywhere on it, which nothing announced */}
          {t.action && (
            <button
              onClick={() => {
                t.action?.run()
                dismiss(t.id)
              }}
              className="shrink-0 cursor-pointer bg-accent-soft px-3 py-1.5 text-xs font-bold text-accent-strong transition-all duration-200 hover:bg-accent/25 active:scale-95"
            >
              {t.action.label}
            </button>
          )}
          <button
            onClick={() => dismiss(t.id)}
            aria-label="بستن پیام"
            title="بستن"
            className="shrink-0 cursor-pointer p-1.5 text-faint transition-all duration-200 hover:bg-card-2 hover:text-ink active:scale-90"
          >
            <IconX width={14} height={14} />
          </button>
        </div>
      ))}
    </div>
  )
}
