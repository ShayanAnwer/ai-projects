import { expected, initials, isLate, isOpen } from './deals'

describe('deals', () => {
  it('knows open stages', () => {
    expect(isOpen('new')).toBe(true)
    expect(isOpen('negotiation')).toBe(true)
    expect(isOpen('won')).toBe(false)
    expect(isOpen('lost')).toBe(false)
  })

  it('is late when open and the close date is before today', () => {
    const today = '2026-12-10'
    expect(isLate({ stage: 'proposal', close_date: '2026-12-09' }, today)).toBe(true)
    expect(isLate({ stage: 'proposal', close_date: '2026-12-10' }, today)).toBe(false)
    expect(isLate({ stage: 'proposal', close_date: '2026-12-11' }, today)).toBe(false)
    expect(isLate({ stage: 'proposal', close_date: null }, today)).toBe(false)
    expect(isLate({ stage: 'won', close_date: '2026-01-01' }, today)).toBe(false)
    expect(isLate({ stage: 'lost', close_date: '2026-01-01' }, today)).toBe(false)
  })

  it('works out expected revenue like the backend', () => {
    expect(expected(2_000_000, 50)).toBe(1_000_000)
    expect(expected(333, 25)).toBe(83)
    expect(expected(1_234_567, 75)).toBe(925_925)
    expect(expected(50, 1)).toBe(1) // 0.5 cents rounds half up, as in services.expected_cents
  })

  it('makes initials', () => {
    expect(initials('Ada Lovelace')).toBe('AL')
    expect(initials('Cher')).toBe('C')
    expect(initials('Mary Ann Evans')).toBe('ME')
    expect(initials(null)).toBe('')
  })
})

describe('initials edge cases', () => {
  it('handles one name, no name and extra spaces', () => {
    expect(initials('Plato')).toBe('P')
    expect(initials('  ada   king lovelace ')).toBe('AL')
    expect(initials(null)).toBe('')
    expect(initials(undefined)).toBe('')
    expect(initials('')).toBe('')
    expect(initials('   ')).toBe('')
  })
})
