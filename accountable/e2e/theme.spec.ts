import { expect, test, toast } from './fixtures'

const DARK_PAGE = 'rgb(4, 35, 46)'
const LIGHT_PAGE = 'rgb(240, 244, 245)'
const BLACK = 'rgb(0, 0, 0)'

const mode = (page: import('@playwright/test').Page) => page.evaluate(() => document.documentElement.dataset.theme)
const pageBackground = (page: import('@playwright/test').Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor)
const toggle = (page: import('@playwright/test').Page) =>
  page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: /mode$/ })

test('switches to dark mode, remembers it after a reload, and switches back', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible()
  expect(await mode(page)).toBe('light')
  expect(await pageBackground(page)).toBe(LIGHT_PAGE)
  await expect(toggle(page)).toHaveText('Dark mode')

  await toggle(page).click()
  await expect(toggle(page)).toHaveText('Light mode')
  expect(await mode(page)).toBe('dark')
  expect(await pageBackground(page)).toBe(DARK_PAGE)

  // Dark is already set when the app first renders, so a dark page never flashes light.
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (!document.getElementById('root')?.firstElementChild) return
      Object.assign(window, { themeAtFirstRender: document.documentElement.dataset.theme })
      observer.disconnect()
    }).observe(document, { childList: true, subtree: true })
  })
  await page.reload()
  await expect
    .poll(() => page.evaluate(() => (window as { themeAtFirstRender?: string }).themeAtFirstRender))
    .toBe('dark')
  await expect(toggle(page)).toHaveText('Light mode')
  expect(await pageBackground(page)).toBe(DARK_PAGE)

  await toggle(page).click()
  await expect(toggle(page)).toHaveText('Dark mode')
  await page.reload()
  await expect(toggle(page)).toHaveText('Dark mode')
  expect(await mode(page)).toBe('light')
  expect(await pageBackground(page)).toBe(LIGHT_PAGE)
})

test('the toggle is on every section, and the mode carries across them', async ({ page }) => {
  await page.goto('/')
  await toggle(page).click()
  for (const path of ['/organizations', '/contacts', '/deals', '/pipeline', '/deals/1', '/nowhere']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(toggle(page)).toHaveText('Light mode')
    expect(await pageBackground(page)).toBe(DARK_PAGE)
  }
})

test('dialogs and toasts follow dark mode', async ({ page }) => {
  await page.goto('/deals')
  await toggle(page).click()
  await page.getByRole('button', { name: 'Delete Helix second plant' }).click()
  const dialog = page.getByRole('alertdialog')
  await expect(dialog).toBeVisible()
  expect(await dialog.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(BLACK)
  await dialog.getByRole('button', { name: 'Delete' }).click()
  const deleted = toast(page, 'Helix second plant deleted.')
  await expect(deleted).toBeVisible()
  expect(await deleted.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(BLACK)
})
