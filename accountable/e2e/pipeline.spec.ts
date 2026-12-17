import { card, column, columnOrder, drag, expect, test } from './fixtures'

test('drag a card to another column: stage, probability and figures change', async ({ page, api }) => {
  await page.goto('/pipeline')
  await expect(page.getByTestId('total-new')).toHaveText('$68,000')
  await expect(page.getByTestId('board-expected')).toContainText('$232,300')
  await drag(page, card(page, 'Saltmarsh starter plan'), card(page, 'Fernhill reporting suite'))
  // The column and board figures change as soon as the card drops.
  await expect(page.getByTestId('total-new')).toHaveText('$62,000')
  await expect(page.getByTestId('total-qualified')).toHaveText('$124,500')
  await expect(page.getByTestId('board-expected')).toContainText('$233,200')
  await expect(page.getByTestId('board-total')).toContainText('$511,500')
  await expect(card(page, 'Saltmarsh starter plan')).toHaveAccessibleName(/25%/)

  await expect.poll(async () => (await api.find('deals', 'Saltmarsh starter plan')).stage).toBe('qualified')
  const deal = await api.find('deals', 'Saltmarsh starter plan')
  expect(deal.probability).toBe(25)
  const shown = await columnOrder(page, 'Qualified')
  await page.reload()
  await expect.poll(() => columnOrder(page, 'Qualified')).toEqual(shown)
  expect(shown).toContain('Saltmarsh starter plan')

  await page.goto('/deals')
  const row = page.getByRole('row', { name: /Saltmarsh starter plan/ })
  await expect(row).toContainText('Qualified')
  await expect(row).toContainText('25%')
})

test('drag within a column, up and down; the order holds after a reload', async ({ page }) => {
  await page.goto('/pipeline')
  expect(await columnOrder(page, 'New')).toEqual([
    'Saltmarsh starter plan',
    'Harbor & Pine events package',
    'Brightpath clinic rollout',
    'Freya Olsen website',
  ])
  await drag(page, card(page, 'Freya Olsen website'), card(page, 'Saltmarsh starter plan'), 'top')
  await expect
    .poll(() => columnOrder(page, 'New'))
    .toEqual([
      'Freya Olsen website',
      'Saltmarsh starter plan',
      'Harbor & Pine events package',
      'Brightpath clinic rollout',
    ])
  await page.waitForLoadState('networkidle')
  await page.reload()
  await expect
    .poll(() => columnOrder(page, 'New'))
    .toEqual([
      'Freya Olsen website',
      'Saltmarsh starter plan',
      'Harbor & Pine events package',
      'Brightpath clinic rollout',
    ])

  await drag(page, card(page, 'Saltmarsh starter plan'), card(page, 'Harbor & Pine events package'))
  await expect
    .poll(() => columnOrder(page, 'New'))
    .toEqual([
      'Freya Olsen website',
      'Harbor & Pine events package',
      'Saltmarsh starter plan',
      'Brightpath clinic rollout',
    ])
  await page.waitForLoadState('networkidle')
  await page.reload()
  await expect
    .poll(() => columnOrder(page, 'New'))
    .toEqual([
      'Freya Olsen website',
      'Harbor & Pine events package',
      'Saltmarsh starter plan',
      'Brightpath clinic rollout',
    ])
})

test('drag into an empty column', async ({ page, api }) => {
  for (const name of ['Brightpath data migration', 'Fernhill compliance audit', 'Cobalt warehouse scanners']) {
    const d = await api.find('deals', name)
    await api.post(`/deals/${d.id}/move`, { stage: 'proposal', index: 0 })
  }
  await page.goto('/pipeline')
  await expect(column(page, 'Negotiation').getByText('No deals here. Drag one in.')).toBeVisible()
  await drag(page, card(page, 'Helix second plant'), column(page, 'Negotiation').getByRole('list'))
  await expect.poll(() => columnOrder(page, 'Negotiation')).toEqual(['Helix second plant'])
  await expect(page.getByTestId('total-negotiation')).toHaveText('$120,000')
  await expect.poll(async () => (await api.find('deals', 'Helix second plant')).stage).toBe('negotiation')
})

test('add a deal in a column: it starts at that stage, at the top', async ({ page }) => {
  await page.goto('/pipeline')
  await page.getByRole('button', { name: 'Add deal in Proposal' }).click()
  const form = page.getByRole('dialog', { name: 'New deal' })
  await expect(form.getByLabel(/^Stage/)).toHaveValue('proposal')
  await expect(form.getByLabel('Probability (%)')).toHaveValue('50')
  await form.getByLabel(/^Name/).fill('Board-made deal')
  await form.getByLabel(/^Organization/).click()
  await page.getByRole('option', { name: /Quartzline Software/ }).click()
  await form.getByLabel(/^Value/).fill('9000')
  await form.getByRole('button', { name: 'Add deal' }).click()
  await expect.poll(async () => (await columnOrder(page, 'Proposal'))[0]).toBe('Board-made deal')
  await expect(page.getByTestId('total-proposal')).toHaveText('$200,500')
})

test('late cards stand out; search dims cards; Late only', async ({ page }) => {
  await page.goto('/pipeline')
  await expect(card(page, 'Cobalt fleet tracking')).toHaveAccessibleName(/, Late/)
  await expect(card(page, 'Cobalt fleet tracking').getByText('Late')).toBeVisible()
  await expect(page.locator('[aria-roledescription="deal card"] .badge.late')).toHaveCount(3)

  await page.getByLabel('Search deals').fill('cobalt')
  await expect(page.locator('[data-dimmed]')).toHaveCount(22)
  await expect(page.getByTestId('total-qualified')).toHaveText('$118,500')
  await page.getByLabel('Search deals').fill('')
  await expect(page.locator('[data-dimmed]')).toHaveCount(0)

  await page
    .getByRole('group', { name: 'Show' })
    .getByRole('button', { name: /Late only/ })
    .click()
  await expect(page.locator('[data-dimmed]')).toHaveCount(22)
  await expect(page.getByTestId('board-total')).toContainText('$511,500')
})

test('clicking a card opens the deal', async ({ page }) => {
  await page.goto('/pipeline')
  await card(page, 'Helix second plant').click()
  await expect(page.getByRole('heading', { name: 'Helix second plant', level: 1 })).toBeVisible()
})
