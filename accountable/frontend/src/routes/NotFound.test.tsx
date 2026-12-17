import { screen } from '@testing-library/react'
import { renderWithProviders } from '../test/utils'
import { NotFound } from './NotFound'

describe('NotFound', () => {
  it('says there is nothing here and links to the dashboard', () => {
    renderWithProviders(<NotFound />)
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument()
    expect(screen.getByText("There's nothing at this address.")).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to the dashboard' })).toHaveAttribute('href', '/')
  })
})
