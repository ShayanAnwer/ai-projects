import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const src = path.resolve(__dirname, '..')
const css = readFileSync(path.join(__dirname, 'tokens.css'), 'utf-8')

type Mode = 'light' | 'dark'
type Rgba = [number, number, number, number]

function declarations(block: string): Record<string, string> {
  return Object.fromEntries([...block.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]))
}

function tokenSet(mode: Mode): Record<string, string> {
  const light = declarations(css.match(/:root \{([^}]*)\}/)![1])
  if (mode === 'light') return light
  return { ...light, ...declarations(css.match(/:root\[data-theme='dark'\] \{([^}]*)\}/)![1]) }
}

function resolve(tokens: Record<string, string>, name: string): string {
  const value = tokens[name]
  if (value === undefined) throw new Error(`No token ${name}`)
  const ref = value.match(/^var\((--[a-z0-9-]+)\)$/)
  return ref ? resolve(tokens, ref[1]) : value
}

function parse(colour: string): Rgba {
  const hex = colour.match(/^#([0-9a-f]{6})$/i)
  if (hex) {
    const n = parseInt(hex[1], 16)
    return [n >> 16, (n >> 8) & 255, n & 255, 1]
  }
  const rgb = colour.match(/^rgb\((\d+) (\d+) (\d+)(?: \/ (\d+)%)?\)$/)
  if (rgb) return [+rgb[1], +rgb[2], +rgb[3], rgb[4] === undefined ? 1 : +rgb[4] / 100]
  const grey = colour.match(/^hsl\(0deg 0% (\d+)%\)$/)
  if (grey) {
    const v = Math.round((+grey[1] / 100) * 255)
    return [v, v, v, 1]
  }
  throw new Error(`Can't read the colour ${colour}`)
}

function over(top: Rgba, bottom: Rgba): Rgba {
  const a = top[3]
  return [0, 1, 2].map((i) => top[i] * a + bottom[i] * (1 - a)).concat(1) as Rgba
}

function luminance([r, g, b]: Rgba): number {
  const channel = (v: number) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

/** WCAG contrast of `fg` on `bg`, where `bg` is a list of layers from the top down to an opaque one. */
function contrast(mode: Mode, fg: string, bg: string[]): number {
  const tokens = tokenSet(mode)
  const colour = (name: string) => parse(resolve(tokens, name))
  const background = bg.map(colour).reduceRight((under, layer) => over(layer, under))
  const [a, b] = [luminance(over(colour(fg), background)), luminance(background)]
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

const TEXT = [
  '--ink',
  '--ink-muted',
  '--ink-soft',
  '--sea-green-text',
  '--marigold-text',
  '--coral-text',
  '--cerulean-text',
  '--raspberry-text',
]
const STAGES = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']

/** Every text and background pair the app uses, with the contrast it must reach. */
type Pair = [fg: string, bg: string[], min: number]
const PAIRS: Pair[] = [
  ...TEXT.flatMap((fg): Pair[] => [
    [fg, ['--page'], 4.5],
    [fg, ['--panel'], 4.5],
  ]),
  ...STAGES.map((s): Pair => [`--stage-${s}-badge-text`, [`--stage-${s}-badge`, '--panel'], 4.5]),
  ...STAGES.flatMap((s): Pair[] => [
    ['--ink', [`--stage-${s}-tint`, '--page'], 4.5],
    ['--ink-soft', [`--stage-${s}-tint`, '--page'], 4.5],
  ]),
  ['--raspberry-text', ['--raspberry-tint', '--panel'], 4.5],
  ['--ink', ['--sea-green-tint', '--panel'], 4.5],
  ['--on-fill', ['--cerulean-dark'], 4.5],
  ['--on-fill', ['--raspberry-dark'], 4.5],
  ['--raspberry-dark', ['--on-fill'], 4.5],
  ['--on-bright', ['--sea-green'], 4.5],
  ['--on-bright', ['--marigold'], 4.5],
  ['--on-bright', ['--coral'], 4.5],
  ['--on-bright', ['--sea-mist'], 4.5],
  ['--on-ink', ['--ink'], 4.5],
  ['--toast-text', ['--toast-bg'], 4.5],
  // Non-text: the focus ring and the tile icons need 3:1.
  ['--cerulean-text', ['--page'], 3],
  ['--cerulean-text', ['--cerulean-tint', '--panel'], 3],
  ['--marigold-text', ['--marigold-tint', '--panel'], 3],
  ['--sea-green-text', ['--sea-green-tint', '--panel'], 3],
]

describe('colour tokens', () => {
  for (const mode of ['light', 'dark'] as const) {
    it(`meets WCAG 2.1 AA contrast in ${mode} mode`, () => {
      const failing = PAIRS.map(([fg, bg, min]) => ({ fg, bg: bg.join(' over '), min, ratio: contrast(mode, fg, bg) }))
        .filter((p) => p.ratio < p.min)
        .map((p) => `${p.fg} on ${p.bg}: ${p.ratio.toFixed(2)} (needs ${p.min})`)
      expect(failing).toEqual([])
    })
  }

  it('gives dark mode its own page, panel and ink', () => {
    const dark = tokenSet('dark')
    expect([dark['--page'], dark['--panel'], dark['--ink']]).toEqual(['#04232e', '#000000', '#cdd8db'])
  })

  it('keeps the brand colours for the stages in both modes', () => {
    const brand = ['#cdd8db', '#118ab2', '#ffc145', '#f78c6b', '#06d6a0', '#7d9aa4']
    for (const mode of ['light', 'dark'] as const) {
      expect(STAGES.map((s) => resolve(tokenSet(mode), `--stage-${s}`))).toEqual(brand)
    }
  })
})

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(full)
    return /\.(css|ts|tsx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [full] : []
  })
}

it('keeps every colour in tokens.css', () => {
  const colour = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(/i
  const offenders = sourceFiles(src)
    .filter((file) => path.basename(file) !== 'tokens.css')
    .flatMap((file) =>
      readFileSync(file, 'utf-8')
        .split('\n')
        .flatMap((line, i) => (colour.test(line) ? [`${path.relative(src, file)}:${i + 1}: ${line.trim()}`] : [])),
    )
  expect(offenders).toEqual([])
})
