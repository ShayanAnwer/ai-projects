import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { type ComboOption, Combobox } from './Combobox'

// jsdom has no layout: give Radix and cmdk the browser APIs they call.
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

const options: ComboOption[] = [
  { value: '1', label: 'Northwind', hint: 'Retail', group: 'Organizations' },
  { value: '2', label: 'Helix', group: 'Organizations' },
  { value: '3', label: 'Ungrouped' },
]

function Harness({ start = '', noneLabel }: { start?: string; noneLabel?: string }) {
  const [value, setValue] = useState(start)
  return (
    <>
      <Combobox
        id="pick"
        value={value}
        onChange={setValue}
        options={options}
        placeholder="Choose one"
        searchPlaceholder="Search things"
        noneLabel={noneLabel}
      />
      <output>value={value}</output>
    </>
  )
}

describe('Combobox', () => {
  it('shows the placeholder, then the chosen label', async () => {
    render(<Harness />)
    const trigger = screen.getByRole('combobox')
    expect(trigger).toHaveTextContent('Choose one')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Retail')).toBeInTheDocument()
    expect(screen.getByText('Organizations')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('option', { name: /Helix/ }))
    expect(trigger).toHaveTextContent('Helix')
    expect(screen.getByText('value=2')).toBeInTheDocument()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })

  it('filters by what is typed and says when nothing matches', async () => {
    render(<Harness />)
    await userEvent.click(screen.getByRole('combobox'))
    await userEvent.type(screen.getByLabelText('Search things'), 'zzz')
    expect(screen.getByText('Nothing matches.')).toBeInTheDocument()
  })

  it('marks the current choice and can clear it with the none option', async () => {
    render(<Harness start="1" noneLabel="No organization" />)
    const trigger = screen.getByRole('combobox')
    expect(trigger).toHaveTextContent('Northwind')
    await userEvent.click(trigger)
    expect(screen.getByRole('option', { name: /Northwind/ })).toContainElement(screen.getByLabelText('Selected'))
    await userEvent.click(screen.getByRole('option', { name: 'No organization' }))
    expect(screen.getByText('value=')).toBeInTheDocument()
    await userEvent.click(trigger)
    expect(screen.getByRole('option', { name: /No organization/ })).toContainElement(screen.getByLabelText('Selected'))
  })
})
