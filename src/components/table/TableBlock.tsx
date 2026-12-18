import React, { useEffect, useMemo, useState } from 'react'
import { MAX_SEND_CHARS } from '../../config/endpoints'
import { copyText } from '../../hooks/use-copy'
import type { TableCell } from '../../protocol/types'
import { interpolate } from '../../protocol/values'
import type { BlockProps, ContextBlockProps, RenderContext } from '../card/context'
import { ChartBlock } from '../chart/ChartBlock'
import {
  chartTable,
  displayData,
  followUp,
  selectedData,
  spreadsheet,
  tableChart,
  visibleRows,
  type ChartItem,
  type Sort,
} from './table-data'

type TableProps = BlockProps<'table'> & { context?: RenderContext }
type Selection = ReturnType<typeof selectedData>

function toggleId(ids: Set<number>, id: number) {
  const next = new Set(ids)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  return next
}

function cellContent(cell: TableCell, text: string): React.ReactNode {
  if (typeof cell === 'string') return text
  let content: React.ReactNode = text
  if (cell.href !== undefined)
    content = (
      <a className="dsh-genui-cell-link" href={cell.href}>
        {content}
      </a>
    )
  if (cell.code) content = <code className="dsh-genui-cell-code">{content}</code>
  if (cell.tone) content = <span className={`dsh-genui-cell-tag dsh-genui-chip-${cell.tone}`}>{content}</span>
  return content
}

function downloadCsv(data: Selection) {
  const blob = new Blob(['\uFEFF', spreadsheet(data, ',')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  try {
    const link = document.createElement('a')
    link.href = url
    link.download = 'table.csv'
    link.click()
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}

function AskTable({ data, context }: { data: Selection; context: RenderContext }) {
  const [question, setQuestion] = useState('')
  const message = useMemo(() => followUp(data, question), [data, question])
  const tooLong = message.length > MAX_SEND_CHARS
  const disabled = tooLong || !data.rows.length || context.pendingLabel !== null || context.streaming
  return (
    <div className="dsh-genui-table-tools">
      <input
        type="text"
        className="dsh-genui-table-search"
        aria-label="关于当前数据的问题"
        placeholder="请分析这些表格数据。"
        value={question}
        onChange={event => setQuestion(event.target.value)}
      />
      <button
        type="button"
        className="dsh-genui-btn"
        disabled={disabled}
        onClick={() => context.requestAction('send', message, '追问表格数据')}
      >
        预览并确认
      </button>
      {tooLong && <span role="status">消息超过 {MAX_SEND_CHARS} 字符，请缩小选区或精简问题。</span>}
    </div>
  )
}

function DataTools({
  data,
  context,
  clear,
  children,
}: React.PropsWithChildren<{ data: Selection; context?: RenderContext; clear?: () => void }>) {
  const [asking, setAsking] = useState(false)
  const [notice, setNotice] = useState('')
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 2400)
    return () => clearTimeout(timer)
  }, [notice])
  const empty = !data.rows.length || !data.labels.length
  const copy = async () => {
    const ok = await copyText(spreadsheet(data, '\t'))
    setNotice(ok ? '已复制' : '无法写入剪贴板')
  }
  const save = () => {
    try {
      downloadCsv(data)
      setNotice('已请求下载 CSV')
    } catch {
      setNotice('无法导出 CSV，请尝试复制')
    }
  }
  return (
    <>
      <div className="dsh-genui-table-tools">
        <span aria-live="polite">
          {clear ? '选区' : '当前'} {data.rows.length} 行 × {data.labels.length} 列
        </span>
        {clear && (
          <button type="button" className="dsh-genui-btn" onClick={clear}>
            清除选择
          </button>
        )}
        {children}
        <button type="button" className="dsh-genui-btn" disabled={empty} onClick={copy}>
          复制数据
        </button>
        <button type="button" className="dsh-genui-btn" disabled={empty} onClick={save}>
          导出 CSV
        </button>
        {context && (
          <button
            type="button"
            className="dsh-genui-btn"
            aria-expanded={asking}
            disabled={empty && !asking}
            onClick={() => setAsking(!asking)}
          >
            追问
          </button>
        )}
        <span role="status">{notice}</span>
      </div>
      {asking && context && <AskTable data={data} context={context} />}
    </>
  )
}

/** Keep selections attached to source rows, not their position in the current view. */
function Explorer({ item, state, context, original }: TableProps & { original?: ChartItem }) {
  const [showChart, setShowChart] = useState(original !== undefined)
  const [showChartNotice, setShowChartNotice] = useState(false)
  const [kind, setKind] = useState<'bar' | 'line'>('bar')
  const [sort, setSort] = useState<Sort>(null)
  const [query, setQuery] = useState('')
  const [rowIds, setRowIds] = useState(new Set<number>())
  const [columnIds, setColumnIds] = useState(new Set<number>())
  const data = useMemo(() => displayData(item, state), [item, state])
  const rows = useMemo(() => visibleRows(data, query, sort), [data, query, sort])
  const selection = useMemo(
    () => selectedData({ labels: data.labels, rows }, rowIds, columnIds),
    [data.labels, rows, rowIds, columnIds],
  )
  const title = interpolate(item.title ?? '', state)
  const hasSelection = rowIds.size > 0 || columnIds.size > 0
  const clear = () => {
    setRowIds(new Set())
    setColumnIds(new Set())
  }
  const toggleSort = (column: number) =>
    setSort(current => {
      if (current?.column !== column) return { column, direction: 1 }
      return current.direction === 1 ? { column, direction: -1 } : null
    })
  const preview = useMemo(
    () => (original ? { chart: original, note: '' } : tableChart(selection)),
    [original, selection],
  )
  const viewButton = (
    <button
      type="button"
      className="dsh-genui-btn"
      onClick={() => {
        if (!showChart && !preview.chart) {
          setShowChartNotice(true)
          return
        }
        setShowChartNotice(false)
        setShowChart(!showChart)
      }}
    >
      {showChart ? '查看表格' : original ? '返回原图' : '转为图表'}
    </button>
  )
  if (showChart) {
    const { chart, note } = preview
    return (
      <div className="dsh-genui-table-wrap">
        <div className="dsh-genui-table-tools">
          {viewButton}
          {!original && chart && (
            <select
              aria-label="图表类型"
              value={kind}
              onChange={event => setKind(event.target.value === 'line' ? 'line' : 'bar')}
            >
              <option value="bar">柱状图</option>
              <option value="line">折线图</option>
            </select>
          )}
          {note && <span role="status">{note}</span>}
        </div>
        {chart && <ChartBlock item={original ?? { ...chart, title, kind }} />}
      </div>
    )
  }
  return (
    <div className="dsh-genui-table-wrap">
      {(title || item.search) && (
        <div className="dsh-genui-table-head">
          {title && <div className="dsh-genui-block-title">{title}</div>}
          {item.search && (
            <input
              className="dsh-genui-table-search"
              type="search"
              value={query}
              placeholder="筛选…"
              aria-label="筛选表格"
              onChange={event => setQuery(event.target.value)}
            />
          )}
        </div>
      )}
      <DataTools data={selection} context={context} clear={hasSelection ? clear : undefined}>
        {viewButton}
      </DataTools>
      {showChartNotice && !preview.chart && (
        <div className="dsh-genui-table-tools" role="status">
          {preview.note}
        </div>
      )}
      <div className="dsh-genui-table-scroll">
        <table className="dsh-genui-table" aria-label={title || '数据表格'}>
          <thead>
            <tr>
              <th scope="col" className="dsh-genui-table-pick">
                <input
                  type="checkbox"
                  aria-label="全选当前可见行"
                  disabled={!rows.length}
                  checked={rows.length > 0 && selection.rows.length === rows.length && rowIds.size > 0}
                  ref={input => {
                    if (input)
                      input.indeterminate =
                        rowIds.size > 0 && selection.rows.length > 0 && selection.rows.length < rows.length
                  }}
                  onChange={event => setRowIds(new Set(event.target.checked ? rows.map(row => row.id) : []))}
                />
              </th>
              {item.columns.map((column, index) => {
                const label = data.labels[index]
                const format = typeof column === 'object' ? column : undefined
                return (
                  <th
                    key={index}
                    scope="col"
                    aria-sort={sort?.column === index ? (sort.direction === 1 ? 'ascending' : 'descending') : undefined}
                    style={{ textAlign: format?.align, width: format?.width }}
                    data-mono={format?.mono || undefined}
                  >
                    <input
                      type="checkbox"
                      aria-label={`选择第 ${index + 1} 列：${label}`}
                      checked={columnIds.has(index)}
                      onChange={() => setColumnIds(toggleId(columnIds, index))}
                    />
                    {item.sortable ? (
                      <button type="button" className="dsh-genui-th-btn" onClick={() => toggleSort(index)}>
                        {label}
                        <span className="dsh-genui-sort-mark" aria-hidden>
                          {sort?.column === index ? (sort.direction === 1 ? '▲' : '▼') : '↕'}
                        </span>
                      </button>
                    ) : (
                      label
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ id, cells }) => (
              <tr key={id}>
                <td className="dsh-genui-table-pick">
                  <input
                    type="checkbox"
                    aria-label={`选择原表第 ${id + 1} 行`}
                    checked={rowIds.has(id)}
                    onChange={() => setRowIds(toggleId(rowIds, id))}
                  />
                </td>
                {cells.map((text, index) => {
                  const column = item.columns[index]
                  const cell = item.rows[id]?.[index] ?? ''
                  const format = typeof column === 'object' ? column : undefined
                  const align = (typeof cell === 'object' ? cell.align : undefined) ?? format?.align
                  const selected =
                    hasSelection && (!rowIds.size || rowIds.has(id)) && (!columnIds.size || columnIds.has(index))
                  return (
                    <td
                      key={index}
                      data-selected={selected || undefined}
                      data-mono={format?.mono || undefined}
                      className={data.numeric[index] ? 'dsh-genui-td-num' : undefined}
                      style={{ textAlign: align }}
                    >
                      {cellContent(cell, text)}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {item.caption && <div className="dsh-genui-table-caption">{interpolate(item.caption, state)}</div>}
      {!rows.length && <div className="dsh-genui-pending">没有匹配的行</div>}
    </div>
  )
}

export function TableBlock(props: TableProps): React.ReactElement {
  return <Explorer {...props} />
}

// Original chart labels and series names are literal, not card state templates.
const literalState = {}
export function ChartExplorer({ item, context }: ContextBlockProps<'chart'>): React.ReactElement {
  const table = useMemo(() => chartTable(item), [item])
  return <Explorer item={table} state={literalState} context={context} original={item} />
}
