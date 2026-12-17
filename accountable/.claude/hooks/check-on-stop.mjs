// Stop hook: runs `npm run check:quick` when Claude finishes a turn. On failure it sends the
// output back so Claude fixes it. It blocks only once: when Claude stops again after being
// sent back (stop_hook_active), it lets it stop, so this can never loop.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const input = JSON.parse(readFileSync(0, 'utf8') || '{}')
if (input.stop_hook_active) process.exit(0)

const result = spawnSync('npm run check:quick', {
  cwd: process.env.CLAUDE_PROJECT_DIR ?? process.cwd(),
  shell: true,
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
})
if (result.status === 0) process.exit(0)

const output = `${result.stdout ?? ''}${result.stderr ?? ''}${result.error ? String(result.error) : ''}`
const tail = output.trimEnd().split('\n').slice(-120).join('\n')
console.log(
  JSON.stringify({
    decision: 'block',
    reason: `npm run check:quick failed. Fix what it found, then finish. The end of its output:\n\n${tail}`,
  }),
)
