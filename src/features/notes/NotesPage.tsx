import { useEffect, useMemo, useState } from 'react'
import { Button, TextInput } from '@/components/ui/primitives'
import { EmptyState } from '@/components/EmptyState'
import { useNotesStore } from '@/stores/notes'
import { useUiStore } from '@/stores/ui'
import { faNum, faIncludes } from '@/lib/fa'
import { formatShort } from '@/lib/date/service'
import { cn } from '@/lib/cn'
import { IconNote, IconPin, IconTrash } from '@/components/icons'

export function NotesPage() {
  const notes = useNotesStore((s) => s.notes)
  const addNote = useNotesStore((s) => s.addNote)
  const updateNote = useNotesStore((s) => s.updateNote)
  const removeNote = useNotesStore((s) => s.removeNote)
  const restoreNote = useNotesStore((s) => s.restoreNote)
  const pushToast = useUiStore((s) => s.pushToast)
  const targetNoteId = useUiStore((s) => s.targetNoteId)
  const targetNote = useUiStore((s) => s.targetNote)
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim()
    const list = [...notes].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt)
    if (!q) return list
    return list.filter((n) => faIncludes(n.title, q) || faIncludes(n.body, q))
  }, [notes, query])

  useEffect(() => {
    if (!targetNoteId) return
    setQuery('')
    const timer = window.setTimeout(() => {
      const card = document.querySelector<HTMLElement>(`[data-note-id="${CSS.escape(targetNoteId)}"]`)
      card?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      document.getElementById(`note-title-${targetNoteId}`)?.focus()
      window.setTimeout(() => targetNote(undefined), 1800)
    }, 60)
    return () => window.clearTimeout(timer)
  }, [targetNote, targetNoteId])

  function create() {
    const n = addNote({})
    requestAnimationFrame(() => document.getElementById(`note-title-${n.id}`)?.focus())
  }

  return (
    <div className="neo-page max-w-5xl">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold md:text-2xl">یادداشت‌ها</h1>
          <p className="mt-1 text-sm text-faint">{faNum(notes.length)} یادداشت</p>
        </div>
        <div className="flex w-full max-w-md gap-2">
          <TextInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="جستجو در یادداشت‌ها…" aria-label="جستجوی یادداشت" />
          <Button onClick={create}>
            یادداشت جدید
          </Button>
        </div>
      </header>

      {filtered.length === 0 ? (
        <div className="bg-card shadow-card">
          <EmptyState
            icon={<IconNote width={25} height={25} />}
            title={query ? 'یادداشتی پیدا نشد' : 'دفترت خالی است'}
            description={query ? 'عبارت دیگری را امتحان کن.' : 'اولین یادداشت را بساز؛ ایده‌هایت اینجا امن هستند.'}
            actionLabel={query ? undefined : '+ یادداشت جدید'}
            onAction={create}
          />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((n) => (
            <article
              key={n.id}
              data-note-id={n.id}
              className={cn(
                'group flex flex-col  border bg-card p-4 shadow-card transition-all hover:-translate-y-0.5',
                n.pinned ? 'border-turq/40' : 'border-line',
                targetNoteId === n.id && 'neo-search-target',
              )}
            >
              <div className="mb-2 flex items-center gap-1.5">
                <input
                  id={`note-title-${n.id}`}
                  value={n.title}
                  onChange={(e) => updateNote(n.id, { title: e.target.value })}
                  placeholder="عنوان…"
                  aria-label="عنوان یادداشت"
                  className="min-h-6 min-w-0 flex-1 bg-transparent py-0.5 text-sm font-bold text-ink placeholder:text-faint focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                />
                <button
                  onClick={() => updateNote(n.id, { pinned: !n.pinned })}
                  aria-label={n.pinned ? 'برداشتن سنجاق' : 'سنجاق کردن'}
                  title={n.pinned ? 'سنجاق شده' : 'سنجاق'}
                  className={cn(
                    'cursor-pointer  p-1 text-xs transition-colors hover:bg-card-2 focus-visible:opacity-100',
                    n.pinned ? 'text-turq' : 'text-faint opacity-0 group-hover:opacity-100',
                  )}
                >
                  <IconPin width={14} height={14} />
                </button>
                <button
                  onClick={() => {
                    const index = useNotesStore.getState().notes.findIndex((x) => x.id === n.id)
                    removeNote(n.id)
                    pushToast('یادداشت حذف شد', n.title || n.body.slice(0, 40) || undefined, 'danger', {
                      label: 'واگرد',
                      run: () => restoreNote(n, index),
                    })
                  }}
                  aria-label={`حذف یادداشت ${n.title || 'بی‌عنوان'}`}
                  title="حذف"
                  className="cursor-pointer p-1 text-xs text-faint opacity-0 transition-all hover:bg-danger/10 hover:text-danger focus-visible:opacity-100 group-hover:opacity-100"
                >
                  <IconTrash width={14} height={14} />
                </button>
              </div>
              <textarea
                value={n.body}
                onChange={(e) => updateNote(n.id, { body: e.target.value })}
                aria-label={`متن یادداشت ${n.title || 'بی‌عنوان'}`}
                placeholder="بنویس…"
                rows={6}
                className="w-full flex-1 resize-none bg-transparent text-[13px] leading-relaxed text-ink-2 placeholder:text-faint focus:outline-none"
              />
              <p className="mt-2 text-[10px] text-faint">{formatShort(new Date(n.updatedAt))}</p>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
