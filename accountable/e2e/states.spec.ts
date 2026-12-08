import { expect, test } from './fixtures'

test('empty lists and failed searches say so', async ({ page, api }) => {
  for (const o of await api.get<{ id: number }[]>('/organizations')) {
    await page.request.delete(`http://127.0.0.1:8100/api/organizations/${o.id}`)
  }
  await page.goto('/organizations')
  await expect(page.getByText('No organizations yet. Add your first one.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'New organization' })).toHaveCount(2)

  await page.goto('/deals')
  await page.getByLabel('Search deals').fill('nothing like this')
  await expect(page.getByText('No deals match “nothing like this”.')).toBeVisible()
})

test("with the backend unreachable, screens say so and Retry recovers", async ({ page, consoleErrors }) => {
  // Only the API: Vite also serves source files under /src/api/.
  const isApi = (url: URL) => url.pathname.startsWith('/api/')
  await page.route(isApi, (route) => route.abort())
  await page.goto('/deals')
  const message = "Can't reach the Accountable server. Check that it's running, then try again."
  await expect(page.getByRole('alert').filter({ hasText: message }).first()).toBeVisible()
  await expect(page.getByRole('alert').filter({ hasText: message })).toHaveCount(2) // the banner and the screen's own message

  await page.unroute(isApi)
  await page.getByRole('alert').first().getByRole('button', { name: 'Retry' }).click()
  await expect(page.getByRole('row', { name: /Helix second plant/ })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)

  // The browser logs each failed request; those are expected here and nothing else is.
  expect(consoleErrors.every((e) => e.startsWith('Failed to load resource'))).toBe(true)
  consoleErrors.length = 0
})

test('a record that no longer exists says so', async ({ page, consoleErrors }) => {
  await page.goto('/deals/99999')
  await expect(page.getByText("This record doesn't exist. It may have been deleted.").first()).toBeVisible()
  // The browser logs the 404s; nothing else may be logged.
  expect(consoleErrors.every((e) => e.startsWith('Failed to load resource'))).toBe(true)
  consoleErrors.length = 0
})

test('an unknown address says so', async ({ page }) => {
  await page.goto('/nowhere')
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
})
