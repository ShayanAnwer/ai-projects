import { card, columnOrder, expect, test, toast } from './fixtures'

test('skip link goes to the content', async ({ page }) => {
  await page.goto('/contacts')
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Skip to content' })
  await expect(skip).toBeFocused()
  await expect(skip).toBeInViewport()
  await page.keyboard.press('Enter')
  await expect(page.locator('#main')).toBeFocused()
})

test('every section opens from the sidebar by keyboard', async ({ page }) => {
  await page.goto('/')
  for (const name of ['Organizations', 'Contacts', 'Deals', 'Pipeline', 'Dashboard']) {
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: new RegExp(`^${name}`) })
      .focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
  }
})

test('fill and save a form with the keyboard only; focus returns to the button', async ({ page }) => {
  await page.goto('/organizations')
  const button = page.getByRole('button', { name: 'New organization' })
  await button.focus()
  await page.keyboard.press('Enter')
  const form = page.getByRole('dialog', { name: 'New organization' })
  await expect(form.getByLabel(/^Name/)).toBeFocused()
  await page.keyboard.type('Keyboard Co')
  await page.keyboard.press('Tab')
  await expect(form.getByLabel('Website')).toBeFocused()
  await page.keyboard.type('keyboard.co')
  await page.keyboard.press('Enter')
  await expect(toast(page, 'Organization saved.')).toBeVisible()
  await expect(form).toBeHidden()
  await expect(button).toBeFocused()

  // Escape closes a form and focus goes back too.
  await page.keyboard.press('Enter')
  await expect(form).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(form).toBeHidden()
  await expect(button).toBeFocused()
})

test('move a card with Space and the arrow keys, and hear where it went', async ({ page, api }) => {
  await page.goto('/pipeline')
  const c = card(page, 'Saltmarsh starter plan')
  await c.focus()
  await page.keyboard.press('Space')
  const live = page.locator('[id^="DndLiveRegion"]')
  await expect(live).toContainText('Picked up Saltmarsh starter plan')
  await page.keyboard.press('ArrowRight')
  await expect(live).toContainText('is over Qualified')
  await page.keyboard.press('Space')
  await expect(live).toContainText(/Moved Saltmarsh starter plan to Qualified, position \d of 5/)
  await expect.poll(async () => (await api.find('deals', 'Saltmarsh starter plan')).stage).toBe('qualified')
  expect(await columnOrder(page, 'Qualified')).toContain('Saltmarsh starter plan')

  // Down within the column, then Escape cancels.
  await card(page, 'Lumen course platform').focus()
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Escape')
  await expect(live).toContainText('Cancelled')
})

test('focus is visible on controls', async ({ page }) => {
  await page.goto('/deals')
  await page.getByLabel('Search deals').focus()
  await page.keyboard.press('Tab')
  const focused = page.locator(':focus')
  const outline = await focused.evaluate((el) => {
    const s = getComputedStyle(el)
    return { style: s.outlineStyle, width: s.outlineWidth, color: s.outlineColor }
  })
  expect(outline).toEqual({ style: 'solid', width: '2px', color: 'rgb(11, 106, 138)' })
})
