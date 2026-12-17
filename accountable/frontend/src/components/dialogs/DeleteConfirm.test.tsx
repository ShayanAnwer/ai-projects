import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { ApiError } from '../../api/client'
import { mockFetch, renderWithProviders } from '../../test/utils'
import { DeleteConfirm, impactText } from './DeleteConfirm'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

beforeEach(() => vi.clearAllMocks())

function setup(onConfirm: () => Promise<unknown>, id: number | null = 7) {
  const onClose = vi.fn()
  renderWithProviders(
    <DeleteConfirm kind="deals" id={id} name="Acme renewal" onClose={onClose} onConfirm={onConfirm} />,
  )
  return onClose
}

describe('DeleteConfirm', () => {
  it('builds the text from delete-impact counts', () => {
    expect(impactText('organizations', { contacts: 3, deals: 2 })).toBe(
      'Its 3 contacts and 2 deals will be kept, with no organization.',
    )
    expect(impactText('organizations', { contacts: 1, deals: 0 })).toBe(
      'Its 1 contact will be kept, with no organization.',
    )
    expect(impactText('organizations', { contacts: 0, deals: 0 })).toBe('It has no contacts or deals.')
    expect(impactText('contacts', { activities: 4, deals: 1 })).toBe(
      'Its deal will be kept, with no main contact. Its 4 activities will be deleted.',
    )
    expect(impactText('deals', { activities: 2 })).toBe('Its 2 activities will be deleted too.')
  })

  it('shows the counts, with Cancel focused', async () => {
    mockFetch({ '/organizations/7/delete-impact': { contacts: 3, deals: 2 } })
    renderWithProviders(
      <DeleteConfirm
        kind="organizations"
        id={7}
        name="Northwind Traders"
        onClose={() => {}}
        onConfirm={async () => {}}
      />,
    )
    expect(
      await screen.findByText(/Its 3 contacts and 2 deals will be kept, with no organization\. This can't be undone\./),
    ).toBeInTheDocument()
    expect(screen.getByRole('alertdialog', { name: 'Delete Northwind Traders?' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
  })

  it('covers every sentence', () => {
    expect(impactText('organizations', {})).toBe('It has no contacts or deals.')
    expect(impactText('organizations', { contacts: 0, deals: 1 })).toBe(
      'Its 1 deal will be kept, with no organization.',
    )
    expect(impactText('contacts', {})).toBe('It has no deals or activities.')
    expect(impactText('contacts', { activities: 1, deals: 0 })).toBe('Its activity will be deleted.')
    expect(impactText('contacts', { activities: 0, deals: 3 })).toBe('Its 3 deals will be kept, with no main contact.')
    expect(impactText('deals', { activities: 1 })).toBe('Its activity will be deleted too.')
    expect(impactText('deals', {})).toBe('It has no activities.')
  })

  it('says it is checking, and Delete waits for the counts', async () => {
    globalThis.fetch = vi.fn(() => new Promise<Response>(() => {})) as typeof fetch
    setup(async () => {})
    expect(await screen.findByText(/Checking linked records…/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled()
  })

  it('shows why the counts could not be loaded', async () => {
    mockFetch({ '/deals/7/delete-impact': new Response(JSON.stringify({ detail: 'Gone' }), { status: 404 }) })
    setup(async () => {})
    expect(await screen.findByText(/This record doesn't exist\. It may have been deleted\./)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled()
  })

  it('deletes, says so and closes', async () => {
    mockFetch({ '/deals/7/delete-impact': { activities: 0 } })
    const onConfirm = vi.fn(async () => {})
    const onClose = setup(onConfirm)
    await screen.findByText(/It has no activities\./)
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(toast.success).toHaveBeenCalledWith('Acme renewal deleted.')
  })

  it('stays open and says why when the delete fails', async () => {
    mockFetch({ '/deals/7/delete-impact': { activities: 2 } })
    const onClose = setup(async () => {
      throw new ApiError(0, 'down')
    })
    await screen.findByText(/Its 2 activities will be deleted too\./)
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringContaining("Can't reach")))
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
  })

  it('Cancel closes without deleting', async () => {
    mockFetch({ '/deals/7/delete-impact': { activities: 0 } })
    const onConfirm = vi.fn(async () => {})
    const onClose = setup(onConfirm)
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalled()
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('is closed with no record', () => {
    const calls = mockFetch({})
    setup(async () => {}, null)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(calls).toHaveLength(0)
  })
})
