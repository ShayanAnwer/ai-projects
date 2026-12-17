import { deal } from '../../test/utils'
import { boardColumns, columnFigures, moveDealLocally, openFigures } from './boardLogic'

const today = '2026-12-10'

function board() {
  return [
    deal({ id: 1, stage: 'proposal', position: 0, value_cents: 1_000_000, probability: 50, expected_cents: 500_000 }),
    deal({
      id: 2,
      stage: 'proposal',
      position: 1,
      value_cents: 2_000_000,
      probability: 50,
      expected_cents: 1_000_000,
      close_date: '2026-12-01',
      late: true,
    }),
    deal({ id: 3, stage: 'proposal', position: 2, value_cents: 400_000, probability: 50, expected_cents: 200_000 }),
    deal({ id: 4, stage: 'negotiation', position: 0, value_cents: 800_000, probability: 75, expected_cents: 600_000 }),
    deal({
      id: 5,
      stage: 'won',
      position: 0,
      value_cents: 999_900,
      probability: 100,
      expected_cents: 999_900,
      open: false,
    }),
  ]
}

const order = (deals: ReturnType<typeof board>, stage: string) =>
  boardColumns(deals)[stage as 'new'].map((d) => `${d.id}@${d.position}`)

describe('board figures', () => {
  it('totals and expected revenue per column', () => {
    const cols = boardColumns(board())
    expect(columnFigures(cols.proposal)).toEqual({ count: 3, valueCents: 3_400_000, expectedCents: 1_700_000 })
    expect(columnFigures(cols.new)).toEqual({ count: 0, valueCents: 0, expectedCents: 0 })
  })

  it('board totals count open deals only', () => {
    expect(openFigures(board())).toEqual({ count: 4, valueCents: 4_200_000, expectedCents: 2_300_000 })
  })
})

describe('moveDealLocally', () => {
  it('puts a deal at the given index in another column and renumbers both', () => {
    const before = board()
    const after = moveDealLocally(before, 2, 'negotiation', 0, today)
    expect(order(after, 'negotiation')).toEqual(['2@0', '4@1'])
    expect(order(after, 'proposal')).toEqual(['1@0', '3@1'])
    const moved = after.find((d) => d.id === 2)!
    expect(moved).toMatchObject({ stage: 'negotiation', probability: 75, expected_cents: 1_500_000, late: true })
    // The figures change at once.
    expect(openFigures(after).expectedCents).toBe(2_800_000)
    // The input is untouched, so it can be put back.
    expect(order(before, 'proposal')).toEqual(['1@0', '2@1', '3@2'])
  })

  it('reorders within a column, up and down', () => {
    expect(order(moveDealLocally(board(), 3, 'proposal', 0, today), 'proposal')).toEqual(['3@0', '1@1', '2@2'])
    expect(order(moveDealLocally(board(), 1, 'proposal', 2, today), 'proposal')).toEqual(['2@0', '3@1', '1@2'])
    expect(moveDealLocally(board(), 1, 'proposal', 2, today).find((d) => d.id === 1)!.probability).toBe(50)
  })

  it('into an empty column and past the end', () => {
    const after = moveDealLocally(board(), 4, 'new', 99, today)
    expect(order(after, 'new')).toEqual(['4@0'])
    expect(order(after, 'negotiation')).toEqual([])
  })

  it('Won sets the close date to today and is never late', () => {
    const moved = moveDealLocally(board(), 2, 'won', 1, today).find((d) => d.id === 2)!
    expect(moved).toMatchObject({
      stage: 'won',
      probability: 100,
      close_date: today,
      late: false,
      open: false,
      expected_cents: 2_000_000,
    })
  })

  it('leaving Won keeps the close date', () => {
    const moved = moveDealLocally(board(), 5, 'proposal', 0, today).find((d) => d.id === 5)!
    expect(moved).toMatchObject({ stage: 'proposal', probability: 50, close_date: '2027-01-01', open: true })
  })
})

describe('ordering and odd input', () => {
  it('cards with the same position keep the order they were added in', () => {
    const deals = [deal({ id: 12, stage: 'new', position: 0 }), deal({ id: 11, stage: 'new', position: 0 })]
    expect(boardColumns(deals).new.map((d) => d.id)).toEqual([11, 12])
  })

  it('moving a deal that is not on the board changes nothing', () => {
    const before = board()
    expect(moveDealLocally(before, 999, 'won', 0, today)).toBe(before)
  })
})
