/**
 * Every test starts from freshly seeded sample data, with "today" fixed to E2E_TODAY in
 * both the backend (ACCOUNTABLE_TODAY) and the browser (page.clock). Any console error or
 * page error fails the test.
 */
import { type APIRequestContext, type Locator, type Page, test as base, expect } from '@playwright/test'

export const API = 'http://127.0.0.1:8100/api'
export const TODAY = '2026-12-10'

type Fixtures = { consoleErrors: string[]; api: Api }

/** A record as the API returns it; tests read the fields they check. */
export interface ApiRecord {
  id: number
  name: string
  [field: string]: unknown
}

export interface Api {
  get: <T = unknown>(path: string) => Promise<T>
  post: <T = unknown>(path: string, body?: unknown) => Promise<T>
  reseed: () => Promise<void>
  find: <T extends { name: string } = ApiRecord>(kind: string, name: string) => Promise<T>
}

function makeApi(request: APIRequestContext): Api {
  const api: Api = {
    get: async (path) => (await request.get(`${API}${path}`)).json(),
    post: async (path, body) => (await request.post(`${API}${path}`, { data: body ?? {} })).json(),
    reseed: async () => {
      const r = await request.post(`${API}/test/reseed`)
      expect(r.ok()).toBe(true)
    },
    find: async (kind, name) => {
      const all = await api.get<{ name: string }[]>(`/${kind}`)
      const found = all.find((x) => x.name === name)
      if (!found) throw new Error(`No ${kind} called ${name}`)
      return found as never
    },
  }
  return api
}

export const test = base.extend<Fixtures>({
  api: async ({ request }, use) => {
    await use(makeApi(request))
  },
  consoleErrors: [
    async ({ page, api }, use) => {
      await api.reseed()
      await page.clock.setFixedTime(new Date(`${TODAY}T10:00:00`))
      const errors: string[] = []
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text())
      })
      page.on('pageerror', (e) => errors.push(e.message))
      await use(errors)
      expect(errors, 'console errors').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

/** A pipeline column. */
export const column = (page: Page, label: string) => page.getByRole('region', { name: label, exact: true })

/** A card on the board, by deal name. */
export const card = (page: Page, name: string) =>
  page.getByRole('button', { name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*,`) })

/** Drag with the mouse in small steps, as dnd-kit's pointer sensor needs. */
export async function drag(page: Page, from: Locator, to: Locator, where: 'top' | 'center' | 'bottom' = 'center') {
  await from.scrollIntoViewIfNeeded()
  const a = (await from.boundingBox())!
  const b = (await to.boundingBox())!
  const y = where === 'top' ? b.y + 8 : where === 'bottom' ? b.y + b.height - 8 : b.y + b.height / 2
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(a.x + a.width / 2 + 10, a.y + a.height / 2 + 10, { steps: 5 })
  await page.mouse.move(b.x + b.width / 2, y, { steps: 20 })
  await page.mouse.move(b.x + b.width / 2, y + 2, { steps: 5 })
  await page.mouse.up()
}

/** Deal names in a column, top to bottom. */
export async function columnOrder(page: Page, label: string): Promise<string[]> {
  return column(page, label)
    .locator('[data-deal-name]')
    .evaluateAll((els) => els.map((e) => e.getAttribute('data-deal-name') ?? ''))
}

/** Rows of the table on the page, first cell text. */
export async function firstCells(page: Page): Promise<string[]> {
  return page
    .locator('table:not(.visually-hidden) tbody tr')
    .evaluateAll((rows) => rows.map((r) => r.querySelector('td')?.textContent?.trim() ?? ''))
}

/** The row count under a table ("25 deals"). */
export const rowCount = (page: Page, text: string) =>
  page.getByRole('status').filter({ hasText: new RegExp(`^${text}$`) })

/** A toast, by its text (several can be on screen at once). */
export const toast = (page: Page, text: string) => page.locator('[data-sonner-toast]').filter({ hasText: text }).first()

export type Mode = 'light' | 'dark'

/** Opens every page of this test in the given mode, as if the user had chosen it before. */
export async function useMode(page: Page, mode: Mode) {
  await page.addInitScript((m) => localStorage.setItem('accountable-theme', m), mode)
}
