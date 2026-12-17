import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import type { Deal } from '../../api/types'
import { STAGE_KEYS, type StageKey } from '../../lib/stages'
import { deal } from '../../test/utils'
import { Board } from './Board'

/**
 * jsdom has no layout, so give the board one: six 300px columns side by side, cards
 * stacked 100px apart. dnd-kit's keyboard sensor and collision detection use these.
 */
function rect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON: () => ({}),
  }
}

function layout(this: Element): DOMRect {
  const el = this as HTMLElement
  // The drag overlay is placed with a fixed top, left, width and height.
  const fixed = el.closest<HTMLElement>('[style*="position: fixed"]')
  if (fixed) {
    const { left, top, width, height } = fixed.style
    return rect(parseFloat(left), parseFloat(top), parseFloat(width), parseFloat(height))
  }
  const section = el.closest('section[data-stage]')
  if (!section) return rect(0, 0, 0, 0)
  const left = STAGE_KEYS.indexOf(section.getAttribute('data-stage') as StageKey) * 300
  if (el.getAttribute('role') === 'list') {
    const cards = el.querySelectorAll(':scope > [role=listitem]').length
    return rect(left, 100, 280, Math.max(1, cards) * 100 + 20)
  }
  const item = el.closest('[role=listitem]')
  if (item) {
    const siblings = [...(item.parentElement?.children ?? [])].filter((c) => c.matches('[role=listitem]'))
    return rect(left + 10, 110 + siblings.indexOf(item) * 100, 260, 90)
  }
  return rect(left, 0, 280, 2100)
}

const original = Element.prototype.getBoundingClientRect
beforeAll(() => {
  Element.prototype.getBoundingClientRect = layout
})
afterAll(() => {
  Element.prototype.getBoundingClientRect = original
})

function Location() {
  const location = useLocation()
  return <output data-testid="location">{location.pathname}</output>
}

function renderBoard(deals: Deal[], { matches = () => true }: { matches?: (d: Deal) => boolean } = {}) {
  const onMove = vi.fn()
  const onAdd = vi.fn()
  const view = render(
    <MemoryRouter>
      <Board deals={deals} matches={matches} onMove={onMove} onAdd={onAdd} />
      <Location />
    </MemoryRouter>,
  )
  const rerender = (next: Deal[]) =>
    view.rerender(
      <MemoryRouter>
        <Board deals={next} matches={matches} onMove={onMove} onAdd={onAdd} />
        <Location />
      </MemoryRouter>,
    )
  return { onMove, onAdd, rerender }
}

function sample() {
  return [
    deal({ id: 1, name: 'Alpha', stage: 'new', position: 0, value_cents: 100_000, expected_cents: 10_000 }),
    deal({
      id: 2,
      name: 'Bravo',
      stage: 'new',
      position: 1,
      value_cents: 300_000,
      expected_cents: 30_000,
      contact_name: 'Grace Hopper',
    }),
    deal({
      id: 3,
      name: 'Charlie',
      stage: 'qualified',
      position: 0,
      value_cents: 200_000,
      probability: 25,
      expected_cents: 50_000,
      late: true,
      close_date: '2026-11-01',
      organization_name: null,
    }),
    deal({
      id: 4,
      name: 'Delta',
      stage: 'won',
      position: 0,
      value_cents: 500_000,
      probability: 100,
      expected_cents: 500_000,
      open: false,
      close_date: '2026-12-02',
    }),
  ]
}

const column = (label: string) => screen.getByRole('list', { name: `${label} deals` })
const card = (name: string) => {
  const item = document.querySelector(`[data-deal-name="${name}"]`)
  if (!item) throw new Error(`no card ${name}`)
  return item.querySelector('[aria-roledescription="deal card"]') as HTMLElement
}
const names = (label: string) =>
  within(column(label))
    .queryAllByRole('listitem')
    .map((el) => el.getAttribute('data-deal-name'))
const live = () => [...document.querySelectorAll('[aria-live]')].map((el) => el.textContent ?? '').join(' | ')

async function press(code: string) {
  await act(async () => {
    fireEvent.keyDown(document.activeElement ?? document.body, { code, key: code === 'Space' ? ' ' : code })
  })
}

async function pickUp(name: string) {
  const el = card(name)
  el.focus()
  await act(async () => {
    fireEvent.keyDown(el, { code: 'Space', key: ' ' })
    // The keyboard sensor listens for the next keys after a tick.
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

describe('Board', () => {
  it('shows a column per stage with its count, total and expected revenue', () => {
    renderBoard(sample())
    for (const label of ['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost']) {
      expect(screen.getByRole('heading', { name: label })).toBeInTheDocument()
    }
    const newCol = screen.getByRole('region', { name: 'New' })
    expect(within(newCol).getByLabelText('2 deals')).toHaveTextContent('2')
    expect(screen.getByTestId('total-new')).toHaveTextContent('$4,000')
    expect(screen.getByTestId('expected-new')).toHaveTextContent('$400 expected')
    expect(screen.getByTestId('expected-won')).toHaveTextContent('Closed')
    expect(names('New')).toEqual(['Alpha', 'Bravo'])
    expect(within(column('Proposal')).getByText('No deals here. Drag one in.')).toBeInTheDocument()
  })

  it('shows Late cards, the organization, initials and the compact closed cards', () => {
    renderBoard(sample())
    const charlie = card('Charlie')
    expect(within(charlie).getByText('Late')).toBeInTheDocument()
    expect(within(charlie).getByText(/No organization/)).toBeInTheDocument()
    expect(within(card('Bravo')).getByText('GH')).toBeInTheDocument()
    expect(within(card('Alpha')).getByText('–')).toBeInTheDocument()
    expect(within(card('Alpha')).queryByText('Late')).not.toBeInTheDocument()
    const delta = card('Delta')
    expect(delta).toHaveTextContent('$5k')
    expect(delta).toHaveTextContent('2 Dec')
  })

  it('a card with no close date leaves the date out', () => {
    renderBoard([deal({ id: 7, name: 'Echo', close_date: null })])
    expect(card('Echo')).not.toHaveTextContent('closes')
  })

  it('dims the cards that do not match', () => {
    renderBoard(sample(), { matches: (d) => d.late })
    expect(document.querySelector('[data-deal-name="Charlie"]')).not.toHaveAttribute('data-dimmed')
    expect(document.querySelector('[data-deal-name="Alpha"]')).toHaveAttribute('data-dimmed', 'true')
  })

  it('Add deal is offered in open columns only and names the stage', () => {
    const { onAdd } = renderBoard(sample())
    fireEvent.click(screen.getByRole('button', { name: /Add deal\s*in Proposal/ }))
    expect(onAdd).toHaveBeenCalledWith('proposal')
    expect(screen.queryByRole('button', { name: /Add deal\s*in Won/ })).not.toBeInTheDocument()
  })

  it('with no open deals the share bars are empty', () => {
    renderBoard([deal({ id: 8, name: 'Foxtrot', stage: 'lost', open: false })])
    expect(screen.getByTestId('total-new')).toHaveTextContent('$0')
  })

  it('clicking a card or pressing Enter opens the deal', () => {
    renderBoard(sample())
    fireEvent.click(card('Alpha'))
    expect(screen.getByTestId('location')).toHaveTextContent('/deals/1')
    fireEvent.keyDown(card('Bravo'), { key: 'Enter', code: 'Enter' })
    expect(screen.getByTestId('location')).toHaveTextContent('/deals/2')
  })

  it('keyboard: moves a card to the next column and saves it there', async () => {
    const { onMove } = renderBoard(sample())
    await pickUp('Alpha')
    await waitFor(() => expect(live()).toContain('Picked up Alpha. It is in New, position 1 of 2.'))
    await press('ArrowRight')
    await waitFor(() => expect(names('Qualified')).toContain('Alpha'))
    expect(live()).toMatch(/Alpha is over Qualified, position \d of 2/)
    await press('Space')
    await waitFor(() => expect(onMove).toHaveBeenCalledWith(1, 'qualified', expect.any(Number)))
    expect(live()).toMatch(/Moved Alpha to Qualified/)
  })

  it('keyboard: moves a card down within its column', async () => {
    const { onMove } = renderBoard(sample())
    await pickUp('Alpha')
    await press('ArrowDown')
    await press('Space')
    await waitFor(() => expect(onMove).toHaveBeenCalledWith(1, 'new', 1))
  })

  it('keyboard: dropping where it started saves nothing', async () => {
    const { onMove } = renderBoard(sample())
    await pickUp('Bravo')
    await press('Space')
    await waitFor(() => expect(live()).toMatch(/Moved Bravo to New, position 2 of 2|dropped where it was/))
    expect(onMove).not.toHaveBeenCalled()
  })

  it('keyboard: Left from the first column and Right from the last go nowhere', async () => {
    const { onMove } = renderBoard(sample())
    await pickUp('Alpha')
    await press('ArrowLeft')
    await press('Space')
    expect(onMove).not.toHaveBeenCalled()
    await pickUp('Delta')
    await press('ArrowRight')
    await press('ArrowRight')
    await press('Space')
    await waitFor(() => expect(onMove).toHaveBeenCalledWith(4, 'lost', 0))
  })

  it('keyboard: moves a closed card back into an open column', async () => {
    const { onMove } = renderBoard(sample())
    await pickUp('Delta')
    await press('ArrowLeft')
    await waitFor(() => expect(names('Negotiation')).toContain('Delta'))
    await press('Space')
    await waitFor(() => expect(onMove).toHaveBeenCalledWith(4, 'negotiation', 0))
  })

  it('keyboard: Escape cancels and puts the card back', async () => {
    const { onMove } = renderBoard(sample())
    await pickUp('Alpha')
    await press('ArrowRight')
    await waitFor(() => expect(names('Qualified')).toContain('Alpha'))
    await press('Escape')
    await waitFor(() => expect(names('New')).toEqual(['Alpha', 'Bravo']))
    expect(live()).toContain('Cancelled. Alpha is back where it was.')
    expect(onMove).not.toHaveBeenCalled()
  })

  it('shows the board the parent gives it after a move (or after it is put back)', () => {
    const { rerender } = renderBoard(sample())
    const moved = sample().map((d) => (d.id === 1 ? { ...d, stage: 'proposal' as const } : d))
    rerender(moved)
    expect(names('Proposal')).toEqual(['Alpha'])
    rerender(sample())
    expect(names('New')).toEqual(['Alpha', 'Bravo'])
  })
})
