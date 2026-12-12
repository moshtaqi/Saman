import { describe, expect, it } from 'vitest'
import { overdueTasks, tagCounts } from '@/lib/selectors'
import type { Task } from '@/types'

const base = (over: Partial<Task>): Task => ({
  id: over.id ?? 'x', title: over.title ?? 'کار', date: over.date ?? '1405-06-10',
  priority: 'medium', status: over.status ?? 'todo', tags: over.tags ?? [],
  actualDuration: 0, recurrence: over.recurrence ?? { type: 'none' },
  createdAt: 0, updatedAt: 0, ...over,
})

describe('overdueTasks', () => {
  const today = '1405-06-10'

  it('surfaces unfinished one-off tasks from before today', () => {
    const list = [base({ id: 'a', date: '1405-06-08' }), base({ id: 'b', date: '1405-06-09' })]
    expect(overdueTasks(list, today, {}).map((t) => t.id)).toEqual(['b', 'a'])
  })

  it('never includes today or the future', () => {
    const list = [base({ id: 'today', date: today }), base({ id: 'later', date: '1405-06-12' })]
    expect(overdueTasks(list, today, {})).toHaveLength(0)
  })

  it('excludes completed work', () => {
    const list = [base({ id: 'done', date: '1405-06-08', status: 'done' })]
    expect(overdueTasks(list, today, {})).toHaveLength(0)
  })

  it('leaves recurring tasks alone — a missed occurrence is not a debt', () => {
    const list = [base({ id: 'daily', date: '1405-06-01', recurrence: { type: 'daily' } })]
    expect(overdueTasks(list, today, {})).toHaveLength(0)
  })

  it('stops looking past the window so ancient tasks do not pile up', () => {
    const list = [base({ id: 'ancient', date: '1405-04-01' })]
    expect(overdueTasks(list, today, {})).toHaveLength(0)
    expect(overdueTasks(list, today, {}, 400)).toHaveLength(1)
  })
})

describe('tagCounts', () => {
  it('counts open tasks per tag, busiest first', () => {
    const list = [
      base({ id: '1', tags: ['کار', 'مهم'] }),
      base({ id: '2', tags: ['کار'] }),
      base({ id: '3', tags: ['خانه'], status: 'done' }),
    ]
    expect(tagCounts(list, {})).toEqual([
      { tag: 'کار', count: 2 },
      { tag: 'مهم', count: 1 },
    ])
  })
})
