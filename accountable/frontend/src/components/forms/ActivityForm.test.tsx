import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import type { Activity } from '../../api/types'
import { contact, deal, mockFetch, renderWithProviders } from '../../test/utils'
import { ActivityForm } from './ActivityForm'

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

function activity(over: Partial<Activity> = {}): Activity {
  return {
    id: 20,
    type: 'email',
    description: 'Sent the proposal',
    occurred_at: '2026-12-10T14:30:00',
    follow_up_date: null,
    done: false,
    from_stage: null,
    to_stage: null,
    contact_id: null,
    contact_name: null,
    deal_id: 4,
    deal_name: 'Acme renewal',
    deal_contact_id: null,
    deal_contact_name: null,
    created_at: '2026-12-10T14:30:00',
    updated_at: '2026-12-10T14:30:00',
    ...over,
  }
}

const routes = {
  '/contacts': [contact({ id: 3, name: 'Ada', organization_name: 'Northwind' }), contact({ id: 5, name: 'Bo' })],
  '/deals': [
    deal({ id: 4, name: 'Acme renewal', organization_name: 'Acme' }),
    deal({ id: 6, name: 'Orphan deal', organization_id: null, organization_name: null }),
  ],
}

describe('ActivityForm', () => {
  it('logs a call for a chosen contact, with a follow-up', async () => {
    const calls = mockFetch({ ...routes, 'POST /activities': { id: 1 } })
    const done = vi.fn()
    renderWithProviders(<ActivityForm onDone={done} />)
    expect(screen.getByRole('radio', { name: 'Note' })).toBeChecked()
    expect(screen.getByLabelText(/^When/)).not.toHaveValue('')
    await userEvent.click(screen.getByRole('radio', { name: 'Call' }))
    await userEvent.click(screen.getByRole('combobox', { name: /^For/ }))
    expect(await screen.findByText('Contacts')).toBeInTheDocument()
    expect(screen.getByText('Deals')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('option', { name: /Ada/ }))
    await userEvent.type(screen.getByLabelText(/^Description/), '  Talked pricing  ')
    fireEvent.change(screen.getByLabelText(/^When/), { target: { value: '2026-12-15T09:05' } })
    fireEvent.change(screen.getByLabelText('Follow-up date'), { target: { value: '2026-12-20' } })
    expect(screen.queryByLabelText('Follow-up done')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Log activity' }))
    await waitFor(() => expect(done).toHaveBeenCalled())
    expect(calls.find((c) => c.method === 'POST')).toEqual({
      method: 'POST',
      path: '/activities',
      body: {
        type: 'call',
        contact_id: 3,
        deal_id: null,
        description: 'Talked pricing',
        occurred_at: '2026-12-15T09:05:00',
        follow_up_date: '2026-12-20',
        done: false,
      },
    })
    expect(toast.success).toHaveBeenCalledWith('Activity saved.')
  })

  it('needs a contact or deal and a time', async () => {
    mockFetch(routes)
    renderWithProviders(<ActivityForm onDone={() => {}} />)
    await userEvent.type(screen.getByLabelText(/^Description/), 'X')
    fireEvent.change(screen.getByLabelText(/^When/), { target: { value: '' } })
    await userEvent.click(screen.getByRole('button', { name: 'Log activity' }))
    expect(await screen.findByText('Choose a contact or deal.')).toBeInTheDocument()
    expect(screen.getByText('Enter a date and time.')).toBeInTheDocument()
    const target = screen.getByRole('combobox', { name: /^For/ })
    expect(target).toHaveAttribute('aria-invalid', 'true')
    expect(target).toHaveAttribute('aria-describedby', 'activity-target-error')
    expect(target).toHaveFocus()
  })

  it("puts the server's target message under For", async () => {
    mockFetch({
      ...routes,
      'POST /activities': new Response(
        JSON.stringify({ detail: [{ field: 'contact_id', message: 'That contact no longer exists.' }] }),
        { status: 422 },
      ),
    })
    renderWithProviders(<ActivityForm onDone={() => {}} />)
    await userEvent.click(screen.getByRole('combobox', { name: /^For/ }))
    await userEvent.click(await screen.findByRole('option', { name: /Bo/ }))
    await userEvent.type(screen.getByLabelText(/^Description/), 'X')
    await userEvent.click(screen.getByRole('button', { name: 'Log activity' }))
    expect(await screen.findByText('That contact no longer exists.')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: /^For/ })).toHaveFocus()
  })

  it('edits a deal activity: For is fixed and a follow-up can be marked done', async () => {
    const calls = mockFetch(routes)
    const done = vi.fn()
    renderWithProviders(<ActivityForm activity={activity({ follow_up_date: '2026-12-20' })} onDone={done} />)
    expect(screen.getByText('Acme renewal')).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: /^For/ })).not.toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Email' })).toBeChecked()
    expect(screen.getByLabelText(/^When/)).toHaveValue('2026-12-10T14:30')
    await userEvent.click(screen.getByLabelText('Follow-up done'))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(done).toHaveBeenCalled())
    expect(calls.find((c) => c.method === 'PUT')).toEqual({
      method: 'PUT',
      path: '/activities/20',
      body: {
        type: 'email',
        contact_id: null,
        deal_id: 4,
        description: 'Sent the proposal',
        occurred_at: '2026-12-10T14:30:00',
        follow_up_date: '2026-12-20',
        done: true,
      },
    })
  })

  it('edits a contact activity; a stage change opens as a note', async () => {
    mockFetch(routes)
    renderWithProviders(
      <ActivityForm
        activity={activity({
          type: 'stage_change',
          contact_id: 3,
          contact_name: 'Ada',
          deal_id: null,
          deal_name: null,
        })}
        onDone={() => {}}
      />,
    )
    expect(screen.getByText('Ada')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Note' })).toBeChecked()
    expect(screen.queryByLabelText('Follow-up done')).not.toBeInTheDocument()
  })
})
