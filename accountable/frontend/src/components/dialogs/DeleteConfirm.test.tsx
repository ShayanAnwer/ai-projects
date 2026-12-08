import { screen } from '@testing-library/react'
import { mockFetch, renderWithProviders } from '../../test/utils'
import { DeleteConfirm, impactText } from './DeleteConfirm'

describe('DeleteConfirm', () => {
  it('builds the text from delete-impact counts', () => {
    expect(impactText('organizations', { contacts: 3, deals: 2 })).toBe('Its 3 contacts and 2 deals will be kept, with no organization.')
    expect(impactText('organizations', { contacts: 1, deals: 0 })).toBe('Its 1 contact will be kept, with no organization.')
    expect(impactText('organizations', { contacts: 0, deals: 0 })).toBe('It has no contacts or deals.')
    expect(impactText('contacts', { activities: 4, deals: 1 })).toBe('Its deal will be kept, with no main contact. Its 4 activities will be deleted.')
    expect(impactText('deals', { activities: 2 })).toBe('Its 2 activities will be deleted too.')
  })

  it('shows the counts, with Cancel focused', async () => {
    mockFetch({ '/organizations/7/delete-impact': { contacts: 3, deals: 2 } })
    renderWithProviders(<DeleteConfirm kind="organizations" id={7} name="Northwind Traders" onClose={() => {}} onConfirm={async () => {}} />)
    expect(await screen.findByText(/Its 3 contacts and 2 deals will be kept, with no organization\. This can't be undone\./)).toBeInTheDocument()
    expect(screen.getByRole('alertdialog', { name: 'Delete Northwind Traders?' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
  })
})
