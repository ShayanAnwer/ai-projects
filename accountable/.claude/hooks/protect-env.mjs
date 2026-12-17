// PreToolUse hook: refuses any change to a .env file, whether by a file tool (Edit, Write,
// NotebookEdit) or by a shell command that writes, moves, copies over or deletes one.
// .env holds the local secrets; .env.example and other files stay editable.
import { readFileSync } from 'node:fs'
import path from 'node:path'

const input = JSON.parse(readFileSync(0, 'utf8') || '{}')
const tool = input.tool_name ?? ''
const args = input.tool_input ?? {}

const isEnvFile = (file) => typeof file === 'string' && path.basename(file.replaceAll('\\', '/')) === '.env'
// `.env` as a word of its own: not `.env.example`, `.envrc` or `foo.env`.
const MENTIONS_ENV = /(^|[\s'"=:/\\(])\.env(?=$|[\s'"`;|&)<>])/
const WRITES =
  /(>|\btee\b|\bsed\b[^|;&]*\s-i|\bperl\b[^|;&]*\s-i|\b(cp|mv|rm|dd|touch|truncate|install|ln)\b|Set-Content|Add-Content|Out-File|Clear-Content|Remove-Item|Move-Item|Copy-Item|Rename-Item|New-Item|WriteAll(Text|Bytes|Lines))/i

function touchesEnv() {
  if (['Bash', 'PowerShell'].includes(tool)) {
    const command = String(args.command ?? '')
    return MENTIONS_ENV.test(command) && WRITES.test(command)
  }
  return isEnvFile(args.file_path) || isEnvFile(args.notebook_path)
}

if (touchesEnv()) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason:
          '.env holds local secrets and must not be changed by Claude. Ask the user to edit it themselves.',
      },
    }),
  )
}
