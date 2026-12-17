import { expect, firstCells, rowCount, test, toast } from './fixtures'

test('add, search, sort, edit and delete an organization', async ({ page }) => {
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'New organization' }).click()
  const form = page.getByRole('dialog', { name: 'New organization' })
  await form.getByLabel(/^Name/).fill('Zenith Labs')
  await form.getByLabel('Website').fill('zenithlabs.io')
  await form.getByLabel('Industry').fill('Software')
  await form.getByRole('button', { name: 'Add organization' }).click()
  await expect(toast(page, 'Organization saved.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Zenith Labs' })).toBeVisible()
  await expect(rowCount(page, '11 organizations')).toBeVisible()

  await page.getByLabel('Search organizations').fill('ZENITH')
  expect(await firstCells(page)).toEqual(['Zenith Labs'])
  await page.getByLabel('Search organizations').fill('')

  const name = page.getByRole('columnheader', { name: /Name/ })
  await expect(name).toHaveAttribute('aria-sort', 'ascending')
  expect((await firstCells(page))[0]).toBe('Brightpath Health')
  await name.getByRole('button').click()
  await expect(name).toHaveAttribute('aria-sort', 'descending')
  expect((await firstCells(page))[0]).toBe('Zenith Labs')
  await page
    .getByRole('columnheader', { name: /Open pipeline/ })
    .getByRole('button')
    .click()
  expect((await firstCells(page))[0]).toMatch(/Granite|Lumen|Northwind|Quartzline|Saltmarsh|Zenith/)

  await page.getByRole('button', { name: 'Edit Zenith Labs' }).click()
  await page.getByRole('dialog').getByLabel(/^Name/).fill('Zenith Labs Ltd')
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('link', { name: 'Zenith Labs Ltd' })).toBeVisible()

  await page.getByRole('button', { name: 'Delete Zenith Labs Ltd' }).click()
  await expect(page.getByRole('alertdialog')).toContainText('It has no contacts or deals.')
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Zenith Labs Ltd' })).toHaveCount(0)
  await page.reload()
  await expect(rowCount(page, '10 organizations')).toBeVisible()
})

test("an organization's page lists its contacts and deals", async ({ page }) => {
  await page.goto('/organizations')
  await page.getByRole('link', { name: 'Northwind Traders' }).click()
  await expect(page.getByRole('heading', { name: 'Northwind Traders', level: 1 })).toBeVisible()
  const contacts = page.getByRole('region', { name: /Contacts/ })
  await expect(contacts.getByRole('link')).toHaveText(['Isabel Fischer', 'Maria Alvarez', 'Tom Becker'])
  const deals = page.getByRole('region', { name: /Deals/ })
  await expect(deals.getByRole('link', { name: 'Northwind loyalty programme' })).toBeVisible()
  await expect(deals.getByRole('link', { name: 'Northwind spring stock system' })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Timeline' }).getByRole('listitem').first()).toBeVisible()
})

test('deleting an organization keeps its contacts and deals, as the dialog says', async ({ page }) => {
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Delete Northwind Traders' }).click()
  const dialog = page.getByRole('alertdialog', { name: 'Delete Northwind Traders?' })
  await expect(dialog).toContainText(
    "Its 3 contacts and 2 deals will be kept, with no organization. This can't be undone.",
  )
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expect(toast(page, 'Northwind Traders deleted.')).toBeVisible()

  await page.goto('/contacts')
  await page.getByLabel('Search contacts').fill('Maria')
  await expect(page.locator('tbody tr').first()).toContainText('No organization')
  await page.goto('/deals')
  await page.getByLabel('Search deals').fill('Northwind')
  await expect(page.locator('tbody tr')).toHaveCount(2)
  await expect(page.locator('tbody tr').first()).toContainText('No organization')
  await page.reload()
  await expect(rowCount(page, '25 deals')).toBeVisible()
})
