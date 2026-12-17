/**
 * The pipeline board: drag a card to another column or within one (dnd-kit's
 * multiple-containers pattern). The server keeps the order; the move is shown at once
 * and put back if saving fails. Keyboard: Space to pick up, arrows to move, Space to drop.
 */
import {
  type Announcements,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
  KeyboardSensor,
  PointerSensor,
  type UniqueIdentifier,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Plus } from 'lucide-react'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import type { Deal } from '../../api/types'
import { formatDate, formatShortDate } from '../../lib/dates'
import { initials } from '../../lib/deals'
import { formatMoney, formatMoneyShort } from '../../lib/money'
import { STAGES, STAGE_KEYS, type StageKey, stage as stageOf } from '../../lib/stages'
import { LateBadge } from '../badges/Badges'
import styles from './Board.module.css'
import { boardColumns, columnFigures, openFigures } from './boardLogic'

type Items = Record<StageKey, number[]>

function itemsOf(deals: Deal[]): Items {
  const cols = boardColumns(deals)
  return Object.fromEntries(STAGE_KEYS.map((k) => [k, cols[k].map((d) => d.id)])) as Items
}

const isStage = (id: UniqueIdentifier): id is StageKey =>
  typeof id === 'string' && (STAGE_KEYS as string[]).includes(id)

function findStage(items: Items, id: UniqueIdentifier): StageKey | null {
  if (isStage(id)) return id
  return STAGE_KEYS.find((k) => items[k].includes(Number(id))) ?? null
}

export interface BoardProps {
  deals: Deal[]
  /** Cards that don't match the search or the Late filter are dimmed. */
  matches: (deal: Deal) => boolean
  onMove: (id: number, stage: StageKey, index: number) => void
  onAdd: (stage: StageKey) => void
}

export function Board({ deals, matches, onMove, onAdd }: BoardProps) {
  const [dragItems, setDragItems] = useState<Items | null>(null)
  const [activeId, setActiveId] = useState<number | null>(null)
  const startRef = useRef<{ stage: StageKey; index: number } | null>(null)
  const settled = useMemo(() => itemsOf(deals), [deals])
  const items = dragItems ?? settled
  // The keyboard handler below runs outside rendering, so it reads the latest items from a ref.
  const itemsRef = useRef(items)
  useLayoutEffect(() => {
    itemsRef.current = items
  })
  const byId = useMemo(() => new Map(deals.map((d) => [d.id, d])), [deals])
  const columns = useMemo(() => boardColumns(deals), [deals])
  const openTotal = openFigures(deals).valueCents

  /**
   * Up and Down move within a column (dnd-kit's sortable handling). Left and Right jump to
   * the top of the next column; the sortable handling would only step to a nearby card.
   */
  const keyboardCoordinates: KeyboardCoordinateGetter = (event, args) => {
    if (event.code !== 'ArrowLeft' && event.code !== 'ArrowRight') return sortableKeyboardCoordinates(event, args)
    const { active, over, collisionRect, droppableRects } = args.context
    if (!active || !collisionRect) return undefined
    const from = findStage(itemsRef.current, over?.id ?? active.id)
    if (!from) return undefined
    const next = STAGE_KEYS[STAGE_KEYS.indexOf(from) + (event.code === 'ArrowRight' ? 1 : -1)]
    const rect = next ? droppableRects.get(next) : undefined
    if (!rect) return undefined
    event.preventDefault()
    return { x: rect.left + (rect.width - collisionRect.width) / 2, y: rect.top + 2 }
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: keyboardCoordinates }),
  )

  const describe = (id: UniqueIdentifier) => {
    const it = itemsRef.current
    const s = findStage(it, id)
    if (!s) return ''
    const list = it[s]
    return `${stageOf(s).label}, position ${list.indexOf(Number(id)) + 1} of ${list.length}`
  }
  /** Where the card would land over `over`; worked out here because the board's state lags the announcement. */
  const describeTarget = (active: UniqueIdentifier, over: UniqueIdentifier) => {
    const it = itemsRef.current
    const s = findStage(it, over)
    if (!s) return ''
    const list = it[s]
    if (list.includes(Number(active))) return describe(isStage(over) ? active : over)
    const at = isStage(over) ? list.length : list.indexOf(Number(over))
    return `${stageOf(s).label}, position ${at + 1} of ${list.length + 1}`
  }
  const movedRef = useRef(false)
  const nameOf = (id: UniqueIdentifier) => byId.get(Number(id))?.name ?? 'Deal'
  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      `Picked up ${nameOf(active.id)}. It is in ${describe(active.id)}. Use the arrow keys to move it, Space to drop, Escape to cancel.`,
    onDragOver: ({ active, over }) =>
      over?.id === active.id && !movedRef.current
        ? undefined
        : over
          ? `${nameOf(active.id)} is over ${describeTarget(active.id, over.id)}.`
          : `${nameOf(active.id)} is not over a column.`,
    onDragEnd: ({ active, over }) =>
      over ? `Moved ${nameOf(active.id)} to ${describe(active.id)}.` : `${nameOf(active.id)} was dropped where it was.`,
    onDragCancel: ({ active }) => `Cancelled. ${nameOf(active.id)} is back where it was.`,
  }

  function onDragStart({ active }: DragStartEvent) {
    movedRef.current = false
    const s = findStage(settled, active.id)
    if (!s) return
    startRef.current = { stage: s, index: settled[s].indexOf(Number(active.id)) }
    setActiveId(Number(active.id))
    setDragItems(settled)
  }

  function onDragOver({ active, over }: DragOverEvent) {
    if (!over) return
    if (over.id !== active.id) movedRef.current = true
    setDragItems((prev) => {
      const current = prev ?? settled
      const from = findStage(current, active.id)
      const to = findStage(current, over.id)
      if (!from || !to || from === to) return current
      const target = current[to]
      const overIndex = target.indexOf(Number(over.id))
      let index = target.length
      if (!isStage(over.id) && overIndex >= 0) {
        const translated = active.rect.current.translated
        const below = translated ? translated.top > over.rect.top + over.rect.height / 2 : false
        index = overIndex + (below ? 1 : 0)
      }
      const id = Number(active.id)
      return {
        ...current,
        [from]: current[from].filter((x) => x !== id),
        [to]: [...target.slice(0, index), id, ...target.slice(index)],
      }
    })
  }

  function finish() {
    setDragItems(null)
    setActiveId(null)
    startRef.current = null
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const start = startRef.current
    const current = itemsRef.current
    if (!over || !start) return finish()
    const to = findStage(current, over.id)
    const from = findStage(current, active.id)
    if (!to || !from) return finish()
    const id = Number(active.id)
    let list = current[to]
    if (from === to && !isStage(over.id)) {
      const a = list.indexOf(id)
      const b = list.indexOf(Number(over.id))
      if (a !== b && b >= 0) list = arrayMove(list, a, b)
    }
    const index = list.indexOf(id)
    if (to !== start.stage || index !== start.index) onMove(id, to, index)
    finish()
  }

  const active = activeId !== null ? byId.get(activeId) : undefined

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={finish}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable:
            'To move a deal, press Space to pick it up, use the arrow keys to move it, then Space to drop it or Escape to cancel. Press Enter to open it.',
        },
      }}
    >
      <div className={styles.board}>
        {STAGES.map((s) => {
          const ids = items[s.key]
          const figures = columnFigures(columns[s.key])
          return (
            <Column key={s.key} stage={s.key} ids={ids} figures={figures} openTotal={openTotal} onAdd={onAdd}>
              {ids.map((id) => {
                const deal = byId.get(id)
                if (!deal) return null
                return <SortableCard key={id} deal={deal} compact={!s.open} dimmed={!matches(deal)} />
              })}
            </Column>
          )
        })}
      </div>
      <DragOverlay>
        {active ? (
          <CardBody deal={active} compact={!stageOf(findStage(items, active.id) ?? active.stage).open} overlay />
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}

function Column({
  stage,
  ids,
  figures,
  openTotal,
  onAdd,
  children,
}: {
  stage: StageKey
  ids: number[]
  figures: { count: number; valueCents: number; expectedCents: number }
  openTotal: number
  onAdd: (stage: StageKey) => void
  children: React.ReactNode
}) {
  const s = stageOf(stage)
  const { setNodeRef } = useDroppable({ id: stage })
  const headingId = `col-${stage}`
  return (
    <section className={styles.col} style={{ background: s.tint }} aria-labelledby={headingId} data-stage={stage}>
      <div className={styles.colHead}>
        <div className={styles.top}>
          <span className={styles.dot} style={{ background: s.color }} aria-hidden="true" />
          <h2 id={headingId}>{s.label}</h2>
          <span className={styles.count} aria-label={`${figures.count} deals`}>
            {figures.count}
          </span>
        </div>
        <div className={`${styles.value} ${s.open ? '' : styles.closedValue}`} data-testid={`total-${stage}`}>
          {formatMoney(figures.valueCents)}
        </div>
        <div className={styles.expected} data-testid={`expected-${stage}`}>
          {s.open ? `${formatMoney(figures.expectedCents)} expected` : 'Closed'}
        </div>
        {s.open ? (
          <div className={styles.share} aria-hidden="true">
            <i style={{ width: `${openTotal ? (figures.valueCents / openTotal) * 100 : 0}%`, background: s.color }} />
          </div>
        ) : null}
      </div>
      {s.open ? (
        <button type="button" className={styles.addRow} onClick={() => onAdd(stage)}>
          <Plus aria-hidden="true" />
          Add deal<span className="visually-hidden"> in {s.label}</span>
        </button>
      ) : null}
      <SortableContext id={stage} items={ids} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className={styles.list} role="list" aria-label={`${s.label} deals`}>
          {children}
          {ids.length === 0 ? <p className={styles.emptyCol}>No deals here. Drag one in.</p> : null}
        </div>
      </SortableContext>
    </section>
  )
}

function SortableCard({ deal, compact, dimmed }: { deal: Deal; compact: boolean; dimmed: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: deal.id })
  const navigate = useNavigate()
  const open = () => navigate(`/deals/${deal.id}`)
  return (
    <div
      ref={setNodeRef}
      role="listitem"
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`${isDragging ? styles.dragging : ''} ${dimmed ? styles.dimmed : ''}`}
      data-deal-id={deal.id}
      data-deal-name={deal.name}
      data-dimmed={dimmed || undefined}
    >
      <div
        {...attributes}
        {...listeners}
        // dnd-kit's attributes already give these; written out so the accessibility lint can see them.
        role="button"
        tabIndex={0}
        aria-roledescription="deal card"
        className={compact ? styles.mini : styles.card}
        onClick={open}
        onKeyDown={(e) => {
          if (e.key === 'Enter') open()
          else listeners?.onKeyDown?.(e)
        }}
      >
        <CardBody deal={deal} compact={compact} />
      </div>
    </div>
  )
}

function CardBody({ deal, compact, overlay }: { deal: Deal; compact: boolean; overlay?: boolean }) {
  const s = stageOf(deal.stage)
  if (compact) {
    const inner = (
      <>
        <div className={styles.miniName}>
          {deal.name}
          <Sep />
        </div>
        <div className={styles.miniRow}>
          <b>{formatMoneyShort(deal.value_cents)}</b>
          <span>
            <Sep text=", closed " />
            {formatShortDate(deal.close_date)}
          </span>
        </div>
      </>
    )
    return overlay ? <div className={`${styles.mini} ${styles.overlay}`}>{inner}</div> : inner
  }
  const inner = (
    <>
      <span className={styles.name}>
        {deal.name}
        <Sep />
      </span>
      <div className={styles.org}>
        {deal.organization_name ?? 'No organization'}
        <Sep />
      </div>
      <div className={styles.cardValue}>
        <span>
          {formatMoney(deal.value_cents)}
          <Sep text=" USD, " />
        </span>
        {deal.late ? (
          <LateBadge />
        ) : (
          <span className={styles.initials} title={deal.contact_name ?? 'No main contact'} aria-hidden="true">
            {initials(deal.contact_name) || '–'}
          </span>
        )}
      </div>
      <div className={styles.meter} aria-hidden="true">
        <i style={{ width: `${deal.probability}%`, background: s.color }} />
      </div>
      <div className={styles.foot}>
        <span>
          {deal.probability}%<Sep text={deal.close_date ? ', closes ' : ''} />
        </span>
        <span className={deal.late ? styles.lateDate : undefined}>{formatDate(deal.close_date)}</span>
      </div>
    </>
  )
  return overlay ? <div className={`${styles.card} ${styles.overlay}`}>{inner}</div> : inner
}

/** Punctuation heard by screen readers between the card's parts, not seen. */
function Sep({ text = ', ' }: { text?: string }) {
  return text ? <span className="visually-hidden">{text}</span> : null
}
