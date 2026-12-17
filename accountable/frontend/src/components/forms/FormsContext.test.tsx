import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Activity } from '../../api/types'
import { contact, deal, mockFetch, organization, renderWithProviders } from '../../test/utils'
import { useForms } from './FormsContext'

function activity(over: Partial<Activity> = {}): Activity {
  return {
    id: 50,
    type: 'call',
    description: 'Called about pricing',
    occurred_at: '2026-12-10T14:30:00',
    follow_up_date: null,
    done: false,
    from_stage: null,
    to_stage: null,
    contact_id: 3,
    contact_name: 'Ada Lovelace',
    deal_id: null,
    deal_name: null,
    deal_contact_id: null,
    deal_contact_name: null,
    created_at: '2026-12-10T14:30:00',
    updated_at: '2026-12-10T14:30:00',
    ...over,
  }
}

function Openers() {
  const forms = useForms()
  return (
    <div>
      <button type="button" onClick={() => forms.openOrganization()}>
        new org
      </button>
      <button type="button" onClick={() => forms.openOrganization(organization({ name: 'Northwind' }))}>
        edit org
      </button>
      <button type="button" onClick={() => forms.openContact()}>
        new contact
      </button>
      <button type="button" onClick={() => forms.openContact(contact({ name: 'Ada' }), { status: 'customer' })}>
        edit contact
      </button>
      <button type="button" onClick={() => forms.openDeal(undefined, { stage: 'proposal' })}>
        new deal
      </button>
      <button type="button" onClick={() => forms.openDeal(deal({ name: 'Renewal' }))}>
        edit deal
      </button>
      <button type="button" onClick={() => forms.openActivity(undefined, { target: 'deal:4', label: 'Acme renewal' })}>
        new activity
      </button>
      <button type="button" onClick={() => forms.openActivity(activity(), undefined, null)}>
        edit activity
      </button>
    </div>
  )
}

beforeEach(() => {
  mockFetch({ '/organizations': [], '/contacts': [], '/deals': [], '/meta': { industries: [] } })
})

describe('FormsProvider', () => {
  it.each([
    ['new org', 'New organization', 'Add organization'],
    ['edit org', 'Edit Northwind', 'Save'],
    ['new contact', 'New contact', 'Add contact'],
    ['edit contact', 'Edit Ada', 'Save'],
    ['new deal', 'New deal', 'Add deal'],
    ['edit deal', 'Edit Renewal', 'Save'],
    ['new activity', 'Log activity', 'Log activity'],
    ['edit activity', 'Edit activity', 'Save'],
  ])('"%s" opens a sheet titled "%s"', async (opener, title, submit) => {
    renderWithProviders(<Openers />)
    await userEvent.click(screen.getByRole('button', { name: opener }))
    const sheet = await screen.findByRole('dialog', { name: title })
    expect(sheet).toBeInTheDocument()
    expect(screen.getByRole('button', { name: submit })).toBeInTheDocument()
  })

  it('focuses the first field, and Cancel closes and returns focus to the opener', async () => {
    renderWithProviders(<Openers />)
    const opener = screen.getByRole('button', { name: 'new org' })
    await userEvent.click(opener)
    await screen.findByRole('dialog', { name: 'New organization' })
    await waitFor(() => expect(screen.getByLabelText(/^Name/)).toHaveFocus())
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(opener).toHaveFocus()
  })

  it('closes with the Close button and with Escape', async () => {
    renderWithProviders(<Openers />)
    await userEvent.click(screen.getByRole('button', { name: 'new contact' }))
    await screen.findByRole('dialog', { name: 'New contact' })
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await userEvent.click(screen.getByRole('button', { name: 'new deal' }))
    await screen.findByRole('dialog', { name: 'New deal' })
    expect(screen.getByLabelText(/^Stage/)).toHaveValue('proposal')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('an edit form is filled from the record', async () => {
    renderWithProviders(<Openers />)
    await userEvent.click(screen.getByRole('button', { name: 'edit activity' }))
    await screen.findByRole('dialog', { name: 'Edit activity' })
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument()
    expect(screen.getByLabelText(/^Description/)).toHaveValue('Called about pricing')
    expect(screen.getByRole('radio', { name: 'Call' })).toBeChecked()
  })

  it('useForms outside the provider says so', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(<Openers />)).toThrow('useForms must be used inside FormsProvider')
    spy.mockRestore()
  })
})
