import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { contact, mockFetch, organization, renderWithProviders } from '../../test/utils'
import { ActivityForm } from './ActivityForm'
import { ContactForm } from './ContactForm'
import { DealForm, contactOptions } from './DealForm'
import { OrganizationForm } from './OrganizationForm'

const orgs = [organization({ id: 1, name: 'Northwind' }), organization({ id: 2, name: 'Helix' })]

beforeEach(() => {
  mockFetch({ '/organizations': orgs, '/contacts': [], '/deals': [], '/meta': { industries: ['Retail'] } })
})

describe('forms', () => {
  it('organization: a missing name blocks the save, shows the message and takes focus', async () => {
    const calls = mockFetch({ '/organizations': orgs })
    const done = vi.fn()
    renderWithProviders(<OrganizationForm onDone={done} />)
    expect(screen.getByText('(Required)')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Add organization' }))
    const name = screen.getByLabelText(/^Name/)
    expect(await screen.findByText('Enter a name.')).toBeInTheDocument()
    expect(name).toHaveAttribute('aria-invalid', 'true')
    expect(name).toHaveFocus()
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0)
    expect(done).not.toHaveBeenCalled()
  })

  it('contact: a bad email is named under the field', async () => {
    renderWithProviders(<ContactForm onDone={() => {}} />)
    await userEvent.type(screen.getByLabelText(/^Name/), 'Ada')
    await userEvent.type(screen.getByLabelText('Email'), 'ada@')
    await userEvent.click(screen.getByRole('button', { name: 'Add contact' }))
    expect(await screen.findByText('Enter a valid email address, like name@example.com.')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveFocus()
  })

  it('deal: name, organization and value are required and say so', async () => {
    renderWithProviders(<DealForm onDone={() => {}} />)
    for (const label of [/^Name/, /^Organization/, /^Stage/, /^Value/]) {
      expect(screen.getByText(label, { selector: 'label' })).toHaveTextContent('(Required)')
    }
    await userEvent.click(screen.getByRole('button', { name: 'Add deal' }))
    expect(await screen.findByText('Enter a name.')).toBeInTheDocument()
    expect(screen.getByText('Choose an organization.')).toBeInTheDocument()
    expect(screen.getByText('Enter a value.')).toBeInTheDocument()
    expect(screen.getByLabelText(/^Name/)).toHaveFocus()
  })

  it('deal: changing the stage fills its usual probability; a typed one is kept', async () => {
    const calls = mockFetch({ '/organizations': orgs, '/contacts': [], 'POST /deals': { id: 9 } })
    renderWithProviders(<DealForm defaults={{ organizationId: 1 }} onDone={() => {}} />)
    const probability = screen.getByLabelText('Probability (%)')
    expect(probability).toHaveValue('10')
    await userEvent.selectOptions(screen.getByLabelText(/^Stage/), 'negotiation')
    expect(probability).toHaveValue('75')
    await userEvent.clear(probability)
    await userEvent.type(probability, '80')
    await userEvent.type(screen.getByLabelText(/^Name/), 'Renewal')
    await userEvent.type(screen.getByLabelText(/^Value/), '12,500.50')
    await userEvent.click(screen.getByRole('button', { name: 'Add deal' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true))
    expect(calls.find((c) => c.method === 'POST')!.body).toMatchObject({
      name: 'Renewal',
      organization_id: 1,
      stage: 'negotiation',
      probability: 80,
      value_cents: 1_250_050,
      position: 0,
    })
  })

  it("deal: the server's 422 lands under the field", async () => {
    mockFetch({
      '/organizations': orgs,
      '/contacts': [],
      'POST /deals': new Response(
        JSON.stringify({ detail: [{ field: 'value_cents', message: 'Enter a value of $0 or more.' }] }),
        { status: 422 },
      ),
    })
    renderWithProviders(<DealForm defaults={{ organizationId: 1 }} onDone={() => {}} />)
    await userEvent.type(screen.getByLabelText(/^Name/), 'X')
    await userEvent.type(screen.getByLabelText(/^Value/), '5')
    await userEvent.click(screen.getByRole('button', { name: 'Add deal' }))
    expect(await screen.findByText('Enter a value of $0 or more.')).toBeInTheDocument()
    expect(screen.getByLabelText(/^Value/)).toHaveFocus()
  })

  it("deal: the chosen organization's contacts come first", () => {
    const options = contactOptions(
      [
        contact({ id: 1, name: 'Ann', organization_id: 2, organization_name: 'Helix' }),
        contact({ id: 2, name: 'Bo', organization_id: 1, organization_name: 'Northwind' }),
      ],
      '1',
    )
    expect(options.map((o) => [o.label, o.group])).toEqual([
      ['Bo', 'At Northwind'],
      ['Ann', 'Other contacts'],
    ])
  })

  it('activity: description is required; "For" is fixed on a record page', async () => {
    renderWithProviders(<ActivityForm fixed={{ target: 'deal:4', label: 'Acme renewal' }} onDone={() => {}} />)
    expect(screen.getByText('Acme renewal')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Log activity' }))
    expect(await screen.findByText('Enter a description.')).toBeInTheDocument()
    expect(screen.getByLabelText(/^Description/)).toHaveFocus()
  })
})
