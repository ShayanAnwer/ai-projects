import { Plus, Search } from 'lucide-react'
import { useCallback, useId, useState } from 'react'
import { useDeals, useMeta, useMoveDeal } from '../api/hooks'
import type { Deal } from '../api/types'
import { Board } from '../components/board/Board'
import { openFigures } from '../components/board/boardLogic'
import tableStyles from '../components/table/DataTable.module.css'
import { useForms } from '../components/forms/FormsContext'
import { PageHeader } from '../components/shell/Shell'
import { QueryState } from '../components/shell/QueryState'
import { todayISO } from '../lib/dates'
import { formatMoney } from '../lib/money'
import { Segmented } from './common'
import styles from './Pipeline.module.css'

export function dealMatches(deal: Deal, search: string, lateOnly: boolean): boolean {
  if (lateOnly && !deal.late) return false
  const q = search.trim().toLowerCase()
  if (!q) return true
  return [deal.name, deal.organization_name, deal.contact_name].some((v) => v?.toLowerCase().includes(q))
}

export function Pipeline() {
  const query = useDeals()
  const meta = useMeta()
  const forms = useForms()
  const move = useMoveDeal(() => meta.data?.today ?? todayISO())
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'late'>('all')
  const searchId = useId()
  const figures = openFigures(query.data ?? [])
  const matches = useCallback((d: Deal) => dealMatches(d, search, filter === 'late'), [search, filter])
  return (
    <>
      <PageHeader
        eyebrow={query.data ? `${figures.count} open deals` : ' '}
        title="Pipeline"
        actions={
          <div className={styles.totals}>
            <div>
              <div className="label">Open deals</div>
              <div className={styles.total} data-testid="board-total">
                {formatMoney(figures.valueCents)} <small>USD</small>
              </div>
            </div>
            <div>
              <div className="label">Expected revenue</div>
              <div className={styles.total} data-testid="board-expected">
                {formatMoney(figures.expectedCents)} <small>USD</small>
              </div>
            </div>
            <button type="button" className="btn" onClick={() => forms.openDeal()}>
              <Plus aria-hidden="true" />
              New deal
            </button>
          </div>
        }
      />
      <div className={styles.toolbar}>
        <div className={tableStyles.search}>
          <Search aria-hidden="true" />
          <label htmlFor={searchId} className="visually-hidden">
            Search deals
          </label>
          <input
            id={searchId}
            type="search"
            placeholder="Search deals"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoComplete="off"
          />
        </div>
        <Segmented
          label="Show"
          value={filter}
          options={[
            { value: 'all', label: 'All deals' },
            { value: 'late', label: 'Late only', count: (query.data ?? []).filter((d) => d.late).length },
          ]}
          onChange={setFilter}
        />
      </div>
      <QueryState query={query}>
        {(deals) => (
          <Board
            deals={deals}
            matches={matches}
            onMove={(id, stage, index) => move.mutate({ id, stage, index })}
            onAdd={(stage) => forms.openDeal(undefined, { stage })}
          />
        )}
      </QueryState>
    </>
  )
}
