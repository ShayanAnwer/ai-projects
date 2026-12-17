import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { mockFetch, organization, renderWithProviders } from '../../test/utils'
import { OrganizationForm } from './OrganizationForm'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const json = (body: unknown, status: number) => new Response(JSON.stringify(body), { status })

beforeEach(() => vi.clearAllMocks())

describe('OrganizationForm', () => {
  it('adds an organization, with blank optional fields sent as null', async () => {
    const calls = mockFetch({ '/meta': { industries: ['Retail', 'Software'] }, 'POST /organizations': { id: 9 } })
    const done = vi.fn()
    const { container } = renderWithProviders(<OrganizationForm onDone={done} />)
    expect(screen.getByText('For example northwind.com')).toBeInTheDocument()
    await waitFor(() => expect(container.querySelectorAll('#industries option')).toHaveLength(2))
    await userEvent.type(screen.getByLabelText(/^Name/), '  Northwind  ')
    await userEvent.click(screen.getByRole('button', { name: 'Add organization' }))
    await waitFor(() => expect(done).toHaveBeenCalled())
    expect(calls.find((c) => c.method === 'POST')).toEqual({
      method: 'POST',
      path: '/organizations',
      body: { name: 'Northwind', website: null, industry: null, notes: null },
    })
    expect(toast.success).toHaveBeenCalledWith('Organization saved.')
  })

  it('edits an organization with PUT, starting from its values', async () => {
    const calls = mockFetch({ '/meta': { industries: [] } })
    const done = vi.fn()
    const org = organization({ id: 4, name: 'Helix', website: 'helix.io', industry: 'Biotech', notes: 'Big' })
    renderWithProviders(<OrganizationForm organization={org} onDone={done} />)
    expect(screen.getByLabelText(/^Name/)).toHaveValue('Helix')
    expect(screen.getByLabelText('Website')).toHaveValue('helix.io')
    expect(screen.getByLabelText('Industry')).toHaveValue('Biotech')
    expect(screen.getByLabelText('Notes')).toHaveValue('Big')
    await userEvent.clear(screen.getByLabelText('Notes'))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(done).toHaveBeenCalled())
    expect(calls.find((c) => c.method === 'PUT')).toEqual({
      method: 'PUT',
      path: '/organizations/4',
      body: { name: 'Helix', website: 'helix.io', industry: 'Biotech', notes: null },
    })
  })

  it('a bad website replaces the hint with the message', async () => {
    mockFetch({ '/meta': { industries: [] } })
    renderWithProviders(<OrganizationForm onDone={() => {}} />)
    await userEvent.type(screen.getByLabelText(/^Name/), 'X')
    await userEvent.type(screen.getByLabelText('Website'), 'not a site')
    await userEvent.click(screen.getByRole('button', { name: 'Add organization' }))
    expect(await screen.findByText('Enter a valid website, like example.com.')).toBeInTheDocument()
    expect(screen.queryByText('For example northwind.com')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Website')).toHaveFocus()
    expect(screen.getByLabelText('Website')).toHaveAttribute('aria-describedby', 'org-website-error')
  })

  it("puts the server's field message under the field and focuses it", async () => {
    mockFetch({
      '/meta': { industries: [] },
      'POST /organizations': json({ detail: [{ field: 'name', message: 'That name is taken.' }] }, 422),
    })
    const done = vi.fn()
    renderWithProviders(<OrganizationForm onDone={done} />)
    await userEvent.type(screen.getByLabelText(/^Name/), 'Taken')
    await userEvent.click(screen.getByRole('button', { name: 'Add organization' }))
    expect(await screen.findByText('That name is taken.')).toBeInTheDocument()
    expect(screen.getByLabelText(/^Name/)).toHaveFocus()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(done).not.toHaveBeenCalled()
  })

  it('shows messages with no field, and server errors, at the top of the form', async () => {
    mockFetch({
      '/meta': { industries: [] },
      'POST /organizations': json({ detail: [{ field: 'body', message: 'Bad request body.' }] }, 422),
    })
    renderWithProviders(<OrganizationForm onDone={() => {}} />)
    await userEvent.type(screen.getByLabelText(/^Name/), 'X')
    await userEvent.click(screen.getByRole('button', { name: 'Add organization' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Bad request body.')

    mockFetch({ '/meta': { industries: [] }, 'POST /organizations': json({ detail: 'Database is locked.' }, 500) })
    await userEvent.click(screen.getByRole('button', { name: 'Add organization' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Database is locked.'))
  })

  it('Cancel closes without saving', async () => {
    const calls = mockFetch({ '/meta': { industries: [] } })
    const done = vi.fn()
    renderWithProviders(<OrganizationForm onDone={done} />)
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(done).toHaveBeenCalled()
    expect(calls.filter((c) => c.method !== 'GET')).toHaveLength(0)
  })

  it('says it is saving while the request is out', async () => {
    mockFetch({ '/meta': { industries: [] } })
    renderWithProviders(<OrganizationForm onDone={() => {}} />)
    globalThis.fetch = vi.fn(() => new Promise<Response>(() => {})) as typeof fetch
    await userEvent.type(screen.getByLabelText(/^Name/), 'X')
    await userEvent.click(screen.getByRole('button', { name: 'Add organization' }))
    expect(await screen.findByRole('button', { name: 'Saving…' })).toBeDisabled()
  })
})
