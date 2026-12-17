import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { contact, mockFetch, renderWithProviders } from '../test/utils'
import { Contacts } from './Contacts'

const ada = contact({
  id: 1,
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  phone: '555-0100',
  job_title: 'CTO',
  organization_id: 4,
  organization_name: 'Northwind',
  status: 'customer',
})
const bob = contact({ id: 2, name: 'Bob Stone', status: 'lead' })

const rowNames = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((r) => within(r).getAllByRole('cell')[0].textContent)

describe('Contacts', () => {
  it('shows loading until the contacts arrive', async () => {
    globalThis.fetch = vi.fn(() => new Promise<Response>(() => {})) as typeof fetch
    renderWithProviders(<Contacts />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading…')
    expect(screen.getByRole('heading', { name: 'Contacts' })).toBeInTheDocument()
  })

  it('lists contacts with links, optional fields and a count', async () => {
    mockFetch({ '/contacts': [ada, bob] })
    renderWithProviders(<Contacts />)
    expect(await screen.findAllByText('2 contacts')).toHaveLength(2)
    expect(rowNames()).toEqual(['Ada Lovelace', 'Bob Stone'])
    expect(screen.getByRole('link', { name: 'Ada Lovelace' })).toHaveAttribute('href', '/contacts/1')
    expect(screen.getByRole('link', { name: 'Northwind' })).toHaveAttribute('href', '/organizations/4')
    expect(screen.getByRole('link', { name: 'ada@example.com' })).toHaveAttribute('href', 'mailto:ada@example.com')
    expect(screen.getByText('555-0100')).toBeInTheDocument()
    expect(screen.getByText('CTO')).toBeInTheDocument()
    const bobRow = screen.getByRole('row', { name: /Bob Stone/ })
    expect(within(bobRow).getByText('No organization')).toBeInTheDocument()
    expect(within(bobRow).queryAllByRole('link')).toHaveLength(1)
  })

  it('filters by status, with counts, and a new contact starts with that status', async () => {
    mockFetch({ '/contacts': [ada, bob], '/organizations': [] })
    renderWithProviders(<Contacts />)
    await screen.findAllByText('2 contacts')
    const group = screen.getByRole('group', { name: 'Filter by status' })
    expect(within(group).getByRole('button', { name: 'All2' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(within(group).getByRole('button', { name: 'Customer1' }))
    expect(rowNames()).toEqual(['Ada Lovelace'])
    await userEvent.click(within(group).getByRole('button', { name: 'Qualified0' }))
    expect(screen.queryByText('Ada Lovelace')).not.toBeInTheDocument()
    await userEvent.click(within(group).getByRole('button', { name: 'Customer1' }))
    await userEvent.click(screen.getAllByRole('button', { name: 'New contact' })[0])
    const dialog = await screen.findByRole('dialog', { name: 'New contact' })
    expect(within(dialog).getByLabelText(/^Status/)).toHaveValue('customer')
  })

  it('sorts by status in pipeline order', async () => {
    const quinn = contact({ id: 3, name: 'Quinn', status: 'qualified' })
    mockFetch({ '/contacts': [ada, bob, quinn] })
    renderWithProviders(<Contacts />)
    await screen.findByRole('link', { name: 'Ada Lovelace' })
    await userEvent.click(screen.getByRole('button', { name: /^Status/ }))
    expect(rowNames()).toEqual(['Bob Stone', 'Quinn', 'Ada Lovelace'])
  })

  it('opens a blank new contact form from the All view', async () => {
    mockFetch({ '/contacts': [ada], '/organizations': [] })
    renderWithProviders(<Contacts />)
    await screen.findByRole('link', { name: 'Ada Lovelace' })
    await userEvent.click(screen.getAllByRole('button', { name: 'New contact' })[0])
    expect(await screen.findByRole('dialog', { name: 'New contact' })).toBeInTheDocument()
  })

  it('edits a contact from its row', async () => {
    mockFetch({ '/contacts': [ada], '/organizations': [] })
    renderWithProviders(<Contacts />)
    await userEvent.click(await screen.findByRole('button', { name: 'Edit Ada Lovelace' }))
    expect(await screen.findByRole('dialog', { name: 'Edit Ada Lovelace' })).toBeInTheDocument()
  })

  it('deletes a contact after confirming', async () => {
    const calls = mockFetch({
      '/contacts': [ada],
      '/contacts/1/delete-impact': { activities: 0, deals: 0 },
      'DELETE /contacts/1': new Response(null, { status: 204 }),
    })
    renderWithProviders(<Contacts />)
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Ada Lovelace' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Ada Lovelace?' })
    await within(dialog).findByText(/It has no deals or activities/)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.path === '/contacts/1')).toBe(true))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })

  it('cancelling a delete closes the dialog', async () => {
    mockFetch({ '/contacts': [ada], '/contacts/1/delete-impact': { activities: 0, deals: 0 } })
    renderWithProviders(<Contacts />)
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Ada Lovelace' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })

  it('shows the empty state with a way to add one', async () => {
    mockFetch({ '/contacts': [] })
    renderWithProviders(<Contacts />)
    expect(await screen.findByText('No contacts yet. Add your first one.')).toBeInTheDocument()
    expect(screen.getAllByText('0 contacts')).toHaveLength(2)
  })

  it('shows an error with Retry when loading fails', async () => {
    mockFetch({ '/contacts': new Response(JSON.stringify({ detail: 'Database is locked' }), { status: 500 }) })
    renderWithProviders(<Contacts />)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Database is locked')
    expect(within(alert).getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })
})
