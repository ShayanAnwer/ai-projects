import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../../test/utils'
import { type Columns, DataTable, columnHelper } from './DataTable'

interface Row {
  id: number
  name: string
  city: string
  value: number
}
const h = columnHelper<Row>()
const columns: Columns<Row> = [
  h.accessor('name', { header: 'Name', sortFn: 'text' }),
  h.accessor('city', { header: 'City', sortFn: 'text' }),
  h.accessor('value', { header: 'Value', sortFn: 'basic' }),
]
const rows: Row[] = [
  { id: 1, name: 'Beta', city: 'Oslo', value: 20 },
  { id: 2, name: 'alpha', city: 'Lima', value: 5 },
  { id: 3, name: 'Gamma', city: 'Acme Town', value: 100 },
]

function setup(data = rows) {
  return renderWithProviders(
    <DataTable
      data={data}
      columns={columns}
      searchable={['name', 'city']}
      searchLabel="Search things"
      noun={{ one: 'thing', many: 'things' }}
      emptyMessage="No things yet. Add your first one."
      emptyAction={<button type="button">New thing</button>}
      getRowId={(r) => String(r.id)}
    />,
  )
}

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((r) => within(r).getAllByRole('cell')[0].textContent)

describe('DataTable', () => {
  it('searches text columns, ignoring case', async () => {
    setup()
    await userEvent.type(screen.getByLabelText('Search things'), 'ACME')
    expect(names()).toEqual(['Gamma'])
    expect(screen.getByText('1 of 3 things')).toBeInTheDocument()
  })

  it('sorts ascending then descending and sets aria-sort', async () => {
    setup()
    const heading = screen.getByRole('columnheader', { name: /Value/ })
    expect(heading).toHaveAttribute('aria-sort', 'none')
    await userEvent.click(within(heading).getByRole('button'))
    expect(heading).toHaveAttribute('aria-sort', 'ascending')
    expect(names()).toEqual(['alpha', 'Beta', 'Gamma'])
    await userEvent.click(within(heading).getByRole('button'))
    expect(heading).toHaveAttribute('aria-sort', 'descending')
    expect(names()).toEqual(['Gamma', 'Beta', 'alpha'])
    await userEvent.click(within(screen.getByRole('columnheader', { name: /Name/ })).getByRole('button'))
    expect(names()).toEqual(['alpha', 'Beta', 'Gamma'])
  })

  it('says when a search finds nothing, with Clear search', async () => {
    setup()
    await userEvent.type(screen.getByLabelText('Search things'), 'zzz')
    expect(screen.getByText(/No things match “zzz”/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(names()).toHaveLength(3)
  })

  it('says when there is nothing yet', () => {
    setup([])
    expect(screen.getByText('No things yet. Add your first one.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'New thing' })).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('counts rows', () => {
    setup()
    expect(screen.getByText('3 things')).toBeInTheDocument()
  })

  it('says when outside filters leave nothing to show', () => {
    renderWithProviders(
      <DataTable
        data={[] as Row[]}
        columns={columns}
        searchable={['name']}
        searchLabel="Search things"
        noun={{ one: 'thing', many: 'things' }}
        emptyMessage="No things yet."
        getRowId={(r) => String(r.id)}
        filteredOut
      />,
    )
    expect(screen.queryByText('No things yet.')).not.toBeInTheDocument()
    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(screen.getByText('No things to show with this filter.')).toBeInTheDocument()
    expect(screen.getByText('0 things')).toBeInTheDocument()
  })

  it('starts from an initial sort, right-aligns numbers and leaves unsortable columns alone', () => {
    const grouped: Columns<Row> = [
      h.group({
        id: 'who',
        header: 'Who',
        columns: [h.accessor('name', { header: 'Name', sortFn: 'text' })] as Columns<Row>,
      }),
      h.accessor('city', { header: 'City', enableSorting: false }),
      h.accessor('value', { header: 'Value', sortFn: 'basic' }),
    ]
    renderWithProviders(
      <DataTable
        data={rows.slice(0, 1)}
        columns={grouped}
        searchable={['name']}
        searchLabel="Search things"
        noun={{ one: 'thing', many: 'things' }}
        emptyMessage="None"
        actions={<button type="button">Add</button>}
        toolbar={<span>Filters</span>}
        initialSort={[{ id: 'value', desc: true }]}
        numeric={['value']}
        getRowId={(r) => String(r.id)}
      />,
    )
    const value = screen.getByRole('columnheader', { name: /Value/ })
    expect(value).toHaveAttribute('aria-sort', 'descending')
    expect(value).toHaveClass(/numHead/)
    const city = screen.getByRole('columnheader', { name: 'City' })
    expect(city).not.toHaveAttribute('aria-sort')
    expect(within(city).queryByRole('button')).not.toBeInTheDocument()
    expect(screen.getByRole('cell', { name: '20' })).toHaveClass('num')
    expect(screen.getByRole('columnheader', { name: 'Who' })).toBeInTheDocument()
    expect(screen.getByText('1 thing')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument()
    expect(screen.getByText('Filters')).toBeInTheDocument()
  })
})
