/**
 * Inline data charts with hover affordances.
 *
 * Hand-drawn SVG: no charting dependency, no canvas, and every colour is a
 * host token so the cards follow the theme. Hovering adds what a static
 * picture cannot say: a reading per value, a guide line on line charts, and a
 * slice that steps out of the pie.
 */
import React, { memo, useMemo, useState } from 'react'
import type { GenUiComponent } from '../../protocol/types'
import { ExtraPlot, statisticNames } from './ExtraPlot'

type ChartItem = Extract<GenUiComponent, { type: 'chart' }>

const WIDTH = 520
const HEIGHT = 220
const PAD = { left: 46, right: 16, top: 18, bottom: 30 }

const COLORS = ['var(--dsw-alias-state-business-primary, #2563eb)', '#7c3aed', '#16a34a', '#d97706', '#dc2626']

function colorAt(index: number): string {
  return COLORS[index % COLORS.length] ?? '#2563eb'
}

const AXIS = 'var(--dsw-alias-label-tertiary, #8b949e)'
const GRID = 'var(--dsw-alias-border-l1, #eaeef2)'

function niceCeil(value: number): number {
  if (value <= 0) return 1
  const exponent = Math.floor(Math.log10(value))
  const base = 10 ** exponent
  const normalized = value / base
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10
  return step * base
}

function formatValue(value: number): string {
  if (Math.abs(value) >= 10000) return `${(value / 1000).toFixed(0)}k`
  if (Number.isInteger(value)) return String(value)
  return value.toFixed(1)
}

interface Scale {
  min: number
  max: number
  y(value: number): number
  x(index: number): number
}

function buildScale(labels: string[], series: ChartItem['series'], kind: 'line' | 'bar'): Scale {
  const values = series.flatMap(item => item.values)
  const rawMax = values.length === 0 ? 1 : Math.max(...values)
  const rawMin = values.length === 0 ? 0 : Math.min(...values)
  const max = niceCeil(rawMax === 0 ? 1 : rawMax * 1.1)
  const min = rawMin < 0 ? -niceCeil(-rawMin * 1.1) : 0
  const plotWidth = WIDTH - PAD.left - PAD.right
  const plotHeight = HEIGHT - PAD.top - PAD.bottom
  const span = max - min === 0 ? 1 : max - min
  const count = Math.max(1, labels.length)
  return {
    min,
    max,
    y: value => PAD.top + (1 - (value - min) / span) * plotHeight,
    x: index =>
      kind === 'bar'
        ? PAD.left + (plotWidth / count) * (index + 0.5)
        : labels.length === 1
          ? PAD.left + plotWidth / 2
          : PAD.left + (plotWidth / (labels.length - 1)) * index,
  }
}

const AxisMarks = memo(function AxisMarks({ scale }: { scale: Scale }): React.ReactElement {
  const ticks = 4
  const rows = Array.from({ length: ticks + 1 }, (_, index) => scale.min + ((scale.max - scale.min) / ticks) * index)
  return (
    <g>
      {rows.map((value, index) => {
        const y = scale.y(value)
        return (
          <g key={index}>
            <line x1={PAD.left} x2={WIDTH - PAD.right} y1={y} y2={y} stroke={GRID} strokeWidth={1} />
            <text x={PAD.left - 8} y={y + 4} textAnchor="end" fontSize={10} fill={AXIS}>
              {formatValue(value)}
            </text>
          </g>
        )
      })}
    </g>
  )
})

const XLabels = memo(function XLabels({ labels, scale }: { labels: string[]; scale: Scale }): React.ReactElement {
  const step = Math.max(1, Math.ceil(labels.length / 8))
  return (
    <g>
      {labels.map((label, index) => {
        if (index % step !== 0 && index !== labels.length - 1) return null
        return (
          <text
            key={index}
            x={scale.x(index)}
            y={HEIGHT - PAD.bottom + 16}
            textAnchor="middle"
            fontSize={10}
            fill={AXIS}
          >
            {label.length > 8 ? `${label.slice(0, 7)}…` : label}
          </text>
        )
      })}
    </g>
  )
})

interface HoverProps {
  hoverIndex: number | null
  onHover: (index: number | null) => void
}

function LineChart({
  series,
  scale,
  hoverIndex,
  onHover,
  values,
}: { series: ChartItem['series']; scale: Scale; values: boolean } & HoverProps): React.ReactElement {
  return (
    <g>
      <AxisMarks scale={scale} />
      {hoverIndex !== null ? (
        <line
          x1={scale.x(hoverIndex)}
          x2={scale.x(hoverIndex)}
          y1={PAD.top}
          y2={HEIGHT - PAD.bottom}
          stroke={AXIS}
          strokeWidth={1}
          strokeDasharray="3 3"
        />
      ) : null}
      {series.map((item, seriesIndex) => {
        const points = item.values.map((value, index) => `${scale.x(index)},${scale.y(value)}`).join(' ')
        const color = colorAt(seriesIndex)
        return (
          <g key={seriesIndex}>
            {series.length === 1 ? (
              <polygon
                points={`${scale.x(0)},${scale.y(scale.min)} ${points} ${scale.x(item.values.length - 1)},${scale.y(scale.min)}`}
                fill={color}
                opacity={0.08}
              />
            ) : null}
            <polyline
              points={points}
              fill="none"
              stroke={color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {item.values.map((value, index) => (
              <circle
                key={index}
                cx={scale.x(index)}
                cy={scale.y(value)}
                r={hoverIndex === index ? 4 : 2.5}
                fill={color}
                stroke={hoverIndex === index ? 'var(--dsw-alias-bg-base, #fff)' : 'none'}
                strokeWidth={hoverIndex === index ? 1.5 : 0}
              />
            ))}
            {values && item.values.length > 0 ? (
              <text
                x={scale.x(item.values.length - 1)}
                y={scale.y(item.values[item.values.length - 1] ?? 0) - 9}
                textAnchor="end"
                fontSize={10}
                fontWeight={600}
                fill={color}
              >
                {formatValue(item.values[item.values.length - 1] ?? 0)}
              </text>
            ) : null}
            {item.values.map((value, index) => (
              <circle
                key={`hit-${index}`}
                cx={scale.x(index)}
                cy={scale.y(value)}
                r={10}
                fill="transparent"
                onMouseEnter={() => onHover(index)}
                onFocus={() => onHover(index)}
              />
            ))}
          </g>
        )
      })}
    </g>
  )
}

function BarChart({
  labels,
  series,
  scale,
  hoverIndex,
  onHover,
  values,
}: { labels: string[]; series: ChartItem['series']; scale: Scale; values: boolean } & HoverProps): React.ReactElement {
  const plotWidth = WIDTH - PAD.left - PAD.right
  const groupWidth = plotWidth / Math.max(1, labels.length)
  const barWidth = Math.max(2, (groupWidth * 0.62) / series.length)
  return (
    <g>
      <AxisMarks scale={scale} />
      {series.map((item, seriesIndex) =>
        item.values.map((value, index) => {
          const zero = scale.y(0)
          const top = scale.y(value)
          const x = scale.x(index) - (barWidth * series.length) / 2 + barWidth * seriesIndex
          const active = hoverIndex === index
          const showValue = values && series.length === 1 && labels.length <= 14 && barWidth >= 14
          return (
            <g key={`${seriesIndex}-${index}`}>
              <rect
                x={x}
                y={Math.min(top, zero)}
                width={barWidth - 1}
                height={Math.abs(zero - top)}
                rx={2}
                fill={colorAt(seriesIndex)}
                opacity={hoverIndex === null || active ? 1 : 0.35}
                onMouseEnter={() => onHover(index)}
                style={{ transition: 'opacity .12s ease' }}
              />
              {showValue ? (
                <text
                  x={x + (barWidth - 1) / 2}
                  y={Math.min(top, zero) - 4}
                  textAnchor="middle"
                  fontSize={10}
                  fontWeight={active ? 600 : 400}
                  fill={AXIS}
                >
                  {formatValue(value)}
                </text>
              ) : null}
            </g>
          )
        }),
      )}
    </g>
  )
}

function PieChart({
  labels,
  series,
  hoverIndex,
  onHover,
  donut,
}: { labels: string[]; series: ChartItem['series']; donut: boolean } & HoverProps): React.ReactElement {
  const values = useMemo(() => series[0]?.values ?? [], [series])
  const total = values.reduce((sum, value) => sum + Math.max(0, value), 0)
  const centerX = 120
  const centerY = 110
  const radius = 74
  const slices = useMemo(() => {
    let angle = -Math.PI / 2
    return values.map((value, index) => {
      const portion = total === 0 ? 0 : Math.max(0, value) / total
      const start = angle
      const end = angle + portion * Math.PI * 2
      angle = end
      const large = end - start > Math.PI ? 1 : 0
      const x1 = centerX + radius * Math.cos(start)
      const y1 = centerY + radius * Math.sin(start)
      const x2 = centerX + radius * Math.cos(end)
      const y2 = centerY + radius * Math.sin(end)
      const path =
        portion >= 0.9999
          ? `M ${centerX - radius} ${centerY} A ${radius} ${radius} 0 1 1 ${centerX + radius} ${centerY} A ${radius} ${radius} 0 1 1 ${centerX - radius} ${centerY}`
          : `M ${centerX} ${centerY} L ${x1} ${y1} A ${radius} ${radius} 0 ${large} 1 ${x2} ${y2} Z`
      const mid = (start + end) / 2
      return {
        path,
        color: colorAt(index),
        label: labels[index] ?? String(index),
        value,
        percent: total === 0 ? 0 : Math.max(0, value) / total,
        offsetX: Math.cos(mid) * 7,
        offsetY: Math.sin(mid) * 7,
      }
    })
  }, [labels, total, values])

  return (
    <g>
      {slices.map((slice, index) => {
        const active = hoverIndex === index
        return (
          <path
            key={index}
            d={slice.path}
            fill={slice.color}
            stroke="var(--dsw-alias-bg-base, #fff)"
            strokeWidth={1}
            transform={active ? `translate(${slice.offsetX} ${slice.offsetY})` : undefined}
            opacity={hoverIndex === null || active ? 1 : 0.55}
            onMouseEnter={() => onHover(index)}
            style={{ transition: 'transform .14s ease, opacity .14s ease' }}
          />
        )
      })}
      {donut ? (
        <g className="dsh-genui-pie-hole">
          <circle cx={centerX} cy={centerY} r={radius * 0.58} fill="var(--dsw-alias-bg-layer-1, #fff)" />
          <text
            x={centerX}
            y={centerY - 2}
            textAnchor="middle"
            fontSize={16}
            fontWeight={600}
            fill="var(--dsw-alias-label-primary, #1f2328)"
          >
            {formatValue(total)}
          </text>
          <text
            x={centerX}
            y={centerY + 14}
            textAnchor="middle"
            fontSize={10}
            fill="var(--dsw-alias-label-tertiary, #8b949e)"
          >
            合计
          </text>
        </g>
      ) : null}
      {slices.map((slice, index) => (
        <g key={`legend-${index}`} onMouseEnter={() => onHover(index)} style={{ cursor: 'default' }}>
          <rect x={236} y={40 + index * 22 - 9} width={10} height={10} rx={2} fill={slice.color} />
          <text x={252} y={40 + index * 22} fontSize={11} fill="var(--dsw-alias-label-secondary, #4d5560)">
            {slice.label} {total === 0 ? '' : `${Math.round(slice.percent * 100)}%`}
          </text>
        </g>
      ))}
    </g>
  )
}

/**
 * Screen-reader copy of the numbers. It is static for a given chart, so it is
 * kept out of the hover render path: rebuilding a 60-column table on every
 * pointer move was the bulk of the hover cost.
 */
const ChartTable = memo(function ChartTable({ item, title }: { item: ChartItem; title: string }): React.ReactElement {
  return (
    <table className="dsh-genui-visually-hidden">
      <caption>{title === '' ? '图表数据' : title}</caption>
      <thead>
        <tr>
          <th scope="col">系列</th>
          {item.labels.map((label, index) => (
            <th key={index} scope="col">
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {item.series.map((series, index) => (
          <tr key={index}>
            <th scope="row">{item.kind === 'box' ? statisticNames[index] : series.name}</th>
            {item.labels.map((_, labelIndex) => (
              <td key={labelIndex}>{series.values[labelIndex]}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
})

interface TipRow {
  name: string
  value: string
  color: string
}

function Tooltip({ x, y, title, rows }: { x: number; y: number; title: string; rows: TipRow[] }): React.ReactElement {
  return (
    <div
      className="dsh-genui-chart-tip"
      style={{ left: `${(x / WIDTH) * 100}%`, top: `${(y / HEIGHT) * 100}%` }}
      role="status"
    >
      <div className="dsh-genui-chart-tip-title">{title}</div>
      {rows.map((row, index) => (
        <div key={index} className="dsh-genui-chart-tip-row">
          <span className="dsh-genui-chart-tip-dot" style={{ background: row.color }} />
          <span className="dsh-genui-chart-tip-name">{row.name}</span>
          <span className="dsh-genui-chart-tip-value">{row.value}</span>
        </div>
      ))}
    </div>
  )
}

export const ChartBlock = memo(function ChartBlock({ item }: { item: ChartItem }): React.ReactElement {
  if (item.kind === 'line' || item.kind === 'bar' || item.kind === 'pie') return <BasicChart item={item} />
  return (
    <figure className="dsh-genui-chart" data-kind={item.kind}>
      {item.title ? <figcaption className="dsh-genui-block-title">{item.title}</figcaption> : null}
      <ExtraPlot item={item} />
      {item.unit !== undefined ? <div className="dsh-genui-chart-unit">单位：{item.unit}</div> : null}
      {item.kind !== 'heatmap' ? <ChartTable item={item} title={item.title ?? ''} /> : null}
    </figure>
  )
})

function BasicChart({ item }: { item: ChartItem }): React.ReactElement {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)
  const scale = useMemo(() => buildScale(item.labels, item.series, item.kind === 'bar' ? 'bar' : 'line'), [item])
  const title = item.title ?? ''
  const summary = item.series
    .map(series => `${series.name}: ${series.values.map(value => formatValue(value)).join(', ')}`)
    .join('；')
  const ariaLabel = `${title === '' ? '图表' : title}，${item.kind}，${summary}`

  const tip = useMemo(() => {
    if (hoverIndex === null) return null
    if (item.kind === 'pie') {
      const values = item.series[0]?.values ?? []
      const total = values.reduce((sum, value) => sum + Math.max(0, value), 0)
      const value = values[hoverIndex] ?? 0
      return {
        x: 120,
        y: 80,
        title: item.labels[hoverIndex] ?? '',
        rows: [
          {
            name: item.series[0]?.name ?? '数值',
            value: `${formatValue(value)}（${total === 0 ? 0 : Math.round((Math.max(0, value) / total) * 100)}%）`,
            color: colorAt(hoverIndex),
          },
        ],
      }
    }
    const topValue = Math.max(...item.series.map(series => series.values[hoverIndex] ?? 0))
    return {
      x: scale.x(hoverIndex),
      y: Math.min(...item.series.map(() => scale.y(topValue))) - 8,
      title: item.labels[hoverIndex] ?? '',
      rows: item.series.map((series, index) => ({
        name: series.name,
        value: formatValue(series.values[hoverIndex] ?? 0),
        color: colorAt(index),
      })),
    }
  }, [hoverIndex, item, scale])

  return (
    <figure className="dsh-genui-chart" aria-label={ariaLabel} onMouseLeave={() => setHoverIndex(null)}>
      {title !== '' ? <figcaption className="dsh-genui-block-title">{title}</figcaption> : null}
      <div className="dsh-genui-chart-plot">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={ariaLabel}>
          {item.kind === 'pie' ? (
            <PieChart
              labels={item.labels}
              series={item.series}
              hoverIndex={hoverIndex}
              onHover={setHoverIndex}
              donut={item.donut}
            />
          ) : (
            <>
              {item.kind === 'bar' ? (
                <BarChart
                  labels={item.labels}
                  series={item.series}
                  scale={scale}
                  hoverIndex={hoverIndex}
                  onHover={setHoverIndex}
                  values={item.values}
                />
              ) : (
                <LineChart
                  series={item.series}
                  scale={scale}
                  hoverIndex={hoverIndex}
                  onHover={setHoverIndex}
                  values={item.values}
                />
              )}
              <XLabels labels={item.labels} scale={scale} />
            </>
          )}
        </svg>
        {tip !== null ? <Tooltip x={tip.x} y={tip.y} title={tip.title} rows={tip.rows} /> : null}
      </div>
      {item.kind !== 'pie' && item.series.length > 1 ? (
        <div className="dsh-genui-legend">
          {item.series.map((series, index) => (
            <span key={index} className="dsh-genui-legend-item">
              <span className="dsh-genui-legend-dot" style={{ background: colorAt(index) }} />
              {series.name}
            </span>
          ))}
        </div>
      ) : null}
      {item.unit !== undefined ? <div className="dsh-genui-chart-unit">单位：{item.unit}</div> : null}
      <ChartTable item={item} title={title} />
    </figure>
  )
}
