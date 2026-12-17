import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Sheet } from './Sheet'

describe('Sheet', () => {
  it('with no form inside, focus goes to the panel itself', async () => {
    const onClose = vi.fn()
    render(
      <Sheet open title="Details" onClose={onClose}>
        <p>Nothing to fill in</p>
      </Sheet>,
    )
    const sheet = screen.getByRole('dialog', { name: 'Details' })
    await waitFor(() => expect(sheet.contains(document.activeElement)).toBe(true))
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('does not send focus back to an element that has gone', async () => {
    const gone = document.createElement('button')
    const { rerender } = render(
      <Sheet open title="Details" onClose={() => {}} returnFocus={gone}>
        <form>
          <input aria-label="First" />
        </form>
      </Sheet>,
    )
    await waitFor(() => expect(screen.getByLabelText('First')).toHaveFocus())
    rerender(
      <Sheet open={false} title="Details" onClose={() => {}} returnFocus={gone}>
        <form>
          <input aria-label="First" />
        </form>
      </Sheet>,
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(gone).not.toHaveFocus()
  })
})
