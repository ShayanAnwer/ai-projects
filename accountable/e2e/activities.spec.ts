import { expect, test, toast } from './fixtures'

async function logActivity(
  page: import('@playwright/test').Page,
  type: string,
  description: string,
  followUp?: string,
) {
  await page.getByRole('button', { name: 'Log activity' }).click()
  const form = page.getByRole('dialog', { name: 'Log activity' })
  await form.getByLabel(type, { exact: true }).check({ force: true })
  await form.getByLabel(/^Description/).fill(description)
  if (followUp) await form.getByLabel('Follow-up date').fill(followUp)
  await form.getByRole('button', { name: 'Log activity' }).click()
  await expect(toast(page, 'Activity saved.')).toBeVisible()
  await expect(form).toBeHidden()
}

const timeline = (page: import('@playwright/test').Page) =>
  page.getByRole('list', { name: 'Timeline' }).getByRole('listitem')

test('log on a contact and on a deal; a deal activity shows on its main contact too', async ({ page, api }) => {
  const kenji = await api.find('contacts', 'Kenji Watanabe')
  const deal = await api.find('deals', 'Cobalt route planner')

  await page.goto(`/contacts/${kenji.id}`)
  await logActivity(page, 'Call', 'Called about the renewal', '2026-12-12')
  await expect(timeline(page).first()).toContainText('Called about the renewal')
  await expect(timeline(page).first()).toContainText('Today, 10:00')
  await expect(timeline(page).first()).toContainText('Follow up 12 Dec 2026')

  await page.goto(`/deals/${deal.id}`)
  await logActivity(page, 'Email', 'Sent the renewal terms')
  await expect(timeline(page).first()).toContainText('Sent the renewal terms')
  await logActivity(page, 'Note', 'Wants a two-year term')
  // Newest first.
  await expect(timeline(page).nth(0)).toContainText('Wants a two-year term')
  await expect(timeline(page).nth(1)).toContainText('Sent the renewal terms')

  await page.goto(`/contacts/${kenji.id}`)
  await expect(timeline(page).filter({ hasText: 'Sent the renewal terms' })).toContainText(
    'on deal Cobalt route planner',
  )
  await expect(timeline(page).filter({ hasText: 'Called about the renewal' })).toBeVisible()
})

test('a stage change adds an entry', async ({ page, api }) => {
  const deal = await api.find('deals', 'Cobalt fleet tracking')
  await page.goto(`/deals/${deal.id}`)
  await page.getByLabel('Stage', { exact: true }).selectOption('proposal')
  await expect(timeline(page).first()).toContainText('Moved from Qualified to Proposal')
  await expect(page.getByText('50%', { exact: true })).toBeVisible()
  // Stage changes can't be edited or deleted.
  await expect(
    timeline(page)
      .first()
      .getByRole('button', { name: /Actions for/ }),
  ).toHaveCount(0)
})

test('edit and delete an activity', async ({ page, api }) => {
  const zoe = await api.find('contacts', 'Zoe Martin')
  await page.goto(`/contacts/${zoe.id}`)
  await logActivity(page, 'Note', 'First draft of a note')
  await page.getByRole('button', { name: 'Actions for “First draft of a note”' }).click()
  await page.getByRole('menuitem', { name: 'Edit' }).click()
  const form = page.getByRole('dialog', { name: 'Edit activity' })
  await expect(form.getByText('Zoe Martin')).toBeVisible()
  await form.getByLabel(/^Description/).fill('Edited note')
  await form.getByRole('button', { name: 'Save' }).click()
  await expect(timeline(page).first()).toContainText('Edited note')

  await page.getByRole('button', { name: 'Actions for “Edited note”' }).click()
  await page.getByRole('menuitem', { name: 'Delete' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
  await expect(toast(page, 'Activity deleted.')).toBeVisible()
  await expect(timeline(page).filter({ hasText: 'Edited note' })).toHaveCount(0)
})

test('a follow-up shows on the dashboard until marked done; Undo brings it back', async ({ page }) => {
  await page.goto('/')
  const tabs = page.getByRole('tablist', { name: 'Follow-ups by date' })
  await expect(tabs.getByRole('tab', { name: /Overdue/ })).toHaveAttribute('aria-selected', 'true')
  await expect(tabs.getByRole('tab', { name: 'Next 7 days 1' })).toBeVisible()

  // Log from the dashboard, choosing who it's for.
  await page.getByRole('button', { name: 'Log activity' }).click()
  const form = page.getByRole('dialog', { name: 'Log activity' })
  await form.getByLabel('Email', { exact: true }).check({ force: true })
  await form.getByLabel(/^For/).click()
  await page.getByPlaceholder('Search contacts and deals').fill('Helix second')
  await page.getByRole('option', { name: /Helix second plant/ }).click()
  await form.getByLabel(/^Description/).fill('Send the plant layout questions')
  await form.getByLabel('Follow-up date').fill('2026-12-14')
  await form.getByRole('button', { name: 'Log activity' }).click()
  await expect(form).toBeHidden()

  await expect(tabs.getByRole('tab', { name: 'Next 7 days 2' })).toBeVisible()
  await tabs.getByRole('tab', { name: /Next 7 days/ }).click()
  const panel = page.getByRole('tabpanel')
  await expect(panel.getByText('Send the plant layout questions')).toBeVisible()
  await expect(panel.getByRole('link', { name: 'Helix second plant' })).toBeVisible()
  await expect(page.getByRole('list').filter({ hasText: 'Send the plant layout questions' }).first()).toBeVisible()

  await panel.getByRole('checkbox', { name: 'Mark done: Send the plant layout questions' }).click()
  await expect(panel.getByText('Send the plant layout questions')).toHaveCount(0)
  await expect(tabs.getByRole('tab', { name: 'Next 7 days 1' })).toBeVisible()
  await toast(page, 'Marked done.').getByRole('button', { name: 'Undo' }).click()
  await expect(panel.getByText('Send the plant layout questions')).toBeVisible()
  await expect(tabs.getByRole('tab', { name: 'Next 7 days 2' })).toBeVisible()
})

test('an overdue follow-up says how late it is', async ({ page }) => {
  await page.goto('/')
  const panel = page.getByRole('tabpanel')
  await expect(panel.getByRole('listitem')).toHaveCount(3)
  await expect(panel.getByRole('listitem').first()).toContainText('5 Dec · 5 days late')
})
