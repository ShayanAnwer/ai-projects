import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { mockFetch, organization, renderWithProviders } from '../test/utils'
import { Organizations } from './Organizations'

const northwind = organization({
  id: 1,
  name: 'Northwind',
  industry: 'Retail',
  website: 'https://www.northwind.example/',
  contact_count: 3,
  open_deal_count: 2,
  open_pipeline_cents: 1_250_000,
})
const helix = organization({ id: 2, name: 'Helix' })

describe('Organizations', () => {
  it('shows loading until the organizations arrive', () => {
    globalThis.fetch = vi.fn(() => new Promise<Response>(() => {})) as typeof fetch
    renderWithProviders(<Organizations />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading…')
  })

  it('lists organizations with a short website link and figures', async () => {
    mockFetch({ '/organizations': [northwind, helix] })
    renderWithProviders(<Organizations />)
    expect(await screen.findAllByText('2 organizations')).toHaveLength(2)
    const row = screen.getByRole('row', { name: /Northwind/ })
    expect(within(row).getByRole('link', { name: 'Northwind' })).toHaveAttribute('href', '/organizations/1')
    expect(within(row).getByRole('link', { name: 'northwind.example' })).toHaveAttribute(
      'href',
      'https://www.northwind.example/',
    )
    expect(within(row).getByText('Retail')).toBeInTheDocument()
    expect(within(row).getByText('3')).toBeInTheDocument()
    expect(within(row).getByText('2')).toBeInTheDocument()
    expect(within(row).getByText('$12,500')).toBeInTheDocument()
    const helixRow = screen.getByRole('row', { name: /Helix/ })
    expect(within(helixRow).getAllByRole('link')).toHaveLength(1)
  })

  it('opens the new and edit forms', async () => {
    mockFetch({ '/organizations': [northwind] })
    renderWithProviders(<Organizations />)
    await userEvent.click(await screen.findByRole('button', { name: 'Edit Northwind' }))
    expect(await screen.findByRole('dialog', { name: 'Edit Northwind' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await userEvent.click(screen.getByRole('button', { name: 'New organization' }))
    expect(await screen.findByRole('dialog', { name: 'New organization' })).toBeInTheDocument()
  })

  it('deletes an organization after confirming', async () => {
    const calls = mockFetch({
      '/organizations': [northwind],
      '/organizations/1/delete-impact': { contacts: 3, deals: 2 },
      'DELETE /organizations/1': new Response(null, { status: 204 }),
    })
    renderWithProviders(<Organizations />)
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Northwind' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Northwind?' })
    await within(dialog).findByText(/Its 3 contacts and 2 deals will be kept/)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.path === '/organizations/1')).toBe(true))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })

  it('cancelling a delete closes the dialog', async () => {
    mockFetch({ '/organizations': [northwind], '/organizations/1/delete-impact': { contacts: 0, deals: 0 } })
    renderWithProviders(<Organizations />)
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Northwind' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })

  it('shows the empty state', async () => {
    mockFetch({ '/organizations': [] })
    renderWithProviders(<Organizations />)
    expect(await screen.findByText('No organizations yet. Add your first one.')).toBeInTheDocument()
  })

  it('shows an error with Retry when loading fails', async () => {
    mockFetch({ '/organizations': new Response(JSON.stringify({ detail: 'Database is locked' }), { status: 500 }) })
    renderWithProviders(<Organizations />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Database is locked')
  })
})
