/** Shaping dashboard figures for the charts. Kept apart from the SVG so it can be tested. */
import type { Dashboard, FunnelStep, MonthFigures, StageFigures } from '../../api/types'

export interface RevenuePoint {
  month: string
  label: string
  /** Dollars, for the chart's axis. */
  won: number
  wonCents: number
}

/** Exactly 12 months ending with `endMonth` ("2026-12"), missing ones filled with zeros. */
export function fillMonths(months: MonthFigures[], endMonth: string): MonthFigures[] {
  const byKey = new Map(months.map((m) => [m.month, m]))
  const [year, month] = endMonth.split('-').map(Number)
  const out: MonthFigures[] = []
  for (let i = 11; i >= 0; i--) {
    const d = new Date(year, month - 1 - i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    out.push(
      byKey.get(key) ?? {
        month: key,
        label: d.toLocaleString('en-US', { month: 'short' }),
        year: d.getFullYear(),
        won_cents: 0,
        won_count: 0,
        lost_count: 0,
      },
    )
  }
  return out
}

export function revenueSeries(months: MonthFigures[]): RevenuePoint[] {
  return months.map((m) => ({ month: m.month, label: m.label, won: m.won_cents / 100, wonCents: m.won_cents }))
}

export interface WonLostPoint {
  month: string
  label: string
  won: number
  /** Negative, so the bar goes down from the line. */
  lost: number
}

export function wonLostSeries(months: MonthFigures[]): WonLostPoint[] {
  return months.map((m) => ({ month: m.month, label: m.label, won: m.won_count, lost: -m.lost_count }))
}

export interface FunnelColumn extends FunnelStep {
  /** Height as a share of the first column, 0..1. */
  share: number
}

export function funnelColumns(steps: FunnelStep[]): FunnelColumn[] {
  const first = steps[0]?.value_cents ?? 0
  return steps.map((s, i) => ({
    ...s,
    share: first ? s.value_cents / first : 0,
    conversion_pct: i === 0 ? null : s.conversion_pct,
  }))
}

/** Conversion worked out from the values, for checking the server's. */
export function conversion(previous: number, current: number): number | null {
  return previous ? Math.round((current / previous) * 100) : null
}

export interface StageBlock extends StageFigures {
  /** Width share of the open pipeline, with a floor so empty stages stay readable. */
  grow: number
}

export function stageBlocks(byStage: StageFigures[]): StageBlock[] {
  const total = byStage.reduce((sum, s) => sum + s.value_cents, 0)
  return byStage.map((s) => ({ ...s, grow: total ? Math.max(s.value_cents / total, 0.17) : 1 }))
}

/** "+28% on November", "-14% on November", or null when last month had nothing. */
export function changeText(pct: number | null, monthName: string): string | null {
  if (pct === null) return null
  if (pct === 0) return `Same as ${monthName}`
  return `${pct > 0 ? '+' : ''}${pct}% on ${monthName}`
}

/** "Same as November", "1 more than November", "2 fewer than November". */
export function countChangeText(change: number, monthName: string): string {
  if (change === 0) return `Same as ${monthName}`
  return change > 0 ? `${change} more than ${monthName}` : `${-change} fewer than ${monthName}`
}

export function monthName(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleString('en-US', { month: 'long' })
}

export function followUpCount(d: Dashboard): number {
  return Object.values(d.follow_ups).reduce((sum, list) => sum + list.length, 0)
}
