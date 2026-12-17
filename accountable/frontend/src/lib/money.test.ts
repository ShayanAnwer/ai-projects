import { centsToDollarsInput, dollarsToCents, formatMoney, formatMoneyShort, formatMoneyUSD } from './money'

describe('money', () => {
  it('formats cents as US dollars', () => {
    expect(formatMoney(1_250_000)).toBe('$12,500')
    expect(formatMoney(1_250_050)).toBe('$12,500.50')
    expect(formatMoney(0)).toBe('$0')
    expect(formatMoney(12_345_678_900)).toBe('$123,456,789')
  })

  it('adds the currency in running text', () => {
    expect(formatMoneyUSD(7_800_000)).toBe('$78,000 USD')
  })

  it('has a short form', () => {
    expect(formatMoneyShort(1_800_000)).toBe('$18k')
    expect(formatMoneyShort(1_250_000)).toBe('$12.5k')
    expect(formatMoneyShort(95_000)).toBe('$950')
    expect(formatMoneyShort(0)).toBe('$0')
    expect(formatMoneyShort(120_000_000)).toBe('$1.2m')
  })

  it('turns typed dollars into cents without float errors', () => {
    expect(dollarsToCents('12500')).toBe(1_250_000)
    expect(dollarsToCents('$12,500.5')).toBe(1_250_050)
    expect(dollarsToCents('0.29')).toBe(29)
    expect(dollarsToCents('1.005')).toBeNull()
    expect(dollarsToCents('19.99')).toBe(1999) // 19.99 * 100 is 1998.9999… in floating point
    expect(dollarsToCents(' 0 ')).toBe(0)
    expect(dollarsToCents('')).toBeNull()
    expect(dollarsToCents('-5')).toBeNull()
    expect(dollarsToCents('12k')).toBeNull()
  })

  it('puts cents back into the value field', () => {
    expect(centsToDollarsInput(1_250_000)).toBe('12500')
    expect(centsToDollarsInput(1_250_005)).toBe('12500.05')
    expect(dollarsToCents(centsToDollarsInput(1999))).toBe(1999)
  })
})

describe('money edge cases', () => {
  it('keeps the sign on short negative amounts', () => {
    expect(formatMoneyShort(-1_800_000)).toBe('-$18k')
    expect(formatMoneyShort(-95_000)).toBe('-$950')
  })

  it('rejects amounts too large to count exactly', () => {
    expect(dollarsToCents('99999999999999999999')).toBeNull()
    expect(dollarsToCents('12.')).toBe(1200)
  })
})
