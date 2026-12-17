import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { contact, mockFetch, organization, renderWithProviders } from '../../test/utils'
import { ContactForm } from './ContactForm'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

beforeAll(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  Element.prototype.scrollIntoView = () => {}
})
beforeEach(() => vi.clearAllMocks())

const orgs = [
  organization({ id: 1, name: 'Northwind', industry: 'Retail' }),
  organization({ id: 2, name: 'Helix', industry: null }),
]

describe('ContactForm', () => {
  it('adds a contact at a chosen organization', async () => {
    const calls = mockFetch({ '/organizations': orgs, 'POST /contacts': { id: 5 } })
    const done = vi.fn()
    renderWithProviders(<ContactForm onDone={done} />)
    expect(screen.getByLabelText(/^Status/)).toHaveValue('lead')
    await userEvent.type(screen.getByLabelText(/^Name/), 'Ada Lovelace')
    await userEvent.selectOptions(screen.getByLabelText(/^Status/), 'qualified')
    await userEvent.click(screen.getByRole('combobox', { name: 'Organization' }))
    await userEvent.click(await screen.findByRole('option', { name: /Northwind/ }))
    await userEvent.type(screen.getByLabelText('Job title'), 'CTO')
    await userEvent.type(screen.getByLabelText('Email'), 'ada@example.com')
    await userEvent.type(screen.getByLabelText('Phone'), '555 0100')
    await userEvent.click(screen.getByRole('button', { name: 'Add contact' }))
    await waitFor(() => expect(done).toHaveBeenCalled())
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      phone: '555 0100',
      job_title: 'CTO',
      organization_id: 1,
      status: 'qualified',
    })
    expect(toast.success).toHaveBeenCalledWith('Contact saved.')
  })

  it('starts from the defaults it is given', async () => {
    mockFetch({ '/organizations': orgs })
    renderWithProviders(<ContactForm defaults={{ organizationId: 2, status: 'customer' }} onDone={() => {}} />)
    expect(screen.getByLabelText(/^Status/)).toHaveValue('customer')
    const combo = screen.getByRole('combobox', { name: 'Organization' })
    await waitFor(() => expect(combo).toHaveTextContent('Helix'))
  })

  it('edits a contact with PUT and can clear the organization', async () => {
    const calls = mockFetch({ '/organizations': orgs })
    const done = vi.fn()
    const ada = contact({
      id: 7,
      name: 'Ada',
      email: 'ada@example.com',
      phone: '1',
      job_title: 'CEO',
      organization_id: 1,
      organization_name: 'Northwind',
      status: 'customer',
    })
    renderWithProviders(<ContactForm contact={ada} onDone={done} />)
    expect(screen.getByLabelText('Email')).toHaveValue('ada@example.com')
    await userEvent.click(await screen.findByRole('combobox', { name: 'Organization' }))
    await userEvent.click(await screen.findByRole('option', { name: 'No organization' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(done).toHaveBeenCalled())
    expect(calls.find((c) => c.method === 'PUT')).toEqual({
      method: 'PUT',
      path: '/contacts/7',
      body: {
        name: 'Ada',
        email: 'ada@example.com',
        phone: '1',
        job_title: 'CEO',
        organization_id: null,
        status: 'customer',
      },
    })
  })

  it("puts the server's organization message under the organization", async () => {
    mockFetch({
      '/organizations': orgs,
      'POST /contacts': new Response(
        JSON.stringify({ detail: [{ field: 'organization_id', message: 'That organization no longer exists.' }] }),
        { status: 422 },
      ),
    })
    renderWithProviders(<ContactForm defaults={{ organizationId: 2 }} onDone={() => {}} />)
    await userEvent.type(screen.getByLabelText(/^Name/), 'Bo')
    await userEvent.click(screen.getByRole('button', { name: 'Add contact' }))
    expect(await screen.findByText('That organization no longer exists.')).toBeInTheDocument()
    const combo = screen.getByRole('combobox', { name: 'Organization' })
    expect(combo).toHaveAttribute('aria-invalid', 'true')
    expect(combo).toHaveAttribute('aria-describedby', 'contact-organization-error')
    expect(combo).toHaveFocus()
  })

  it('says when the server cannot be reached', async () => {
    mockFetch({ '/organizations': orgs })
    renderWithProviders(<ContactForm onDone={() => {}} />)
    globalThis.fetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    }) as unknown as typeof fetch
    await userEvent.type(screen.getByLabelText(/^Name/), 'Bo')
    await userEvent.click(screen.getByRole('button', { name: 'Add contact' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach the Accountable server.")
  })
})
