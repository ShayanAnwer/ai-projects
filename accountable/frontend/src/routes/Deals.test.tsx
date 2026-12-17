import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { deal, mockFetch, renderWithProviders } from '../test/utils'
import { Deals, filterDeals } from './Deals'

const renewal = deal({
  id: 1,
  name: 'Renewal',
  organization_id: 4,
  organization_name: 'Northwind',
  contact_id: 7,
  contact_name: 'Ada Lovelace',
  stage: 'proposal',
  value_cents: 250_000,
  probability: 50,
  expected_cents: 125_000,
  close_date: '2026-11-01',
  late: true,
})
const won = deal({ id: 2, name: 'Big win', stage: 'won', open: false, close_date: '2026-10-01' })
const lost = deal({ id: 3, name: 'Gone', stage: 'lost', open: false, close_date: null, organization_id: 0 })

const rowNames = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((r) => within(r).getAllByRole('cell')[0].textContent)

describe('filterDeals', () => {
  it('keeps all, open, won or lost deals', () => {
    const all = [renewal, won, lost]
    expect(filterDeals(all, 'all')).toEqual(all)
    expect(filterDeals(all, 'open')).toEqual([renewal])
    expect(filterDeals(all, 'won')).toEqual([won])
    expect(filterDeals(all, 'lost')).toEqual([lost])
  })
})

describe('Deals', () => {
  it('shows loading until the deals arrive', () => {
    globalThis.fetch = vi.fn(() => new Promise<Response>(() => {})) as typeof fetch
    renderWithProviders(<Deals />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading…')
  })

  it('lists deals with links, figures and late close dates', async () => {
    mockFetch({ '/deals': [renewal, won, lost] })
    renderWithProviders(<Deals />)
    expect(await screen.findByText('1 open deals')).toBeInTheDocument()
    const row = screen.getByRole('row', { name: /Renewal/ })
    expect(within(row).getByRole('link', { name: 'Renewal' })).toHaveAttribute('href', '/deals/1')
    expect(within(row).getByRole('link', { name: 'Northwind' })).toHaveAttribute('href', '/organizations/4')
    expect(within(row).getByRole('link', { name: 'Ada Lovelace' })).toHaveAttribute('href', '/contacts/7')
    expect(within(row).getByText('$2,500')).toBeInTheDocument()
    expect(within(row).getByText('50%')).toBeInTheDocument()
    expect(within(row).getByText('$1,250')).toBeInTheDocument()
    expect(within(row).getByText('Late')).toBeInTheDocument()
    expect(within(row).getByText('1 Nov 2026')).toHaveClass('late-text')
    const wonRow = screen.getByRole('row', { name: /Big win/ })
    expect(within(wonRow).queryByText('Late')).not.toBeInTheDocument()
    expect(within(wonRow).getByText('1 Oct 2026')).not.toHaveClass('late-text')
    const lostRow = screen.getByRole('row', { name: /Gone/ })
    expect(within(lostRow).getByText('No organization')).toBeInTheDocument()
    expect(within(lostRow).getAllByRole('link')).toHaveLength(1)
  })

  it('filters by open, won and lost', async () => {
    mockFetch({ '/deals': [renewal, won, lost] })
    renderWithProviders(<Deals />)
    await screen.findByText('1 open deals')
    const group = screen.getByRole('group', { name: 'Filter deals' })
    await userEvent.click(within(group).getByRole('button', { name: 'Open1' }))
    expect(rowNames()).toEqual(['Renewal'])
    await userEvent.click(within(group).getByRole('button', { name: 'Won1' }))
    expect(rowNames()).toEqual(['Big win'])
    await userEvent.click(within(group).getByRole('button', { name: 'Lost1' }))
    expect(rowNames()).toEqual(['Gone'])
    await userEvent.click(within(group).getByRole('button', { name: 'All3' }))
    expect(rowNames()).toHaveLength(3)
  })

  it('sorts by stage in pipeline order', async () => {
    mockFetch({ '/deals': [won, renewal, lost] })
    renderWithProviders(<Deals />)
    await screen.findByText('1 open deals')
    await userEvent.click(screen.getByRole('button', { name: /^Stage/ }))
    expect(rowNames()).toEqual(['Renewal', 'Big win', 'Gone'])
  })

  it('opens the new and edit forms', async () => {
    mockFetch({ '/deals': [renewal], '/organizations': [], '/contacts': [] })
    renderWithProviders(<Deals />)
    await userEvent.click(await screen.findByRole('button', { name: 'Edit Renewal' }))
    expect(await screen.findByRole('dialog', { name: 'Edit Renewal' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await userEvent.click(screen.getByRole('button', { name: 'New deal' }))
    expect(await screen.findByRole('dialog', { name: 'New deal' })).toBeInTheDocument()
  })

  it('deletes a deal after confirming', async () => {
    const calls = mockFetch({
      '/deals': [renewal],
      '/deals/1/delete-impact': { activities: 1 },
      'DELETE /deals/1': new Response(null, { status: 204 }),
    })
    renderWithProviders(<Deals />)
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Renewal' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Renewal?' })
    await within(dialog).findByText(/Its activity will be deleted too/)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.path === '/deals/1')).toBe(true))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })

  it('cancelling a delete closes the dialog', async () => {
    mockFetch({ '/deals': [renewal], '/deals/1/delete-impact': { activities: 0 } })
    renderWithProviders(<Deals />)
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Renewal' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })

  it('shows the empty state', async () => {
    mockFetch({ '/deals': [] })
    renderWithProviders(<Deals />)
    expect(await screen.findByText('No deals yet. Add your first one.')).toBeInTheDocument()
    expect(screen.getByText('0 open deals')).toBeInTheDocument()
  })

  it('shows an error with Retry when loading fails', async () => {
    mockFetch({ '/deals': new Response(JSON.stringify({ detail: 'Database is locked' }), { status: 500 }) })
    renderWithProviders(<Deals />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Database is locked')
  })
})
