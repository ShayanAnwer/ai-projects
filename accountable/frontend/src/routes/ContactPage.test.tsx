import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { FormsProvider } from '../components/forms/FormsContext'
import { contact, deal, mockFetch } from '../test/utils'
import { ContactPage } from './ContactPage'

function Where() {
  return <p>At {useLocation().pathname}</p>
}

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <FormsProvider>
          <Routes>
            <Route path="/contacts/:id" element={<ContactPage />} />
            <Route path="*" element={<Where />} />
          </Routes>
        </FormsProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const ada = contact({
  id: 5,
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  phone: '555-0100',
  job_title: 'CTO',
  organization_id: 4,
  organization_name: 'Northwind',
  status: 'customer',
})

describe('ContactPage', () => {
  it('shows the details, the deals where they are main contact and the timeline', async () => {
    mockFetch({
      '/contacts/5': ada,
      '/deals': [
        deal({ id: 1, name: 'Renewal', contact_id: 5, value_cents: 250_000, late: true, stage: 'proposal' }),
        deal({ id: 2, name: 'Upsell', contact_id: 5, stage: 'won' }),
        deal({ id: 3, name: 'Elsewhere', contact_id: 9 }),
      ],
      '/contacts/5/timeline': [],
    })
    renderAt('/contacts/5')
    expect(await screen.findByRole('heading', { level: 1, name: 'Ada Lovelace' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Northwind' })).toHaveAttribute('href', '/organizations/4')
    expect(screen.getByText('CTO')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'ada@example.com' })).toHaveAttribute('href', 'mailto:ada@example.com')
    expect(screen.getByText('555-0100')).toBeInTheDocument()
    expect(screen.getByText('Customer')).toBeInTheDocument()
    const deals = screen.getByRole('region', { name: /Deals/ })
    expect(await within(deals).findByRole('link', { name: 'Renewal' })).toHaveAttribute('href', '/deals/1')
    expect(within(deals).getByRole('link', { name: 'Upsell' })).toBeInTheDocument()
    expect(within(deals).queryByText('Elsewhere')).not.toBeInTheDocument()
    expect(within(deals).getByText('$2,500 USD')).toBeInTheDocument()
    expect(within(deals).getAllByText('Late')).toHaveLength(1)
    expect(within(deals).getByText('2')).toBeInTheDocument()
    expect(await screen.findByText('Nothing logged yet.')).toBeInTheDocument()
  })

  it('shows dashes and no organization when optional fields are empty', async () => {
    mockFetch({ '/contacts/5': contact({ id: 5, name: 'Bare' }), '/deals': [], '/contacts/5/timeline': [] })
    renderAt('/contacts/5')
    expect(await screen.findByRole('heading', { level: 1, name: 'Bare' })).toBeInTheDocument()
    expect(screen.getByText('No organization')).toBeInTheDocument()
    expect(screen.getAllByText('—')).toHaveLength(3)
    expect(screen.getByText('Not the main contact on any deal.')).toBeInTheDocument()
  })

  it('opens the edit, add deal and log activity forms', async () => {
    mockFetch({ '/contacts/5': ada, '/deals': [], '/contacts/5/timeline': [], '/organizations': [] })
    renderAt('/contacts/5')
    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }))
    expect(await screen.findByRole('dialog', { name: 'Edit Ada Lovelace' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await userEvent.click(screen.getByRole('button', { name: 'Add deal' }))
    expect(await screen.findByRole('dialog', { name: 'New deal' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await userEvent.click(screen.getByRole('button', { name: 'Log activity' }))
    expect(await screen.findByRole('dialog', { name: 'Log activity' })).toBeInTheDocument()
  })

  it('adds a deal without an organization when the contact has none', async () => {
    mockFetch({ '/contacts/5': contact({ id: 5, name: 'Solo' }), '/deals': [], '/organizations': [] })
    renderAt('/contacts/5')
    await userEvent.click(await screen.findByRole('button', { name: 'Add deal' }))
    expect(await screen.findByRole('dialog', { name: 'New deal' })).toBeInTheDocument()
  })

  it('deletes the contact and goes back to the list', async () => {
    const calls = mockFetch({
      '/contacts/5': ada,
      '/deals': [],
      '/contacts/5/timeline': [],
      '/contacts/5/delete-impact': { activities: 2, deals: 0 },
      'DELETE /contacts/5': new Response(null, { status: 204 }),
    })
    renderAt('/contacts/5')
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Ada Lovelace?' })
    await within(dialog).findByText(/Its 2 activities will be deleted/)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('At /contacts')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'DELETE' && c.path === '/contacts/5')).toBe(true)
  })

  it('cancelling the delete keeps the page', async () => {
    mockFetch({ '/contacts/5': ada, '/deals': [], '/contacts/5/delete-impact': { activities: 0, deals: 0 } })
    renderAt('/contacts/5')
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(screen.getByRole('heading', { level: 1, name: 'Ada Lovelace' })).toBeInTheDocument()
  })

  it('says the record does not exist when it is missing', async () => {
    mockFetch({ '/contacts/5': new Response(JSON.stringify({ detail: 'Not found' }), { status: 404 }), '/deals': [] })
    renderAt('/contacts/5')
    expect(await screen.findByRole('alert')).toHaveTextContent("This record doesn't exist.")
    expect(screen.getByRole('heading', { level: 1, name: 'Contact' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
  })
})
