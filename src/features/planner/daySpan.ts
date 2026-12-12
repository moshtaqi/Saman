import type { Task } from '@/types'

const MIN_DURATION = 15

/** the band a working day actually occupies, before content widens it */
export const DEFAULT_START_HOUR = 7
export const DEFAULT_END_HOUR = 23

export function minutesOf(time: string): number {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

/**
 * The hour range a timetable should show.
 *
 * A full 24-hour grid is two thirds empty for every real day, so the span is
 * clamped to working hours — but Outlook's objection to hiding hours is sound:
 * a hidden hour can hold an event. So the clamp only ever shrinks the empty end
 * of the day, and widens again to cover anything scheduled outside it. Nothing
 * that exists is ever out of view.
 *
 * Shared by the day and week grids so the two cannot drift apart.
 */
export function daySpan(timed: Task[], fullDay = false): [number, number] {
  if (fullDay) return [0, 24]
  const starts = timed.filter((t) => t.startTime).map((t) => minutesOf(t.startTime!))
  if (!starts.length) return [DEFAULT_START_HOUR, DEFAULT_END_HOUR]
  const ends = timed
    .filter((t) => t.startTime)
    .map((t) => minutesOf(t.endTime ?? t.startTime!))
  return [
    Math.min(DEFAULT_START_HOUR, Math.floor(Math.min(...starts) / 60)),
    Math.max(DEFAULT_END_HOUR, Math.min(24, Math.ceil(Math.max(...ends) / 60) + 1)),
  ]
}

export interface LayoutBlock {
  task: Task
  startMin: number
  durationMin: number
  lane: number
  laneCount: number
}

/** Pack overlapping tasks into lanes so blocks never visually collide. */
export function layout(tasks: Task[]): LayoutBlock[] {
  const items = tasks
    .filter((t) => t.startTime)
    .map((t) => {
      const [h, m] = t.startTime!.split(':').map(Number)
      const startMin = h * 60 + m
      let endMin = startMin + (t.estimatedDuration ?? 60)
      if (t.endTime) {
        const [h2, m2] = t.endTime.split(':').map(Number)
        endMin = Math.max(startMin + MIN_DURATION, h2 * 60 + m2)
      }
      return { task: t, startMin, durationMin: Math.max(MIN_DURATION, endMin - startMin) }
    })
    .sort((a, b) => a.startMin - b.startMin)

  const result: LayoutBlock[] = []
  let cluster: LayoutBlock[] = []
  let clusterEnd = -1

  const flush = () => {
    if (!cluster.length) return
    const lanesEnds: number[] = []
    for (const b of cluster) {
      let lane = lanesEnds.findIndex((end) => end <= b.startMin)
      if (lane === -1) {
        lane = lanesEnds.length
        lanesEnds.push(b.startMin + b.durationMin)
      } else {
        lanesEnds[lane] = b.startMin + b.durationMin
      }
      b.lane = lane
    }
    for (const b of cluster) b.laneCount = lanesEnds.length
    result.push(...cluster)
    cluster = []
    clusterEnd = -1
  }

  for (const it of items as LayoutBlock[]) {
    if (cluster.length && it.startMin >= clusterEnd) flush()
    cluster.push(it)
    clusterEnd = Math.max(clusterEnd, it.startMin + it.durationMin)
  }
  flush()
  return result
}
