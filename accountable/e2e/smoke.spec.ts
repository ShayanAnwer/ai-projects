import { expect, rowCount, test, toast } from './fixtures'

test('opens on the dashboard with sample data on every screen', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()
  await expect(page.getByText('Thursday 10 December')).toBeVisible()
  await expect(page.getByTestId('revenue-this-month')).toHaveText('$48,500')
  await expect(page.getByText('+28% on November')).toBeVisible()

  const nav = page.getByRole('navigation', { name: 'Main' })
  await nav.getByRole('link', { name: /Organizations/ }).click()
  await expect(page.getByRole('heading', { name: 'Organizations', level: 1 })).toBeVisible()
  await expect(rowCount(page, '10 organizations')).toBeVisible()

  await nav.getByRole('link', { name: /Contacts/ }).click()
  await expect(rowCount(page, '25 contacts')).toBeVisible()

  await nav.getByRole('link', { name: /Deals/ }).click()
  await expect(rowCount(page, '25 deals')).toBeVisible()

  await nav.getByRole('link', { name: /Pipeline/ }).click()
  await expect(page.getByRole('heading', { name: 'Pipeline', level: 1 })).toBeVisible()
  await expect(page.getByText('15 open deals')).toBeVisible()

  await nav.getByRole('link', { name: /Dashboard/ }).click()
  await expect(page.getByRole('heading', { name: 'Open pipeline by stage' })).toBeVisible()
})

test('sidebar shows counts and the overdue note', async ({ page }) => {
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: 'Main' })
  await expect(nav.getByRole('link', { name: /^Organizations\W+10$/ })).toBeVisible()
  await expect(nav.getByText('3 follow-ups overdue')).toBeVisible()
  await expect(nav.getByText('The oldest is from 5 Dec.')).toBeVisible()
})
