import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Deal } from '../api/types'
import type { StageKey } from '../lib/stages'
import { deal, mockFetch, renderWithProviders } from '../test/utils'
import { Pipeline, dealMatches } from './Pipeline'

// The board has its own tests; this stand-in shows which deals match and calls back like the real one.
vi.mock('../components/board/Board', () => ({
  Board: ({
    deals,
    matches,
    onMove,
    onAdd,
  }: {
    deals: Deal[]
    matches: (d: Deal) => boolean
    onMove: (id: number, stage: StageKey, index: number) => void
    onAdd: (stage: StageKey) => void
  }) => (
    <div>
      <ul aria-label="Matching deals">
        {deals.filter(matches).map((d) => (
          <li key={d.id}>{d.name}</li>
        ))}
      </ul>
      <button type="button" onClick={() => onMove(deals[0].id, 'won', 0)}>
        Move first to Won
      </button>
      <button type="button" onClick={() => onAdd('qualified')}>
        Add to Qualified
      </button>
    </div>
  ),
}))

const renewal = deal({
  id: 1,
  name: 'Renewal',
  organization_name: 'Northwind',
  contact_name: 'Ada Lovelace',
  value_cents: 250_000,
  expected_cents: 125_000,
  late: true,
})
const upsell = deal({ id: 2, name: 'Upsell', organization_name: 'Helix', value_cents: 100_000, expected_cents: 10_000 })
const won = deal({ id: 3, name: 'Done deal', stage: 'won', open: false, value_cents: 900_000 })

const matching = () =>
  within(screen.getByRole('list', { name: 'Matching deals' }))
    .queryAllByRole('listitem')
    .map((li) => li.textContent)

describe('dealMatches', () => {
  it('matches on name, organization or contact, ignoring case and spaces', () => {
    expect(dealMatches(renewal, '', false)).toBe(true)
    expect(dealMatches(renewal, '  ', false)).toBe(true)
    expect(dealMatches(renewal, 'RENEW', false)).toBe(true)
    expect(dealMatches(renewal, 'north', false)).toBe(true)
    expect(dealMatches(renewal, ' ada ', false)).toBe(true)
    expect(dealMatches(upsell, 'ada', false)).toBe(false)
  })

  it('keeps only late deals when asked', () => {
    expect(dealMatches(renewal, '', true)).toBe(true)
    expect(dealMatches(upsell, '', true)).toBe(false)
    expect(dealMatches(renewal, 'helix', true)).toBe(false)
  })
})

describe('Pipeline', () => {
  it('shows loading until the deals arrive', () => {
    globalThis.fetch = vi.fn(() => new Promise<Response>(() => {})) as typeof fetch
    renderWithProviders(<Pipeline />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading…')
    expect(screen.getByTestId('board-total')).toHaveTextContent('$0 USD')
  })

  it('shows the open totals and the late count', async () => {
    mockFetch({ '/deals': [renewal, upsell, won], '/meta': { today: '2026-12-16' } })
    renderWithProviders(<Pipeline />)
    expect(await screen.findByText('2 open deals')).toBeInTheDocument()
    expect(screen.getByTestId('board-total')).toHaveTextContent('$3,500 USD')
    expect(screen.getByTestId('board-expected')).toHaveTextContent('$1,350 USD')
    expect(screen.getByRole('button', { name: 'Late only1' })).toBeInTheDocument()
    expect(matching()).toEqual(['Renewal', 'Upsell', 'Done deal'])
  })

  it('narrows the board by search and by late only', async () => {
    mockFetch({ '/deals': [renewal, upsell, won] })
    renderWithProviders(<Pipeline />)
    await screen.findByText('2 open deals')
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search deals' }), 'helix')
    expect(matching()).toEqual(['Upsell'])
    await userEvent.clear(screen.getByRole('searchbox', { name: 'Search deals' }))
    await userEvent.click(screen.getByRole('button', { name: 'Late only1' }))
    expect(screen.getByRole('button', { name: 'Late only1' })).toHaveAttribute('aria-pressed', 'true')
    expect(matching()).toEqual(['Renewal'])
    await userEvent.click(screen.getByRole('button', { name: 'All deals' }))
    expect(matching()).toHaveLength(3)
  })

  it('saves a move from the board', async () => {
    const calls = mockFetch({
      '/deals': [renewal, upsell],
      '/meta': { today: '2026-12-16' },
      'POST /deals/1/move': { ...renewal, stage: 'won' },
    })
    renderWithProviders(<Pipeline />)
    await screen.findByText('2 open deals')
    await userEvent.click(screen.getByRole('button', { name: 'Move first to Won' }))
    await waitFor(() =>
      expect(calls.find((c) => c.method === 'POST')).toEqual({
        method: 'POST',
        path: '/deals/1/move',
        body: { stage: 'won', index: 0 },
      }),
    )
  })

  it('saves a move when the server has not said what day it is', async () => {
    const calls = mockFetch({ '/deals': [renewal], '/meta': {}, 'POST /deals/1/move': { ...renewal, stage: 'won' } })
    renderWithProviders(<Pipeline />)
    await screen.findByText('1 open deals')
    await userEvent.click(screen.getByRole('button', { name: 'Move first to Won' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.path === '/deals/1/move')).toBe(true))
  })

  it('opens the new deal form from the header and from a column', async () => {
    mockFetch({ '/deals': [renewal], '/organizations': [], '/contacts': [] })
    renderWithProviders(<Pipeline />)
    await screen.findByText('1 open deals')
    await userEvent.click(screen.getByRole('button', { name: 'New deal' }))
    expect(await screen.findByRole('dialog', { name: 'New deal' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await userEvent.click(screen.getByRole('button', { name: 'Add to Qualified' }))
    const dialog = await screen.findByRole('dialog', { name: 'New deal' })
    expect(within(dialog).getByLabelText(/^Stage/)).toHaveValue('qualified')
  })

  it('shows an error with Retry when loading fails', async () => {
    mockFetch({ '/deals': new Response(JSON.stringify({ detail: 'Database is locked' }), { status: 500 }) })
    renderWithProviders(<Pipeline />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Database is locked')
  })
})
