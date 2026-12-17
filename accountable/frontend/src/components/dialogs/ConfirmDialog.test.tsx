import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConfirmDialog } from './ConfirmDialog'

function renderDialog(open = true) {
  const onCancel = vi.fn()
  const onConfirm = vi.fn()
  render(
    <ConfirmDialog
      open={open}
      title="Delete this note?"
      body="It can't be brought back."
      confirmLabel="Delete note"
      onCancel={onCancel}
      onConfirm={onConfirm}
    />,
  )
  return { onCancel, onConfirm }
}

describe('ConfirmDialog', () => {
  it('asks, and confirms with the named button', async () => {
    const { onConfirm } = renderDialog()
    const dialog = screen.getByRole('alertdialog', { name: 'Delete this note?' })
    expect(dialog).toHaveAccessibleDescription("It can't be brought back.")
    await userEvent.click(screen.getByRole('button', { name: 'Delete note' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('Cancel and Escape cancel without confirming', async () => {
    const { onCancel, onConfirm } = renderDialog()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalledTimes(1)
    await userEvent.keyboard('{Escape}')
    expect(onCancel).toHaveBeenCalledTimes(2)
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('shows nothing when closed', () => {
    renderDialog(false)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })
})
