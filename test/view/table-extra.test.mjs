import assert from 'node:assert/strict'
import test from 'node:test'
import { renderGenUi, tableData } from './out/view.mjs'

const { chartTable, displayData, followUp, selectedData, spreadsheet, tableChart, visibleRows } = tableData

const item = {
  type: 'table',
  columns: ['项目', { label: '{{metric}}', mono: true }],
  rows: [
    ['甲', { text: '{{amount}}', tone: 'success' }],
    ['乙', '10'],
    ['丙', '1,234.50'],
    ['丁', ''],
  ],
}
const state = { metric: '耗时', amount: 2 }

test('table: picks, actions and formatting work without new protocol flags', () => {
  const html = renderGenUi(JSON.stringify({ state, components: [item] }))
  for (const text of [
    '全选当前可见行',
    '选择原表第 1 行',
    '选择第 2 列：耗时',
    '转为图表',
    '复制数据',
    '导出 CSV',
    '追问',
    'dsh-genui-chip-success',
    'dsh-genui-th-btn',
  ]) {
    assert.ok(html.includes(text), `missing ${text}`)
  }
  assert.ok(!html.includes('{{amount}}'))
  assert.ok(!html.includes('筛选表格'))
  const fixed = renderGenUi(JSON.stringify({ state, components: [{ ...item, search: true, sortable: false }] }))
  assert.ok(fixed.includes('筛选表格'))
  assert.ok(!fixed.includes('dsh-genui-th-btn'))
})

test('table: search and numeric sort use formatted cells after substitution, keeping empty values last', () => {
  const data = displayData(item, state)
  assert.deepEqual(data.labels, ['项目', '耗时'])
  assert.deepEqual(data.numeric, [false, true])
  assert.deepEqual(visibleRows(data, 'amount', null), [])
  assert.deepEqual(
    visibleRows(data, ' 2 ', null).map(row => row.id),
    [0, 2],
  )
  const sort = { column: 1, direction: -1 }
  assert.deepEqual(
    visibleRows(data, '', sort).map(row => row.id),
    [2, 1, 0, 3],
  )
  const changed = displayData(item, { ...state, amount: 50 })
  assert.deepEqual(
    visibleRows(changed, '', sort).map(row => row.id),
    [2, 0, 1, 3],
  )
  assert.deepEqual(
    data.rows.map(row => row.id),
    [0, 1, 2, 3],
  )
})

test('table: only selected visible values reach copy and follow-up, in display order', () => {
  const data = displayData(item, state)
  const rows = visibleRows(data, '2', { column: 1, direction: -1 })
  const subset = selectedData({ labels: data.labels, rows }, new Set([0, 1, 2]), new Set([1]))
  assert.equal(spreadsheet(subset, '\t'), '耗时\r\n1,234.50\r\n2')
  const prompt = followUp(subset, '求平均值')
  assert.ok(prompt.startsWith('求平均值\n'))
  assert.deepEqual(JSON.parse(prompt.split('\n').at(-1)), { columns: ['耗时'], rows: [['1,234.50'], ['2']] })
  assert.equal(selectedData({ labels: data.labels, rows }, new Set([1]), new Set()).rows.length, 0)
  assert.equal(selectedData(data, new Set(), new Set()).rows.length, 4)
})

test('table: CSV quotes separators, newlines and double quotes, blocking header and cell formulas', () => {
  const data = { labels: ['=1+1', '金额'], rows: [{ id: 0, cells: ['第一行,\n"内容"', '-3.50'] }] }
  assert.equal(spreadsheet(data, ','), `"'=1+1","金额"\r\n"第一行,\n""内容""","-3.50"`)
  for (const danger of [' =x', '\uFEFF@x', '\t+CMD', '\r-1+1', '＋SUM(A1)', '-2+3']) {
    const sample = { labels: ['X'], rows: [{ id: 0, cells: [danger] }] }
    for (const separator of [',', '\t']) assert.ok(spreadsheet(sample, separator).includes(`'${danger}`))
  }
})

test('table: chart selection preserves row order, scales numeric series and never invents data', () => {
  const data = displayData(item, state)
  assert.equal(tableChart(data).chart, undefined)
  const subset = selectedData(data, new Set([0, 2]), new Set())
  const { chart } = tableChart(subset)
  assert.deepEqual(chart.labels, ['甲', '丙'])
  assert.deepEqual(chart.series, [{ name: '耗时', values: [2, 1234.5] }])
  const numericOnly = tableChart(selectedData(subset, new Set(), new Set([1])))
  assert.deepEqual(numericOnly.chart.labels, ['第 1 行', '第 3 行'])
  assert.match(tableChart({ labels: ['X'], rows: Array(61).fill({ id: 0, cells: ['1'] }) }).note, /60 行/)
  assert.match(
    tableChart({ labels: Array(6).fill('X'), rows: [{ id: 0, cells: Array(6).fill('1') }] }).note,
    /5 个数字列/,
  )
})

test('chart: opens as a chart, data view uses the original precision and labels for every series', () => {
  const item = {
    type: 'chart',
    kind: 'line',
    unit: 'ms',
    labels: ['甲', '乙'],
    series: [
      { name: '前', values: [1.12345, 2] },
      { name: '后', values: [4, 50000] },
    ],
  }
  const html = renderGenUi(JSON.stringify({ components: [item] }))
  assert.ok(html.includes('查看表格'))
  assert.ok(!html.includes('转为图表'))
  assert.equal((html.match(/查看表格/g) ?? []).length, 1)
  const table = chartTable(item)
  assert.deepEqual(table.columns, ['标签', '前', '后'])
  assert.deepEqual(table.rows, [
    ['甲', '1.12345', '4'],
    ['乙', '2', '50000'],
  ])
  assert.equal(table.caption, '单位：ms')
})
