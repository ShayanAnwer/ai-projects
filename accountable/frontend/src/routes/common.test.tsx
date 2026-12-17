import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NoOrganization, RowActions, Segmented } from './common'

describe('RowActions', () => {
  it('names the record on its edit and delete buttons', async () => {
    const onEdit = vi.fn()
    const onDelete = vi.fn()
    render(<RowActions name="Northwind" onEdit={onEdit} onDelete={onDelete} />)
    await userEvent.click(screen.getByRole('button', { name: 'Edit Northwind' }))
    expect(onEdit).toHaveBeenCalledOnce()
    expect(onDelete).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Delete Northwind' }))
    expect(onDelete).toHaveBeenCalledOnce()
  })
})

describe('NoOrganization', () => {
  it('says so', () => {
    render(<NoOrganization />)
    expect(screen.getByText('No organization')).toBeInTheDocument()
  })
})

describe('Segmented', () => {
  it('marks the chosen option, shows counts when given and reports a change', async () => {
    const onChange = vi.fn()
    render(
      <Segmented
        label="Show"
        value="all"
        options={[
          { value: 'all', label: 'All deals' },
          { value: 'late', label: 'Late only', count: 3 },
        ]}
        onChange={onChange}
      />,
    )
    expect(screen.getByRole('group', { name: 'Show' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'All deals' })).toHaveAttribute('aria-pressed', 'true')
    const late = screen.getByRole('button', { name: 'Late only3' })
    expect(late).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(late)
    expect(onChange).toHaveBeenCalledWith('late')
  })
})
