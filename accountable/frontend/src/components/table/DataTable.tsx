/** Shared table: search across text columns, sortable headings with aria-sort, empty states, row count. */
import {
  type ColumnDef,
  type RowData,
  type SortingState,
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  useTable,
} from '@tanstack/react-table'
import { ArrowDown, ArrowUp, ChevronsUpDown, Search } from 'lucide-react'
import { type ReactNode, useId, useState } from 'react'
import styles from './DataTable.module.css'

export const tableFeatureSet = tableFeatures({
  rowSortingFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  sortedRowModel: createSortedRowModel(),
  filteredRowModel: createFilteredRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text, basic: sortFn_basic },
  filterFns: { includesString: filterFn_includesString },
})

export type Features = typeof tableFeatureSet
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Columns<T extends RowData> = ColumnDef<Features, T, any>[]
export const columnHelper = <T extends RowData>() => createColumnHelper<Features, T>()

export interface DataTableProps<T extends RowData> {
  data: T[]
  columns: Columns<T>
  /** Column ids the search box looks in. */
  searchable: string[]
  /** "organization" → "25 organizations", "No organizations match …". */
  noun: { one: string; many: string }
  searchLabel: string
  emptyMessage: ReactNode
  emptyAction?: ReactNode
  toolbar?: ReactNode
  actions?: ReactNode
  initialSort?: SortingState
  getRowId: (row: T) => string
  /** Columns shown right-aligned in Mono. */
  numeric?: string[]
  /** When filters outside the table (status, open/won/lost) leave nothing to show. */
  filteredOut?: boolean
}

export function DataTable<T extends RowData>({
  data,
  columns,
  searchable,
  noun,
  searchLabel,
  emptyMessage,
  emptyAction,
  toolbar,
  actions,
  initialSort = [],
  getRowId,
  numeric = [],
  filteredOut = false,
}: DataTableProps<T>) {
  const [sorting, setSorting] = useState<SortingState>(initialSort)
  const [globalFilter, setGlobalFilter] = useState('')
  const searchId = useId()
  const table = useTable({
    features: tableFeatureSet,
    columns,
    data,
    getRowId: (row) => getRowId(row),
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    globalFilterFn: 'includesString',
    getColumnCanGlobalFilter: (column) => searchable.includes(column.id),
    enableSortingRemoval: false,
    sortDescFirst: false,
  })
  const rows = table.getRowModel().rows
  const search = globalFilter.trim()
  const countText = (n: number) => `${n} ${n === 1 ? noun.one : noun.many}`

  return (
    <div className={styles.wrap}>
      <div className={styles.toolbar}>
        <div className={styles.search}>
          <Search aria-hidden="true" />
          <label htmlFor={searchId} className="visually-hidden">
            {searchLabel}
          </label>
          <input
            id={searchId}
            type="search"
            placeholder={searchLabel}
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            autoComplete="off"
          />
        </div>
        {toolbar}
        <div className={styles.spacer} />
        {actions}
      </div>

      <div className={`panel ${styles.scroll}`} style={{ padding: 0 }}>
        {data.length === 0 && !filteredOut ? (
          <div className="empty">
            <p>{emptyMessage}</p>
            {emptyAction}
          </div>
        ) : (
          <table className={styles.table}>
            <thead>
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => {
                    const sorted = header.column.getIsSorted()
                    const canSort = header.column.getCanSort()
                    const isNum = numeric.includes(header.column.id)
                    return (
                      <th
                        key={header.id}
                        scope="col"
                        aria-sort={
                          sorted === 'asc'
                            ? 'ascending'
                            : sorted === 'desc'
                              ? 'descending'
                              : canSort
                                ? 'none'
                                : undefined
                        }
                        className={isNum ? styles.numHead : undefined}
                      >
                        {header.isPlaceholder ? null : canSort ? (
                          <button
                            type="button"
                            className={styles.sortButton}
                            onClick={header.column.getToggleSortingHandler()}
                          >
                            <table.FlexRender header={header} />
                            {sorted === 'asc' ? (
                              <ArrowUp aria-hidden="true" />
                            ) : sorted === 'desc' ? (
                              <ArrowDown aria-hidden="true" />
                            ) : (
                              <ChevronsUpDown aria-hidden="true" className={styles.idle} />
                            )}
                          </button>
                        ) : (
                          <table.FlexRender header={header} />
                        )}
                      </th>
                    )
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  {row.getAllCells().map((cell) => (
                    <td key={cell.id} className={numeric.includes(cell.column.id) ? 'num' : undefined}>
                      <table.FlexRender cell={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {rows.length === 0 && (data.length > 0 || filteredOut) ? (
          <div className="empty" role="status">
            {search ? (
              <p>
                No {noun.many} match “{search}”.{' '}
                <button type="button" className="link-btn" onClick={() => setGlobalFilter('')}>
                  Clear search
                </button>
              </p>
            ) : (
              <p>No {noun.many} to show with this filter.</p>
            )}
          </div>
        ) : null}
      </div>
      <p className={styles.count} role="status">
        {rows.length === data.length ? countText(data.length) : `${rows.length} of ${countText(data.length)}`}
      </p>
    </div>
  )
}
