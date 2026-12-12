import {
  useCallback,
  useEffect,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react'

// ── Focus helpers ───────────────────────────────────────────────────────────

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Keeps Tab inside `ref` while `active`, and hands focus back to whatever had it
 * when the layer opened. Without this, tabbing out of a dialog lands on the page
 * behind it — the control is invisible but still reachable.
 */
export function useFocusTrap(ref: React.RefObject<HTMLElement | null>, active: boolean) {
  useEffect(() => {
    if (!active) return
    const previous = document.activeElement as HTMLElement | null

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return
      const node = ref.current
      if (!node) return
      const items = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      )
      if (items.length === 0) {
        e.preventDefault()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      previous?.focus?.()
    }
  }, [ref, active])
}

/** Locks background scrolling without letting nested layers clobber each other. */
let scrollLocks = 0
export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return
    scrollLocks += 1
    document.body.style.overflow = 'hidden'
    return () => {
      scrollLocks = Math.max(0, scrollLocks - 1)
      if (scrollLocks === 0) document.body.style.overflow = ''
    }
  }, [active])
}

// ── Button ──────────────────────────────────────────────────────────────────

type ButtonVariant = 'primary' | 'ghost' | 'soft' | 'danger' | 'outline'
type ButtonSize = 'sm' | 'md' | 'lg'

const buttonBase =
  'relative inline-flex items-center justify-center gap-2 border-2 font-black select-none cursor-pointer whitespace-nowrap ' +
  'transition-[transform,background-color,box-shadow,color] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] ' +
  'active:translate-x-1 active:translate-y-1 active:shadow-none disabled:opacity-40 disabled:pointer-events-none'

const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'border-black bg-accent text-accent-ink shadow-[5px_5px_0_#000] hover:-translate-y-0.5',
  soft: 'border-accent bg-accent-soft text-accent-strong hover:bg-accent hover:text-accent-ink',
  ghost: 'border-transparent text-ink-2 hover:border-line-strong hover:bg-card-2 hover:text-ink',
  outline: 'border-line-strong bg-transparent text-ink-2 hover:bg-[#f4f0e6] hover:text-black',
  danger: 'border-danger bg-transparent text-danger hover:bg-danger hover:text-black',
}

const buttonSizes: Record<ButtonSize, string> = {
  sm: 'h-10 px-3.5 text-xs',
  md: 'h-10 px-5 text-sm',
  lg: 'h-12 px-7 text-base',
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <button className={`${buttonBase} ${buttonVariants[variant]} ${buttonSizes[size]} ${className}`} {...props} />
}

export function IconButton({
  label,
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={`inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center border-2 border-transparent text-ink-2 transition-all duration-150 hover:border-line-strong hover:bg-accent hover:text-accent-ink active:translate-x-0.5 active:translate-y-0.5 ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

// ── Inputs ──────────────────────────────────────────────────────────────────

/**
 * Fields are recessed rather than raised: the material reads as a well cut into
 * the surface, so the inset shadow does the work a border used to.
 */
const fieldBase =
  'w-full border-2 border-line-strong bg-card text-sm text-ink transition-colors duration-150 ' +
  'focus:border-accent focus:bg-card-2 focus:outline-none'

export function TextInput({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${fieldBase} px-4 py-2.5 placeholder:text-faint ${className}`} {...props} />
}

export function Select({ className = '', children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  // appearance-none with no indicator made every dropdown look like a text field
  return (
    <div className="relative">
      <select className={`${fieldBase} cursor-pointer appearance-none px-4 py-2.5 pe-9 ${className}`} {...props}>
        {children}
      </select>
      <span aria-hidden className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-ink-2">
        <svg width="12" height="8" viewBox="0 0 12 8" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M1 1.5 6 6.5 11 1.5" />
        </svg>
      </span>
    </div>
  )
}

export function Label({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-semibold text-ink-2">
      {children}
    </label>
  )
}

/**
 * A single-choice control. Modelled as a radio group rather than a tablist — these
 * buttons switch a value, they do not reveal tab panels — with the arrow-key
 * navigation a radio group is expected to have. The selected segment is a slab of
 * selected slab that sits proud of the recessed track.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: Array<{ value: T; label: string }>
  value: T
  onChange: (v: T) => void
  ariaLabel?: string
}) {
  const move = useCallback(
    (dir: 1 | -1) => {
      const i = options.findIndex((o) => o.value === value)
      const next = options[(i + dir + options.length) % options.length]
      if (next) onChange(next.value)
    },
    [options, value, onChange],
  )

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="flex border-2 border-line-strong bg-card p-1"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          // roving tabindex: the group is one tab stop, arrows move within it
          tabIndex={value === o.value ? 0 : -1}
          onClick={() => onChange(o.value)}
          onKeyDown={(e) => {
            // in RTL the "previous" arrow is ArrowRight, so both pairs are mapped
            if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
              e.preventDefault()
              move(-1)
            } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
              e.preventDefault()
              move(1)
            }
          }}
          className={`flex-1 cursor-pointer border-2 px-3.5 py-1.5 text-xs font-black transition-all duration-150 ${ value === o.value ? 'border-black bg-accent text-accent-ink' : 'border-transparent text-ink-2 hover:border-line hover:text-ink' }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-10 w-14 shrink-0 cursor-pointer border-2 transition-all duration-150 ${ checked ? 'border-accent bg-accent' : 'border-line-strong bg-app' }`}
    >
      {/* off reads as an empty well, on as a filled block pushed to the end —
          position, fill and border all say the same thing */}
      <span
        className={`absolute top-[7px] h-[22px] w-[22px] border-2 transition-all duration-150 ${ checked ? 'start-[27px] border-black bg-black' : 'start-[3px] border-line-strong bg-transparent' }`}
      />
    </button>
  )
}

// ── Modal ───────────────────────────────────────────────────────────────────

export function Modal({
  open,
  onClose,
  title,
  children,
  width = 'max-w-lg',
}: {
  open: boolean
  onClose: () => void
  title?: string
  children: ReactNode
  width?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const titleId = useRef(`modal-title-${Math.random().toString(36).slice(2, 8)}`).current

  useFocusTrap(ref, open)
  useScrollLock(open)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    const t = window.setTimeout(
      () => ref.current?.querySelector<HTMLElement>('input, textarea, select, button')?.focus(),
      30,
    )
    return () => {
      window.removeEventListener('keydown', onKey)
      window.clearTimeout(t)
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6 animate-fade-in" dir="rtl">
      {/* the scrim dims and blurs, so the sheet has depth to sit in front of */}
      <div
        className="absolute inset-0 bg-black/80"
        onClick={onClose}
        aria-hidden
      />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : 'گفت‌وگو'}
        className={`relative w-full ${width} max-h-[92dvh] overflow-y-auto border-3 border-line-strong bg-card p-6 shadow-[10px_10px_0_#000] animate-slide-up sm:animate-pop-in`}
      >
        {/* grab handle: this sheet is a physical thing that came up from the edge */}
        <div className="mb-3 flex justify-center sm:hidden" aria-hidden>
          <span className="h-1 w-10 bg-line-strong" />
        </div>
        {title && (
          <h2 id={titleId} className="mb-5 text-lg font-extrabold tracking-[-0.01em]">
            {title}
          </h2>
        )}
        {children}
      </div>
    </div>
  )
}

// ── Misc ────────────────────────────────────────────────────────────────────

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'accent' | 'turq' | 'danger' | 'holiday' }) {
  const tones: Record<string, string> = {
    neutral: 'bg-card-2 text-ink-2',
    accent: 'bg-accent-soft text-accent-strong',
    turq: 'bg-turq-soft text-turq',
    danger: 'bg-danger/12 text-danger',
    holiday: 'bg-holiday text-holiday-ink',
  }
  return <span className={`inline-flex items-center gap-1 border border-current px-2.5 py-0.5 text-[11px] font-black ${tones[tone]}`}>{children}</span>
}

/** Opaque ruled content surface for dense working information. */
export function Card({ className = '', children }: { className?: string; children: ReactNode }) {
  return <div className={`border-2 border-line-strong bg-card shadow-[5px_5px_0_#000] ${className}`}>{children}</div>
}

