import { expect, firstCells, test, toast } from './fixtures'

test('add, search, sort, edit and delete a deal', async ({ page }) => {
  await page.goto('/deals')
  await page.getByRole('button', { name: 'New deal' }).click()
  const form = page.getByRole('dialog', { name: 'New deal' })
  await form.getByLabel(/^Name/).fill('Atlas upgrade')
  await form.getByLabel(/^Organization/).click()
  await page.getByPlaceholder('Search organizations').fill('Helix')
  await page.getByRole('option', { name: /Helix Robotics/ }).click()
  await form.getByLabel('Main contact').click()
  await expect(page.getByRole('group', { name: 'At Helix Robotics' })).toBeVisible()
  await page.getByRole('option', { name: /Daniel Okafor/ }).click()
  await form.getByLabel(/^Value/).fill('42,000')
  await form.getByLabel('Expected close date').fill('2027-02-01')
  await form.getByRole('button', { name: 'Add deal' }).click()
  await expect(toast(page, 'Deal saved.')).toBeVisible()

  await page.getByLabel('Search deals').fill('atlas')
  const row = page.getByRole('row', { name: /Atlas upgrade/ })
  await expect(row).toContainText('Helix Robotics')
  await expect(row).toContainText('Daniel Okafor')
  await expect(row).toContainText('$42,000')
  await expect(row).toContainText('10%')
  await expect(row).toContainText('$4,200')
  await expect(row).toContainText('1 Feb 2027')
  await page.getByLabel('Search deals').fill('')

  await page.getByRole('columnheader', { name: /Value/ }).getByRole('button').click()
  expect((await firstCells(page))[0]).toBe('Freya Olsen website')
  await page.getByRole('columnheader', { name: /Value/ }).getByRole('button').click()
  expect((await firstCells(page))[0]).toBe('Helix second plant')

  await page.getByRole('button', { name: 'Edit Atlas upgrade' }).click()
  await page
    .getByRole('dialog')
    .getByLabel(/^Value/)
    .fill('50000')
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('row', { name: /Atlas upgrade/ })).toContainText('$50,000')

  await page.getByRole('button', { name: 'Delete Atlas upgrade' }).click()
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByRole('row', { name: /Atlas upgrade/ })).toHaveCount(0)
})

test('a deal missing its organization or value is blocked and named', async ({ page }) => {
  await page.goto('/deals')
  await page.getByRole('button', { name: 'New deal' }).click()
  const form = page.getByRole('dialog')
  await form.getByLabel(/^Name/).fill('No org')
  await form.getByRole('button', { name: 'Add deal' }).click()
  await expect(form.getByText('Choose an organization.')).toBeVisible()
  await expect(form.getByText('Enter a value.')).toBeVisible()
  await expect(form.getByLabel(/^Organization/)).toBeFocused()
})

test('late deals show the Late badge', async ({ page }) => {
  await page.goto('/deals')
  for (const name of ['Cobalt fleet tracking', 'Granite Ridge site tablets', 'Fernhill compliance audit']) {
    await expect(page.getByRole('row', { name: new RegExp(name) }).getByText('Late', { exact: true })).toBeVisible()
  }
  await expect(page.locator('tbody .badge.late')).toHaveCount(3)
  const filter = page.getByRole('group', { name: 'Filter deals' })
  await filter.getByRole('button', { name: 'Won 6' }).click()
  await expect(page.locator('tbody tr')).toHaveCount(6)
  await expect(page.locator('tbody .badge.late')).toHaveCount(0)
})

test('stage and probability show after a board move', async ({ page, api }) => {
  const deal = await api.find('deals', 'Saltmarsh starter plan')
  await api.post(`/deals/${deal.id}/move`, { stage: 'proposal', index: 0 })
  await page.goto('/deals')
  const row = page.getByRole('row', { name: /Saltmarsh starter plan/ })
  await expect(row).toContainText('Proposal')
  await expect(row).toContainText('50%')
})
