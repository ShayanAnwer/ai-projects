import { render, screen, within } from '@testing-library/react'
import { FunnelChart, HiddenTable, RevenueChart, WonLostChart } from './Charts'
import type { FunnelColumn, RevenuePoint, WonLostPoint } from './chartData'

// jsdom does no layout, so give every element a size and a ResizeObserver; then Recharts draws the charts.
class StubResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', StubResizeObserver)
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(250)
})

afterAll(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const revenue = (label: string, wonCents: number): RevenuePoint => ({
  month: label,
  label,
  won: wonCents / 100,
  wonCents,
})

function rowsOf(caption: string): string[][] {
  const table = screen.getByRole('table', { name: caption })
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => Array.from(row.querySelectorAll('th, td'), (c) => c.textContent ?? ''))
}

describe('charts', () => {
  it('hidden table: a header row, then each row led by a row header', () => {
    render(<HiddenTable caption="Figures" head={['Month', 'Won']} rows={[['Jan', 3]]} />)
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Month', 'Won'])
    expect(screen.getByRole('rowheader', { name: 'Jan' })).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: '3' })).toBeInTheDocument()
  })

  it('revenue: each month in the table and the current month labelled on the chart', () => {
    const data = [revenue('Oct', 900_000), revenue('Nov', 200_000), revenue('Dec', 4_850_000)]
    const { container } = render(<RevenueChart data={data} />)
    expect(rowsOf('Revenue won by month, USD')).toEqual([
      ['Oct', '$9,000 USD'],
      ['Nov', '$2,000 USD'],
      ['Dec', '$48,500 USD'],
    ])
    expect(container.querySelector('svg text')).not.toBeNull()
    expect(container).toHaveTextContent('$48,500 USD')
  })

  it('revenue: an empty year still has its table', () => {
    render(<RevenueChart data={[]} />)
    expect(rowsOf('Revenue won by month, USD')).toEqual([])
  })

  it('won and lost: lost counts read as positive numbers', () => {
    const data: WonLostPoint[] = [
      { month: '2026-11', label: 'Nov', won: 2, lost: -1 },
      { month: '2026-12', label: 'Dec', won: 0, lost: -3 },
    ]
    const { container } = render(<WonLostChart data={data} />)
    expect(rowsOf('Deals won and lost by month')).toEqual([
      ['Nov', '2', '1'],
      ['Dec', '0', '3'],
    ])
    expect(container.querySelector('.recharts-wrapper')).not.toBeNull()
  })

  it('won and lost: no deals at all still draws an axis', () => {
    const { container } = render(<WonLostChart data={[{ month: '2026-12', label: 'Dec', won: 0, lost: 0 }]} />)
    expect(rowsOf('Deals won and lost by month')).toEqual([['Dec', '0', '0']])
    expect(container.querySelector('.recharts-wrapper')).not.toBeNull()
  })

  it('funnel: a column per stage with its value and conversion from the stage before', () => {
    const columns: FunnelColumn[] = [
      { stage: 'new', label: 'New', value_cents: 1_000_000, count: 4, conversion_pct: null, share: 1 },
      { stage: 'qualified', label: 'Qualified', value_cents: 770_000, count: 3, conversion_pct: 77, share: 0.77 },
      { stage: 'proposal', label: 'Proposal', value_cents: 0, count: 0, conversion_pct: null, share: 0 },
    ]
    const { container } = render(<FunnelChart columns={columns} />)
    expect(rowsOf('Sales funnel: value reaching each stage, USD')).toEqual([
      ['New', '$10,000 USD', '4', '—'],
      ['Qualified', '$7,700 USD', '3', '77%'],
      ['Proposal', '$0 USD', '0', '—'],
    ])
    const svg = container.querySelector('svg')!
    expect(svg.querySelectorAll('rect')).toHaveLength(3)
    expect(svg).toHaveTextContent('77%')
    expect(svg).toHaveTextContent('–')
  })

  it('every chart colour is a token, so the charts follow the mode', () => {
    const { container } = render(
      <>
        <RevenueChart data={[revenue('Nov', 200_000), revenue('Dec', 4_850_000)]} />
        <WonLostChart data={[{ month: '2026-12', label: 'Dec', won: 2, lost: -1 }]} />
        <FunnelChart
          columns={[
            { stage: 'new', label: 'New', value_cents: 1_000, count: 2, conversion_pct: null, share: 1 },
            { stage: 'won', label: 'Won', value_cents: 500, count: 1, conversion_pct: 50, share: 0.5 },
          ]}
        />
      </>,
    )
    const colours = Array.from(container.querySelectorAll('svg *')).flatMap((el) =>
      ['fill', 'stroke', 'stop-color'].flatMap((name) => [
        el.getAttribute(name),
        (el as SVGElement).style.getPropertyValue(name),
      ]),
    )
    const painted = colours.filter((c) => c && c !== 'none' && c !== 'transparent' && c !== 'currentColor')
    expect(painted.length).toBeGreaterThan(0)
    // A gradient's url(#…) is fine: its stops are checked here too.
    for (const colour of painted) expect(colour).toMatch(/^(var\(--[\w-]+\)|url\(#[\w-]+\))$/)
  })

  it('funnel: a single stage has no conversion bands', () => {
    const { container } = render(
      <FunnelChart
        columns={[{ stage: 'new', label: 'New', value_cents: 500, count: 1, conversion_pct: null, share: 1 }]}
      />,
    )
    expect(container.querySelectorAll('svg path')).toHaveLength(0)
    expect(rowsOf('Sales funnel: value reaching each stage, USD')).toEqual([['New', '$5 USD', '1', '—']])
  })
})
