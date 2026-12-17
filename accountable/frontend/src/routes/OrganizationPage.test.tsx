import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { FormsProvider } from '../components/forms/FormsContext'
import { contact, deal, mockFetch, organization } from '../test/utils'
import { OrganizationPage } from './OrganizationPage'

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
            <Route path="/organizations/:id" element={<OrganizationPage />} />
            <Route path="*" element={<Where />} />
          </Routes>
        </FormsProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const northwind = organization({
  id: 4,
  name: 'Northwind',
  industry: 'Retail',
  website: 'https://northwind.example',
  notes: 'Prefers email.',
  open_pipeline_cents: 1_250_000,
})

describe('OrganizationPage', () => {
  it('shows the details, its contacts, its deals and the timeline', async () => {
    mockFetch({
      '/organizations/4': northwind,
      '/contacts': [
        contact({ id: 1, name: 'Ada Lovelace', organization_id: 4, job_title: 'CTO', status: 'customer' }),
        contact({ id: 2, name: 'Stranger', organization_id: 9 }),
      ],
      '/deals': [
        deal({ id: 5, name: 'Renewal', organization_id: 4, value_cents: 250_000, late: true }),
        deal({ id: 6, name: 'Upsell', organization_id: 4, stage: 'qualified' }),
        deal({ id: 7, name: 'Other deal', organization_id: 9 }),
      ],
      '/organizations/4/timeline': [],
    })
    renderAt('/organizations/4')
    expect(await screen.findByRole('heading', { level: 1, name: 'Northwind' })).toBeInTheDocument()
    expect(screen.getByText('Retail')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'northwind.example' })).toHaveAttribute('href', 'https://northwind.example')
    expect(screen.getByText('$12,500 USD')).toBeInTheDocument()
    expect(screen.getByText('Prefers email.')).toBeInTheDocument()

    const contacts = screen.getByRole('region', { name: /Contacts/ })
    expect(await within(contacts).findByRole('link', { name: 'Ada Lovelace' })).toHaveAttribute('href', '/contacts/1')
    expect(within(contacts).getByText('CTO')).toBeInTheDocument()
    expect(within(contacts).getByText('Customer')).toBeInTheDocument()
    expect(within(contacts).queryByText('Stranger')).not.toBeInTheDocument()

    const deals = screen.getByRole('region', { name: /Deals/ })
    expect(await within(deals).findByRole('link', { name: 'Renewal' })).toHaveAttribute('href', '/deals/5')
    expect(within(deals).getByRole('link', { name: 'Upsell' })).toBeInTheDocument()
    expect(within(deals).queryByText('Other deal')).not.toBeInTheDocument()
    expect(within(deals).getByText('$2,500 USD')).toBeInTheDocument()
    expect(within(deals).getAllByText('Late')).toHaveLength(1)

    expect(await screen.findByText('Nothing logged yet.')).toBeInTheDocument()
    expect(screen.getByText('Everything with its contacts and deals')).toBeInTheDocument()
  })

  it('shows dashes and empty lists when it has nothing yet', async () => {
    mockFetch({
      '/organizations/4': organization({ id: 4, name: 'Bare' }),
      '/contacts': [],
      '/deals': [],
      '/organizations/4/timeline': [],
    })
    renderAt('/organizations/4')
    expect(await screen.findByRole('heading', { level: 1, name: 'Bare' })).toBeInTheDocument()
    expect(screen.getAllByText('—')).toHaveLength(3)
    expect(screen.getByText('No contacts yet.')).toBeInTheDocument()
    expect(screen.getByText('No deals yet.')).toBeInTheDocument()
  })

  it('opens the edit, add contact and add deal forms', async () => {
    mockFetch({ '/organizations/4': northwind, '/organizations': [northwind], '/contacts': [], '/deals': [] })
    renderAt('/organizations/4')
    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }))
    expect(await screen.findByRole('dialog', { name: 'Edit Northwind' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await userEvent.click(screen.getByRole('button', { name: 'Add contact' }))
    expect(await screen.findByRole('dialog', { name: 'New contact' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await userEvent.click(screen.getByRole('button', { name: 'Add deal' }))
    expect(await screen.findByRole('dialog', { name: 'New deal' })).toBeInTheDocument()
  })

  it('deletes the organization and goes back to the list', async () => {
    const calls = mockFetch({
      '/organizations/4': northwind,
      '/contacts': [],
      '/deals': [],
      '/organizations/4/timeline': [],
      '/organizations/4/delete-impact': { contacts: 0, deals: 0 },
      'DELETE /organizations/4': new Response(null, { status: 204 }),
    })
    renderAt('/organizations/4')
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Northwind?' })
    await within(dialog).findByText(/It has no contacts or deals/)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('At /organizations')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'DELETE' && c.path === '/organizations/4')).toBe(true)
  })

  it('cancelling the delete keeps the page', async () => {
    mockFetch({
      '/organizations/4': northwind,
      '/contacts': [],
      '/deals': [],
      '/organizations/4/delete-impact': { contacts: 0, deals: 0 },
    })
    renderAt('/organizations/4')
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(screen.getByRole('heading', { level: 1, name: 'Northwind' })).toBeInTheDocument()
  })

  it('says the record does not exist when it is missing', async () => {
    mockFetch({
      '/organizations/4': new Response(JSON.stringify({ detail: 'Not found' }), { status: 404 }),
      '/contacts': [],
      '/deals': [],
    })
    renderAt('/organizations/4')
    expect(await screen.findByRole('alert')).toHaveTextContent("This record doesn't exist.")
    expect(screen.getByRole('heading', { level: 1, name: 'Organization' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
  })
})
