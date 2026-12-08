import { type ChildProcess, execSync, spawn } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import { expect, rowCount, test, toast } from './fixtures'

const dbPath = path.join(os.tmpdir(), 'accountable-e2e', 'accountable.db')
const root = path.resolve(__dirname, '..')

async function waitFor(url: string) {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(url)).ok) return
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 300))
  }
  throw new Error(`${url} never came up`)
}

test('changes survive a reload and a backend restart; npm run seed brings the sample data back', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'New organization' }).click()
  await page.getByRole('dialog').getByLabel(/^Name/).fill('Kept After Restart')
  await page.getByRole('dialog').getByRole('button', { name: 'Add organization' }).click()
  await expect(toast(page, 'Organization saved.')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('link', { name: 'Kept After Restart' })).toBeVisible()

  // A freshly started backend on the same database still has it.
  let server: ChildProcess | undefined
  try {
    server = spawn('uv', ['run', 'uvicorn', 'accountable.main:app', '--port', '8101'], {
      cwd: root,
      env: { ...process.env, ACCOUNTABLE_DB_PATH: dbPath, ACCOUNTABLE_TODAY: '2026-12-10' },
      shell: process.platform === 'win32',
    })
    await waitFor('http://127.0.0.1:8101/api/health')
    const names = ((await (await fetch('http://127.0.0.1:8101/api/organizations')).json()) as { name: string }[]).map((o) => o.name)
    expect(names).toContain('Kept After Restart')
  } finally {
    if (server?.pid) {
      if (process.platform === 'win32') execSync(`taskkill /pid ${server.pid} /T /F`, { stdio: 'ignore' })
      else server.kill()
    }
  }

  // The reset command puts the sample data back.
  execSync('npm run seed', { cwd: root, env: { ...process.env, ACCOUNTABLE_DB_PATH: dbPath, ACCOUNTABLE_TODAY: '2026-12-10' }, stdio: 'ignore' })
  await page.reload()
  await expect(rowCount(page, '10 organizations')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Kept After Restart' })).toHaveCount(0)
})
