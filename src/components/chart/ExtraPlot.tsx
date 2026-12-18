import React, { useState } from 'react'
import type { GenUiComponent } from '../../protocol/types'

type Chart = Extract<GenUiComponent, { type: 'chart' }>
type PlotProps = { item: Chart; active: number; select: (column: number) => void }

export const statisticNames = ['最小值', '下四分位数', '中位数', '上四分位数', '最大值']
const palette = [
  'var(--dsw-alias-chart-messages, #3678e5)',
  'var(--dsw-alias-chart-tools, #9360dc)',
  'var(--dsw-alias-state-success-primary, #1a9563)',
  'var(--dsw-alias-state-warning-primary, #c47c14)',
  'var(--dsw-alias-state-error-primary, #e34d59)',
]
const ink = 'var(--dsw-alias-label-secondary, #485465)'
const rule = 'var(--dsw-alias-border-l2, #d0d7de)'

// A constant series sits at the midpoint. Avoid overflowing the domain span
// when the two endpoints are finite but have opposite signs and large magnitudes.
function fraction(value: number, min: number, max: number): number {
  if (min === max) return 0.5
  if (!Number.isFinite(max - min)) return (value / 2 - min / 2) / (max / 2 - min / 2)
  return (value - min) / (max - min)
}

function tick(value: number): string {
  if (Math.abs(value) >= 1e7 || (value !== 0 && Math.abs(value) < 1e-4)) return value.toExponential(2)
  return String(Number(value.toPrecision(4)))
}

function short(label: string, length: number): string {
  const chars = Array.from(label)
  return chars.length > length ? `${chars.slice(0, length - 1).join('')}…` : label
}

function Heatmap({ item }: { item: Chart }): React.ReactElement {
  const data = item.series.flatMap(row => row.values)
  const min = Math.min(...data)
  const max = Math.max(...data)
  return (
    <>
      <div className="dsh-genui-heatmap" tabIndex={0} role="region" aria-label={item.title ?? '热力图'}>
        <table>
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
            {item.series.map((row, rowIndex) => (
              <tr key={rowIndex}>
                <th scope="row">{row.name}</th>
                {row.values.map((value, column) => (
                  <td
                    key={column}
                    style={{
                      backgroundColor: `color-mix(in srgb, ${palette[0]} ${5 + 42 * fraction(value, min, max)}%, transparent)`,
                    }}
                  >
                    {value}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="dsh-genui-chart-unit">
        {min === max ? `所有值均为 ${min}` : `最小值 ${min} · 最大值 ${max}，颜色越浓表示数值越大`}
      </div>
    </>
  )
}

const left = 66
const top = 17
const width = 428
const height = 172
const bottom = top + height

function ticks(min: number, max: number, count = 4): number[] {
  if (min === max) return [min]
  return [...new Set(Array.from({ length: count + 1 }, (_, i) => min * (1 - i / count) + max * (i / count)))]
}

function Cartesian({ item, active, select }: PlotProps): React.ReactElement {
  const { labels, series, kind } = item
  const all = series.flatMap(row => row.values)
  const xValues = labels.map(Number)
  const xMin = Math.min(...xValues)
  const xMax = Math.max(...xValues)
  const min = kind === 'histogram' ? 0 : Math.min(...all)
  const peak = Math.max(...all)
  const max = kind === 'histogram' ? Math.max(1, peak < 4 ? peak : Math.ceil(peak / 4) * 4) : peak
  const y = (v: number) => top + height * (1 - fraction(v, min, max))
  const x = (v: number) => left + width * fraction(v, xMin, xMax)
  const band = width / labels.length
  const stride = Math.ceil(labels.length / 6)
  const title = kind === 'box' ? '箱线图' : kind === 'scatter' ? '散点图' : '直方图'
  const ySteps = kind === 'histogram' ? Math.min(max, 4) : 4
  return (
    <svg viewBox="0 0 530 220" role="img" aria-label={title} fill={ink} fontSize={11}>
      {ticks(min, max, ySteps).map((value, index) => (
        <g key={index}>
          <line x1={left} x2={left + width} y1={y(value)} y2={y(value)} stroke={rule} />
          <text x={left - 7} y={y(value) + 4} textAnchor="end">
            {tick(value)}
          </text>
        </g>
      ))}
      {kind === 'scatter' ? (
        <>
          {ticks(xMin, xMax).map((value, index) => (
            <g key={index}>
              <line x1={x(value)} x2={x(value)} y1={top} y2={bottom} stroke={rule} strokeDasharray="2 4" />
              <text x={x(value)} y={bottom + 20} textAnchor="middle">
                {tick(value)}
              </text>
            </g>
          ))}
          {series.map((row, rowIndex) => (
            <g key={rowIndex} fill={palette[rowIndex]}>
              {row.values.map((value, column) => (
                <circle
                  key={column}
                  cx={x(xValues[column] ?? 0)}
                  cy={y(value)}
                  r={active === column ? 5.5 : 4}
                  stroke={active === column ? ink : 'transparent'}
                  onPointerEnter={() => select(column)}
                  onPointerDown={() => select(column)}
                />
              ))}
            </g>
          ))}
        </>
      ) : (
        labels.map((label, column) => {
          const start = left + column * band
          const center = start + band / 2
          const frequency = series[0]?.values[column] ?? 0
          return (
            <g key={column} onPointerEnter={() => select(column)} onPointerDown={() => select(column)}>
              {kind === 'box' ? (
                <Box
                  center={center}
                  half={Math.min(26, band * 0.31)}
                  points={series.map(row => y(row.values[column] ?? 0))}
                  selected={column === active}
                />
              ) : (
                <>
                  <rect
                    x={start}
                    y={y(frequency)}
                    width={band}
                    height={bottom - y(frequency)}
                    fill={palette[0]}
                    fillOpacity={column === active ? 1 : 0.66}
                    stroke="var(--dsw-alias-bg-base, #fff)"
                    strokeWidth={0.8}
                  />
                  {item.values && band >= 34 ? (
                    <text x={center} y={y(frequency) - 5} textAnchor="middle">
                      {tick(frequency)}
                    </text>
                  ) : null}
                </>
              )}
              {column % stride === 0 ? (
                <text x={center} y={bottom + 20} textAnchor="middle">
                  {short(label, 6)}
                </text>
              ) : null}
              <rect x={start} width={band} y={top} height={height} fill="transparent" />
            </g>
          )
        })
      )}
    </svg>
  )
}

function Box({
  center,
  half,
  points,
  selected,
}: {
  center: number
  half: number
  points: number[]
  selected: boolean
}): React.ReactElement {
  const [low = 0, q1 = 0, median = 0, q3 = 0, high = 0] = points
  return (
    <g stroke={palette[0]} strokeWidth={selected ? 2 : 1.4}>
      <path
        d={`M${center} ${low}V${q1} M${center} ${q3}V${high} M${center - half / 2} ${low}h${half} M${center - half / 2} ${high}h${half}`}
      />
      <rect
        x={center - half}
        y={q3}
        width={2 * half}
        height={q1 - q3}
        fill={palette[0]}
        fillOpacity={selected ? 0.32 : 0.12}
      />
      <line x1={center - half} x2={center + half} y1={median} y2={median} stroke={ink} strokeWidth={2.5} />
    </g>
  )
}

function Radar({ item, active, select }: PlotProps): React.ReactElement {
  const { labels, series } = item
  const max = Math.max(...series.flatMap(row => row.values)) || 1
  const step = (2 * Math.PI) / labels.length
  const point = (index: number, radius: number) => ({
    x: 250 + radius * Math.sin(step * index),
    y: 130 - radius * Math.cos(step * index),
  })
  const vertex = (index: number, radius: number) => {
    const { x, y } = point(index, radius)
    return `${x},${y}`
  }
  return (
    <svg viewBox="0 0 500 260" role="img" aria-label={`雷达图，共用刻度 0 到 ${max}`} fontSize={12}>
      {[22, 44, 66, 88].map(radius => (
        <polygon key={radius} points={labels.map((_, i) => vertex(i, radius)).join(' ')} fill="none" stroke={rule} />
      ))}
      {labels.map((label, i) => {
        const { x, y } = point(i, 106)
        const anchor = Math.abs(x - 250) < 1 ? 'middle' : x < 250 ? 'end' : 'start'
        return (
          <g key={i} onPointerEnter={() => select(i)} onPointerDown={() => select(i)}>
            <path d={`M250 130L${vertex(i, 88)}`} stroke={active === i ? ink : rule} />
            <text x={x} y={y + 4} textAnchor={anchor} fill={ink} fontWeight={active === i ? 650 : 400}>
              {short(label, 9)}
            </text>
          </g>
        )
      })}
      {series.map((row, index) => (
        <g key={index} fill={palette[index]}>
          <polygon
            points={row.values.map((value, i) => vertex(i, (value / max) * 88)).join(' ')}
            stroke={palette[index]}
            strokeWidth={1.8}
            fillOpacity={0.1}
          />
          {row.values.map((value, i) => {
            const { x, y } = point(i, (value / max) * 88)
            return <circle key={i} cx={x} cy={y} r={i === active ? 4.5 : 2.8} />
          })}
        </g>
      ))}
      <text x={10} y={248} fill={ink}>
        刻度 0 – {tick(max)}
      </text>
      {labels.map((_, i) => (
        <path
          key={i}
          d={`M250 130L${vertex(i - 0.5, 115)}A115 115 0 0 1 ${vertex(i + 0.5, 115)}Z`}
          fill="transparent"
          onPointerEnter={() => select(i)}
          onPointerDown={() => select(i)}
        />
      ))}
    </svg>
  )
}

/** The same inspection strip serves a pointer, a keyboard and a touch screen.
 * It keeps exact values available even when points overlap or labels are clipped. */
export function ExtraPlot({ item }: { item: Chart }): React.ReactElement {
  const [column, select] = useState(0)
  const active = Math.min(column, item.labels.length - 1)
  if (item.kind === 'heatmap') return <Heatmap item={item} />
  if (item.kind === 'scatter' && item.labels.some(label => !label.trim() || !Number.isFinite(Number(label)))) {
    return <div className="dsh-genui-error">无法绘制散点图，请提供数字横坐标。</div>
  }
  const Plot = item.kind === 'radar' ? Radar : Cartesian
  return (
    <>
      <Plot item={item} active={active} select={select} />
      <div className="dsh-genui-chart-readout">
        <select aria-label="选择要查看的数据列" value={active} onChange={event => select(Number(event.target.value))}>
          {item.labels.map((label, index) => (
            <option key={index} value={index}>
              {item.kind === 'scatter' ? `x = ${label}` : label}
            </option>
          ))}
        </select>
        <div className="dsh-genui-legend" role="status" aria-atomic="true">
          {item.series.map((row, index) => (
            <span key={index} className="dsh-genui-legend-item">
              {item.kind !== 'box' ? (
                <span className="dsh-genui-legend-dot" style={{ background: palette[index] }} />
              ) : null}
              {item.kind === 'box' ? statisticNames[index] : row.name} <b>{row.values[active]}</b>
            </span>
          ))}
        </div>
      </div>
    </>
  )
}
