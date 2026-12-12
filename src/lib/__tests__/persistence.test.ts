import { describe, expect, it } from 'vitest'

// The stores persist to localStorage, which a node test environment does not
// have; without it zustand disables the middleware and never attaches the
// `persist` API this file inspects. The shim goes in before the modules load,
// so they are imported dynamically rather than at the top.
class MemoryStorage {
  private map = new Map<string, string>()
  get length() { return this.map.size }
  key(i: number) { return [...this.map.keys()][i] ?? null }
  getItem(k: string) { return this.map.get(k) ?? null }
  setItem(k: string, v: string) { this.map.set(k, String(v)) }
  removeItem(k: string) { this.map.delete(k) }
  clear() { this.map.clear() }
}
globalThis.localStorage = new MemoryStorage() as unknown as Storage

const { useTasksStore } = await import('@/stores/tasks')
const { useHabitsStore } = await import('@/stores/habits')

/**
 * Guards the two halves of the rehydration contract.
 *
 * `migrate` and `merge` do different jobs and neither covers the other:
 *
 *   - Without `migrate`, zustand DISCARDS persisted state whose version does not
 *     match the current one. Dropping it is silent and total — every habit
 *     stored under an older version simply disappears on upgrade. That happened
 *     here once already.
 *   - `migrate` alone is not enough either: it only runs on a version mismatch,
 *     and an imported backup carries the current version, so a malformed record
 *     would walk straight past it into a screen that dereferences it and throws.
 *     That is `merge`'s job.
 *
 * Losing either one is invisible until someone's data is already gone, so the
 * presence of both is asserted rather than left to review.
 */
describe('store rehydration contract', () => {
  const stores = [
    ['tasks', useTasksStore],
    ['habits', useHabitsStore],
  ] as const

  for (const [name, store] of stores) {
    it(`${name} keeps a migrate, so a version bump cannot silently drop stored data`, () => {
      expect(typeof store.persist.getOptions().migrate).toBe('function')
    })

    it(`${name} keeps a merge, so an imported payload is validated on every load`, () => {
      expect(typeof store.persist.getOptions().merge).toBe('function')
    })
  }

  it('passes a same-version payload through migrate untouched', () => {
    const migrate = useHabitsStore.persist.getOptions().migrate!
    const payload = { habits: [{ id: 'h1', title: 'x' }] }
    expect(migrate(payload, 1)).toBe(payload)
  })

  it('repairs a habit with no frequency during merge rather than throwing', () => {
    const merge = useHabitsStore.persist.getOptions().merge!
    const current = useHabitsStore.getState()
    const merged = merge({ habits: [{ id: 'h1', title: 'ورزش' }] }, current) as typeof current
    expect(merged.habits).toHaveLength(1)
    expect(merged.habits[0].frequency).toEqual({ type: 'daily' })
    // the actions must survive the merge or the store is inert
    expect(typeof merged.toggleCompletion).toBe('function')
  })

  it('repairs a task with no recurrence during merge', () => {
    const merge = useTasksStore.persist.getOptions().merge!
    const current = useTasksStore.getState()
    const merged = merge({ tasks: { t1: { id: 't1', title: 'کار', date: '1405-06-10' } } }, current) as typeof current
    expect(merged.tasks.t1.recurrence).toEqual({ type: 'none' })
    expect(typeof merged.addTask).toBe('function')
  })
})
