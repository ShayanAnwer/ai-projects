import { card, column, drag, expect, test } from './fixtures'

test('mark a deal Won from the board: close date, customer and dashboard', async ({ page, api }) => {
  await page.goto('/')
  await expect(page.getByTestId('revenue-this-month')).toHaveText('$48,500')
  await expect(page.getByTestId('won-count')).toHaveText('2')

  await page.goto('/pipeline')
  await drag(page, card(page, 'Brightpath data migration'), column(page, 'Won').getByRole('list'))
  await expect(page.getByTestId('total-won')).toHaveText('$243,800')
  await expect.poll(async () => (await api.find('deals', 'Brightpath data migration')).stage).toBe('won')
  const deal = await api.find('deals', 'Brightpath data migration')
  expect(deal.close_date).toBe('2026-12-10')
  expect(deal.probability).toBe(100)
  expect((await api.find('contacts', 'Lucy Chen')).status).toBe('customer')

  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: /Dashboard/ })
    .click()
  await expect(page.getByTestId('revenue-this-month')).toHaveText('$114,500')
  await expect(page.getByTestId('won-count')).toHaveText('3')
  await expect(page.getByText('USD · 3 deals won')).toBeVisible()
  await expect(
    page.getByRole('table', { name: 'Revenue won by month, USD' }).getByRole('row', { name: /Dec/ }),
  ).toContainText('$114,500 USD')
  await expect(
    page.getByRole('table', { name: 'Deals won and lost by month' }).getByRole('row', { name: /Dec/ }),
  ).toContainText('3')
})

test('mark a deal Won from its page', async ({ page, api }) => {
  const deal = await api.find('deals', 'Cobalt warehouse scanners')
  expect((await api.find('contacts', 'Ahmed Hassan')).status).toBe('lead')
  await page.goto(`/deals/${deal.id}`)
  await page.getByLabel('Stage', { exact: true }).selectOption('won')
  await expect(page.getByText('Closed on')).toBeVisible()
  await expect(page.getByText('10 Dec 2026')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Timeline' }).getByRole('listitem').first()).toContainText(
    'Moved from Negotiation to Won',
  )
  await page.getByRole('link', { name: 'Ahmed Hassan' }).click()
  await expect(page.getByRole('region', { name: 'Details' }).getByText('Customer')).toBeVisible()
})
