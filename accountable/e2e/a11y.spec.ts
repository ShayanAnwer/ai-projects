import AxeBuilder from '@axe-core/playwright'
import { type Mode, expect, test, useMode } from './fixtures'

async function check(page: import('@playwright/test').Page) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  const serious = results.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map(
      (v) =>
        `${v.id}: ${v.help} (${v.nodes
          .map((n) => n.target.join(' '))
          .slice(0, 4)
          .join(', ')})`,
    )
  expect(serious).toEqual([])
}

const screens = [
  '/',
  '/organizations',
  '/contacts',
  '/deals',
  '/pipeline',
  '/organizations/1',
  '/contacts/1',
  '/deals/1',
]

for (const mode of ['light', 'dark'] as Mode[]) {
  test.describe(`${mode} mode`, () => {
    test.beforeEach(async ({ page }) => {
      await useMode(page, mode)
    })

    for (const path of screens) {
      test(`no serious accessibility issues on ${path}`, async ({ page }) => {
        await page.goto(path)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        await page.waitForLoadState('networkidle')
        await check(page)
      })
    }

    test('no serious accessibility issues in a form and a delete dialog', async ({ page }) => {
      await page.goto('/deals')
      await page.getByRole('button', { name: 'New deal' }).click()
      await page.getByRole('dialog').getByRole('button', { name: 'Add deal' }).click()
      await expect(page.getByText('Enter a name.')).toBeVisible()
      await check(page)
      await page.keyboard.press('Escape')
      await page.getByRole('button', { name: 'Delete Helix second plant' }).click()
      await expect(page.getByRole('alertdialog')).toContainText('activities')
      await check(page)
    })
  })
}
