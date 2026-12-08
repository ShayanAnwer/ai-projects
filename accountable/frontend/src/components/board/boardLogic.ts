/** Board helpers: columns, column figures and the optimistic move. Same rules as the backend. */
import type { Deal } from '../../api/types'
import { expected, isLate, isOpen } from '../../lib/deals'
import { STAGE_KEYS, type StageKey, usualProbability } from '../../lib/stages'

export type Columns = Record<StageKey, Deal[]>

export function byPosition(a: Deal, b: Deal): number {
  return a.position - b.position || a.id - b.id
}

export function boardColumns(deals: Deal[]): Columns {
  const columns = Object.fromEntries(STAGE_KEYS.map((k) => [k, [] as Deal[]])) as Columns
  for (const d of deals) columns[d.stage].push(d)
  for (const k of STAGE_KEYS) columns[k].sort(byPosition)
  return columns
}

export interface Figures {
  count: number
  valueCents: number
  expectedCents: number
}

export function columnFigures(deals: Deal[]): Figures {
  return {
    count: deals.length,
    valueCents: deals.reduce((sum, d) => sum + d.value_cents, 0),
    expectedCents: deals.reduce((sum, d) => sum + d.expected_cents, 0),
  }
}

/** Open deals only: the board header and the column share bars. */
export function openFigures(deals: Deal[]): Figures {
  return columnFigures(deals.filter((d) => isOpen(d.stage)))
}

/**
 * The deal at `index` in `stage`'s column, both columns renumbered 0..n-1.
 * A stage change takes the new stage's usual probability; Won and Lost set the close date to today.
 * Returns a new array; the input is left as it was (so it can be put back on failure).
 */
export function moveDealLocally(deals: Deal[], id: number, stage: StageKey, index: number, today: string): Deal[] {
  const moving = deals.find((d) => d.id === id)
  if (!moving) return deals
  const changed = moving.stage !== stage
  let updated: Deal = { ...moving, stage }
  if (changed) {
    const probability = usualProbability(stage)
    const closeDate = stage === 'won' || stage === 'lost' ? today : moving.close_date
    updated = {
      ...updated,
      probability,
      close_date: closeDate,
      open: isOpen(stage),
      expected_cents: expected(moving.value_cents, probability),
    }
    updated.late = isLate(updated, today)
  }
  const columns = boardColumns(deals.filter((d) => d.id !== id))
  const target = columns[stage]
  const at = Math.max(0, Math.min(index, target.length))
  target.splice(at, 0, updated)
  const positions = new Map<number, number>()
  for (const k of STAGE_KEYS) columns[k].forEach((d, i) => positions.set(d.id, i))
  return deals.map((d) => {
    const base = d.id === id ? updated : d
    return { ...base, position: positions.get(d.id) ?? base.position }
  })
}
