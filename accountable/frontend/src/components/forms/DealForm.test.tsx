import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { contact, deal, mockFetch, organization, renderWithProviders } from '../../test/utils'
import { DealForm, contactOptions } from './DealForm'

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

const orgs = [organization({ id: 1, name: 'Northwind', industry: 'Retail' }), organization({ id: 2, name: 'Helix' })]
const people = [
  contact({ id: 10, name: 'Ann', organization_id: 1, organization_name: 'Northwind' }),
  contact({ id: 11, name: 'Bo', organization_id: 2, organization_name: 'Helix' }),
  contact({ id: 12, name: 'Cy' }),
]

describe('DealForm', () => {
  it('adds a deal with an organization and main contact chosen from the lists', async () => {
    const calls = mockFetch({ '/organizations': orgs, '/contacts': people, 'POST /deals': { id: 3 } })
    const done = vi.fn()
    renderWithProviders(<DealForm onDone={done} />)
    expect(screen.getByText(/^Expected close date/, { selector: 'label' })).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText(/^Name/), 'Big one')
    await userEvent.click(screen.getByRole('combobox', { name: /^Organization/ }))
    await userEvent.click(await screen.findByRole('option', { name: /Helix/ }))
    await userEvent.click(screen.getByRole('combobox', { name: 'Main contact' }))
    expect(screen.getByText('At Helix')).toBeInTheDocument()
    expect(screen.getByText('Other contacts')).toBeInTheDocument()
    await userEvent.click(await screen.findByRole('option', { name: /Bo/ }))
    await userEvent.type(screen.getByLabelText(/^Value/), '$1,000')
    await userEvent.type(screen.getByLabelText(/Expected close date/), '2027-02-01')
    await userEvent.click(screen.getByRole('button', { name: 'Add deal' }))
    await waitFor(() => expect(done).toHaveBeenCalled())
    expect(calls.find((c) => c.method === 'POST')).toEqual({
      method: 'POST',
      path: '/deals',
      body: {
        name: 'Big one',
        organization_id: 2,
        contact_id: 11,
        stage: 'new',
        value_cents: 100_000,
        probability: 10,
        close_date: '2027-02-01',
        position: 0,
      },
    })
    expect(toast.success).toHaveBeenCalledWith('Deal saved.')
  })

  it('starts from the defaults it is given', async () => {
    mockFetch({ '/organizations': orgs, '/contacts': people })
    renderWithProviders(<DealForm defaults={{ stage: 'won', organizationId: 1, contactId: 10 }} onDone={() => {}} />)
    expect(screen.getByLabelText(/^Stage/)).toHaveValue('won')
    expect(screen.getByLabelText('Probability (%)')).toHaveValue('100')
    expect(screen.getByText(/^Close date/, { selector: 'label' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('combobox', { name: /^Organization/ })).toHaveTextContent('Northwind'))
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Main contact' })).toHaveTextContent('Ann'))
  })

  it('edits a deal with PUT and keeps its place on the board', async () => {
    const calls = mockFetch({ '/organizations': orgs, '/contacts': people })
    const done = vi.fn()
    const renewal = deal({
      id: 8,
      name: 'Renewal',
      organization_id: 1,
      contact_id: null,
      stage: 'lost',
      value_cents: 1_250_050,
      probability: 0,
      close_date: '2026-11-30',
    })
    renderWithProviders(<DealForm deal={renewal} onDone={done} />)
    expect(screen.getByLabelText(/^Value/)).toHaveValue('12500.50')
    expect(screen.getByLabelText(/^Close date/)).toHaveValue('2026-11-30')
    expect(screen.getByRole('combobox', { name: 'Main contact' })).toHaveTextContent('No main contact')
    await userEvent.clear(screen.getByLabelText('Probability (%)'))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(done).toHaveBeenCalled())
    expect(calls.find((c) => c.method === 'PUT')).toEqual({
      method: 'PUT',
      path: '/deals/8',
      body: {
        name: 'Renewal',
        organization_id: 1,
        contact_id: null,
        stage: 'lost',
        value_cents: 1_250_050,
        probability: null,
        close_date: '2026-11-30',
      },
    })
  })

  it('names a bad value and probability, focusing one of them', async () => {
    mockFetch({ '/organizations': orgs, '/contacts': [] })
    renderWithProviders(<DealForm defaults={{ organizationId: 1 }} onDone={() => {}} />)
    await userEvent.type(screen.getByLabelText(/^Name/), 'X')
    await userEvent.type(screen.getByLabelText(/^Value/), 'lots')
    await userEvent.clear(screen.getByLabelText('Probability (%)'))
    await userEvent.type(screen.getByLabelText('Probability (%)'), '120')
    await userEvent.click(screen.getByRole('button', { name: 'Add deal' }))
    expect(await screen.findByText('Enter a value in dollars, like 12500.')).toBeInTheDocument()
    expect(screen.getByText('Enter a probability from 0 to 100.')).toBeInTheDocument()
    // Probability sits above Value, so it is the first bad field on screen.
    expect(screen.getByLabelText('Probability (%)')).toHaveFocus()
  })

  it("puts the server's organization and contact messages under their fields", async () => {
    mockFetch({
      '/organizations': orgs,
      '/contacts': people,
      'POST /deals': new Response(
        JSON.stringify({
          detail: [
            { field: 'organization_id', message: 'That organization no longer exists.' },
            { field: 'contact_id', message: 'That contact no longer exists.' },
          ],
        }),
        { status: 422 },
      ),
    })
    renderWithProviders(<DealForm defaults={{ organizationId: 1, contactId: 10 }} onDone={() => {}} />)
    await userEvent.type(screen.getByLabelText(/^Name/), 'X')
    await userEvent.type(screen.getByLabelText(/^Value/), '5')
    await userEvent.click(screen.getByRole('button', { name: 'Add deal' }))
    expect(await screen.findByText('That organization no longer exists.')).toBeInTheDocument()
    expect(screen.getByText('That contact no longer exists.')).toBeInTheDocument()
    const org = screen.getByRole('combobox', { name: /^Organization/ })
    expect(org).toHaveAttribute('aria-invalid', 'true')
    expect(org).toHaveAttribute('aria-describedby', 'deal-organization-error')
    expect(screen.getByRole('combobox', { name: 'Main contact' })).toHaveAttribute('aria-invalid', 'true')
    expect(org).toHaveFocus()
  })

  it('editing a deal whose organization was deleted asks for one', async () => {
    mockFetch({ '/organizations': orgs, '/contacts': people })
    const orphan = deal({ id: 9, organization_id: null, organization_name: null, contact_id: null, close_date: null })
    renderWithProviders(<DealForm deal={orphan} onDone={() => {}} />)
    expect(screen.getByLabelText(/Expected close date/)).toHaveValue('')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Choose an organization.')).toBeInTheDocument()
  })

  it('editing a deal with no organization or contact takes them from the defaults', async () => {
    mockFetch({ '/organizations': orgs, '/contacts': people })
    const orphan = deal({ id: 9, organization_id: null, organization_name: null, contact_id: null })
    renderWithProviders(<DealForm deal={orphan} defaults={{ organizationId: 2, contactId: 11 }} onDone={() => {}} />)
    await waitFor(() => expect(screen.getByRole('combobox', { name: /^Organization/ })).toHaveTextContent('Helix'))
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Main contact' })).toHaveTextContent('Bo'))
  })
})

describe('contactOptions', () => {
  it('lists everyone as "All contacts" with no organization chosen', () => {
    expect(contactOptions(people, '').map((o) => [o.label, o.group, o.hint])).toEqual([
      ['Ann', 'All contacts', 'Northwind'],
      ['Bo', 'All contacts', 'Helix'],
      ['Cy', 'All contacts', undefined],
    ])
  })

  it('lists everyone as "All contacts" when nobody works at the organization', () => {
    expect(contactOptions(people, '99').every((o) => o.group === 'All contacts')).toBe(true)
  })

  it('falls back to "At this organization" when the name is unknown', () => {
    const options = contactOptions([{ id: 1, name: 'Di', organization_id: 5, organization_name: null }], '5')
    expect(options).toEqual([{ value: '1', label: 'Di', group: 'At this organization' }])
  })
})
