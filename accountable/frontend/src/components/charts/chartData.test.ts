import type { Dashboard, FunnelStep, MonthFigures } from '../../api/types'
import {
  changeText,
  conversion,
  countChangeText,
  fillMonths,
  followUpCount,
  funnelColumns,
  monthName,
  revenueSeries,
  stageBlocks,
  wonLostSeries,
} from './chartData'

const m = (month: string, won_cents = 0, won_count = 0, lost_count = 0): MonthFigures => ({
  month,
  label: month,
  year: 2026,
  won_cents,
  won_count,
  lost_count,
})

describe('chart data', () => {
  it('fills 12 months with zeros, ending this month', () => {
    const filled = fillMonths([m('2026-12', 500, 1), m('2026-03', 100, 1, 2)], '2026-12')
    expect(filled).toHaveLength(12)
    expect(filled[0].month).toBe('2026-01')
    expect(filled[11]).toMatchObject({ month: '2026-12', won_cents: 500 })
    expect(filled[2]).toMatchObject({ month: '2026-03', lost_count: 2 })
    expect(filled[5]).toMatchObject({ month: '2026-06', won_cents: 0, won_count: 0, lost_count: 0, label: 'Jun' })
    expect(fillMonths([], '2027-02')[0].month).toBe('2026-03')
  })

  it('revenue in dollars and lost bars below the line', () => {
    expect(revenueSeries([m('2026-12', 4_850_000)])[0]).toMatchObject({ won: 48_500, wonCents: 4_850_000 })
    expect(wonLostSeries([m('2026-12', 0, 2, 3)])[0]).toMatchObject({ won: 2, lost: -3 })
  })

  it('funnel heights and conversions', () => {
    const steps: FunnelStep[] = [
      { stage: 'new', label: 'New', value_cents: 1000, count: 4, conversion_pct: null },
      { stage: 'qualified', label: 'Qualified', value_cents: 770, count: 3, conversion_pct: 77 },
      { stage: 'won', label: 'Won', value_cents: 0, count: 0, conversion_pct: 0 },
    ]
    const cols = funnelColumns(steps)
    expect(cols.map((c) => c.share)).toEqual([1, 0.77, 0])
    expect(cols[0].conversion_pct).toBeNull()
    expect(conversion(1000, 770)).toBe(77)
    expect(conversion(0, 5)).toBeNull()
    expect(funnelColumns([{ ...steps[0], value_cents: 0 }])[0].share).toBe(0)
  })

  it('stage blocks share the width, with a floor', () => {
    const blocks = stageBlocks([
      { stage: 'new', label: 'New', count: 1, value_cents: 100, expected_cents: 10, probability: 10 },
      { stage: 'qualified', label: 'Qualified', count: 1, value_cents: 900, expected_cents: 225, probability: 25 },
    ])
    expect(blocks.map((b) => b.grow)).toEqual([0.17, 0.9])
  })

  it('change wording', () => {
    expect(changeText(28, 'November')).toBe('+28% on November')
    expect(changeText(-14, 'November')).toBe('-14% on November')
    expect(changeText(0, 'November')).toBe('Same as November')
    expect(changeText(null, 'November')).toBeNull()
    expect(countChangeText(0, 'November')).toBe('Same as November')
    expect(countChangeText(1, 'November')).toBe('1 more than November')
    expect(countChangeText(-2, 'November')).toBe('2 fewer than November')
    expect(monthName('2026-11')).toBe('November')
  })

  it('counts open follow-ups across every group', () => {
    const one = { id: 1 }
    const followUps = { overdue: [one, one], today: [one], next_7_days: [], later: [one] }
    expect(followUpCount({ follow_ups: followUps } as unknown as Dashboard)).toBe(4)
  })
})
