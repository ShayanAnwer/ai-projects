import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  type DotItemDotProps,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatMoney, formatMoneyShort } from '../../lib/money'
import { stage } from '../../lib/stages'
import type { FunnelColumn, RevenuePoint, WonLostPoint } from './chartData'

const AXIS = { fontFamily: 'JetBrains Mono, monospace', fontSize: 11, fill: 'var(--chart-axis)' }
const tooltipStyle = {
  contentStyle: {
    borderRadius: 8,
    border: 0,
    boxShadow: 'var(--shadow-tooltip)',
    backgroundColor: 'var(--panel)',
    color: 'var(--ink)',
    fontFamily: 'Instrument Sans',
    fontSize: 13,
  },
  labelStyle: { fontWeight: 600, color: 'var(--ink)' },
}

/** A visually hidden table with the chart's figures, for screen readers. */
export function HiddenTable({ caption, head, rows }: { caption: string; head: string[]; rows: (string | number)[][] }) {
  return (
    <table className="visually-hidden">
      <caption>{caption}</caption>
      <thead>
        <tr>
          {head.map((h) => (
            <th key={h} scope="col">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={String(r[0])}>
            {r.map((c, i) =>
              i === 0 ? (
                <th key={i} scope="row">
                  {c}
                </th>
              ) : (
                <td key={i}>{c}</td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** The current month's dot and figure; the other months get no dot. */
function CurrentMonthLabel({ cx, cy, index, payload, points, last }: DotItemDotProps & { last: number }) {
  if (index !== last || cx === undefined || cy === undefined) return <g />
  const text = `${formatMoney((payload as RevenuePoint).wonCents)} USD`
  const w = text.length * 7.2 + 16
  // Above and to the left of the point, as in the mockup, and clear of any higher point it would cover.
  const left = cx - w - 6
  const covered = points.flatMap((p) => (p.x !== null && p.y !== null && p.x >= left - 8 ? [p.y] : []))
  const top = Math.min(cy, ...covered) - 40
  return (
    <g>
      <circle cx={cx} cy={cy} r={6} fill="var(--sea-green)" stroke="var(--panel)" strokeWidth={3} />
      <rect x={left} y={top} width={w} height={26} rx={8} fill="var(--ink)" />
      <text
        x={left + w / 2}
        y={top + 17}
        textAnchor="middle"
        fill="var(--on-ink)"
        style={{ font: '600 12px JetBrains Mono, monospace' }}
      >
        {text}
      </text>
    </g>
  )
}

export function RevenueChart({ data }: { data: RevenuePoint[] }) {
  const last = data.length - 1
  return (
    <>
      <div aria-hidden="true" style={{ width: '100%', height: 250 }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart accessibilityLayer={false} data={data} margin={{ top: 46, right: 16, left: 4, bottom: 0 }}>
            <defs>
              <linearGradient id="revenue-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--sea-green)" stopOpacity={0.35} />
                <stop offset="100%" stopColor="var(--sea-green)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey="label" tick={AXIS} axisLine={false} tickLine={false} interval={0} />
            <YAxis
              tick={AXIS}
              axisLine={false}
              tickLine={false}
              width={48}
              tickCount={4}
              tickFormatter={(v: number) => formatMoneyShort(v * 100)}
            />
            <Tooltip {...tooltipStyle} formatter={(v) => [`${formatMoney(Number(v) * 100)} USD`, 'Won']} />
            {/* Straight segments, as in the mockup: a smoothed curve overshoots the real figures. */}
            <Area
              type="linear"
              dataKey="won"
              stroke="var(--sea-green)"
              strokeWidth={3}
              strokeLinejoin="round"
              strokeLinecap="round"
              fill="url(#revenue-fill)"
              dot={(props) => <CurrentMonthLabel key={props.index} {...props} last={last} />}
              activeDot={{ r: 5 }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <HiddenTable
        caption="Revenue won by month, USD"
        head={['Month', 'Revenue won']}
        rows={data.map((d) => [d.label, `${formatMoney(d.wonCents)} USD`])}
      />
    </>
  )
}

export function WonLostChart({ data }: { data: WonLostPoint[] }) {
  const max = Math.max(1, ...data.map((d) => Math.max(d.won, -d.lost)))
  return (
    <>
      <div aria-hidden="true" style={{ width: '100%', height: 240 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            accessibilityLayer={false}
            data={data}
            stackOffset="sign"
            margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
            barCategoryGap="30%"
          >
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey="label" tick={AXIS} axisLine={false} tickLine={false} interval={0} />
            <YAxis
              tick={AXIS}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
              domain={[-max, max]}
              tickFormatter={(v: number) => (v === 0 ? '' : String(Math.abs(v)))}
            />
            <Tooltip
              {...tooltipStyle}
              cursor={{ fill: 'var(--chart-cursor)' }}
              formatter={(v, name) => [Math.abs(Number(v)), name === 'won' ? 'Won' : 'Lost']}
            />
            <ReferenceLine y={0} stroke="var(--ink)" strokeOpacity={0.35} />
            <Bar dataKey="won" stackId="a" fill="var(--stage-won)" radius={4} isAnimationActive={false} />
            <Bar dataKey="lost" stackId="a" fill="var(--stage-lost)" radius={4} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <HiddenTable
        caption="Deals won and lost by month"
        head={['Month', 'Won', 'Lost']}
        rows={data.map((d) => [d.label, d.won, -d.lost])}
      />
    </>
  )
}

/** Stepped funnel: a column per stage, height by value, joined by a faint band with the conversion. */
export function FunnelChart({ columns }: { columns: FunnelColumn[] }) {
  const w = 460
  const h = 250
  const base = 205
  const maxH = 165
  const colW = 64
  const gap = (w - colW * columns.length) / Math.max(1, columns.length - 1)
  return (
    <>
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" aria-hidden="true">
        {columns.map((c, i) => {
          const s = stage(c.stage)
          const hh = Math.max(c.share * maxH, c.value_cents ? 3 : 0)
          const x = i * (colW + gap)
          const prev = columns[i - 1]
          const ph = prev ? Math.max(prev.share * maxH, prev.value_cents ? 3 : 0) : 0
          return (
            <g key={c.stage}>
              {prev ? (
                <>
                  <path
                    d={`M${x - gap} ${base - ph} L${x} ${base - hh} L${x} ${base} L${x - gap} ${base} Z`}
                    fill={s.color}
                    opacity={0.2}
                  />
                  <text
                    x={x - gap / 2}
                    y={base + 18}
                    textAnchor="middle"
                    style={{ ...AXIS, fontWeight: 600, fill: 'var(--ink)' }}
                  >
                    {c.conversion_pct === null ? '–' : `${c.conversion_pct}%`}
                  </text>
                </>
              ) : null}
              <rect x={x} y={base - hh} width={colW} height={hh} rx={6} fill={s.color} />
              <text
                x={x + colW / 2}
                y={base - hh - 8}
                textAnchor="middle"
                style={{ ...AXIS, fontWeight: 600, fill: 'var(--ink)' }}
              >
                {formatMoneyShort(c.value_cents)}
              </text>
              <text
                x={x + colW / 2}
                y={h - 4}
                textAnchor="middle"
                style={{ font: '500 12px Instrument Sans, sans-serif', fill: 'var(--ink)' }}
              >
                {s.label}
              </text>
            </g>
          )
        })}
      </svg>
      <HiddenTable
        caption="Sales funnel: value reaching each stage, USD"
        head={['Stage', 'Value reached', 'Deals', 'Conversion from the stage before']}
        rows={columns.map((c) => [
          stage(c.stage).label,
          `${formatMoney(c.value_cents)} USD`,
          c.count,
          c.conversion_pct === null ? '—' : `${c.conversion_pct}%`,
        ])}
      />
    </>
  )
}
