import { expect, rowCount, test, toast } from './fixtures'

async function addContact(page: import('@playwright/test').Page, name: string, status: string, org?: string) {
  await page.getByRole('button', { name: 'New contact' }).first().click()
  const form = page.getByRole('dialog', { name: 'New contact' })
  await form.getByLabel(/^Name/).fill(name)
  await form.getByLabel(/^Status/).selectOption({ label: status })
  if (org) {
    await form.getByLabel('Organization').click()
    await page.getByPlaceholder('Search organizations').fill(org)
    await page.getByRole('option', { name: new RegExp(org) }).click()
  }
  await form.getByRole('button', { name: 'Add contact' }).click()
  await expect(toast(page, 'Contact saved.')).toBeVisible()
  await expect(form).toBeHidden()
}

test('add a lead, a qualified contact and a customer; filter by status', async ({ page }) => {
  await page.goto('/contacts')
  await addContact(page, 'Nora Lead', 'Lead', 'Helix Robotics')
  await addContact(page, 'Quinn Qualified', 'Qualified')
  await addContact(page, 'Cara Customer', 'Customer')
  const filter = page.getByRole('group', { name: 'Filter by status' })
  await expect(filter.getByRole('button', { name: 'All 28' })).toBeVisible()
  await expect(filter.getByRole('button', { name: 'Lead 10' })).toBeVisible()
  await expect(filter.getByRole('button', { name: 'Qualified 8' })).toBeVisible()
  await filter.getByRole('button', { name: 'Customer 10' }).click()
  await expect(page.locator('tbody tr')).toHaveCount(10)
  await expect(page.getByRole('link', { name: 'Cara Customer' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Nora Lead' })).toHaveCount(0)
  await filter.getByRole('button', { name: 'Lead 10' }).click()
  await expect(page.getByRole('row', { name: /Nora Lead/ })).toContainText('Helix Robotics')
})

test('a search with no match says so', async ({ page }) => {
  await page.goto('/contacts')
  await page.getByLabel('Search contacts').fill('acmeqq')
  await expect(page.getByText('No contacts match “acmeqq”.')).toBeVisible()
  await page.getByRole('button', { name: 'Clear search' }).click()
  await expect(rowCount(page, '25 contacts')).toBeVisible()
})

test('a bad email is blocked with its message', async ({ page }) => {
  await page.goto('/contacts')
  await page.getByRole('button', { name: 'New contact' }).click()
  const form = page.getByRole('dialog')
  await form.getByLabel(/^Name/).fill('Ada')
  await form.getByLabel('Email').fill('ada@nowhere')
  await form.getByRole('button', { name: 'Add contact' }).click()
  await expect(form.getByText('Enter a valid email address, like name@example.com.')).toBeVisible()
  await expect(form.getByLabel('Email')).toBeFocused()
  await expect(form).toBeVisible()
})

test('deleting a contact keeps their deals, with no main contact', async ({ page, api }) => {
  await page.goto('/contacts')
  await page.getByRole('button', { name: 'Delete Maria Alvarez' }).click()
  await expect(page.getByRole('alertdialog')).toContainText('Its deal will be kept, with no main contact.')
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(toast(page, 'Maria Alvarez deleted.')).toBeVisible()
  const deal = await api.find('deals', 'Northwind loyalty programme')
  expect(deal.contact_id).toBeNull()
  await page.goto(`/deals/${deal.id}`)
  await expect(page.getByRole('heading', { name: 'Northwind loyalty programme' })).toBeVisible()
})

test("a contact's page shows their organization and deals", async ({ page }) => {
  await page.goto('/contacts')
  await page.getByRole('link', { name: 'Kenji Watanabe' }).click()
  await expect(page.getByRole('link', { name: 'Cobalt Logistics' })).toBeVisible()
  await expect(
    page.getByRole('region', { name: /Deals/ }).getByRole('link', { name: 'Cobalt route planner' }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: 'kenji@cobaltlogistics.com' })).toHaveAttribute(
    'href',
    'mailto:kenji@cobaltlogistics.com',
  )
})
