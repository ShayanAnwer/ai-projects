/** Money is kept as integer cents and shown in US dollars. */

const whole = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
})
const withCents = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** 1250000 → "$12,500"; 1250050 → "$12,500.50". */
export function formatMoney(cents: number): string {
  return cents % 100 === 0 ? whole.format(cents / 100) : withCents.format(cents / 100)
}

/** "$12,500 USD", for running text. */
export function formatMoneyUSD(cents: number): string {
  return `${formatMoney(cents)} USD`
}

/** Short form for compact places: "$950", "$18k", "$12.5k", "$1.2m". */
export function formatMoneyShort(cents: number): string {
  const dollars = Math.round(cents / 100)
  const sign = dollars < 0 ? '-' : ''
  const abs = Math.abs(dollars)
  const trim = (n: number) => (Math.round(n * 10) / 10).toString()
  if (abs >= 1_000_000) return `${sign}$${trim(abs / 1_000_000)}m`
  if (abs >= 1_000) return `${sign}$${trim(abs / 1_000)}k`
  return `${sign}$${abs}`
}

/**
 * Dollars typed by a person → cents, with no floating-point maths.
 * Accepts "12500", "12,500", "$12,500.5", "0.99". Returns null if it isn't a amount.
 */
export function dollarsToCents(input: string): number | null {
  const text = input.trim().replace(/^\$/, '').replace(/,/g, '').trim()
  const match = /^(\d+)(?:\.(\d{0,2}))?$/.exec(text)
  if (!match) return null
  const dollars = Number(match[1])
  const cents = Number((match[2] ?? '').padEnd(2, '0'))
  const total = dollars * 100 + cents
  return Number.isSafeInteger(total) ? total : null
}

/** Cents → what goes back in the value field: "12500" or "12500.50". */
export function centsToDollarsInput(cents: number): string {
  const dollars = Math.floor(cents / 100)
  const rest = cents % 100
  return rest === 0 ? String(dollars) : `${dollars}.${String(rest).padStart(2, '0')}`
}
