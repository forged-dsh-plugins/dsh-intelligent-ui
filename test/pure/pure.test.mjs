import test from 'node:test'
import assert from 'node:assert/strict'
import {
  activeToolId,
  compactDiff,
  diffLines,
  diffStats,
  hardenBreaks,
  interpolate,
  parseGenUi,
  scanFences,
  setToolRunning,
  splitFences,
  subscribeActiveTool,
} from './out/pure.mjs'

test('diff: identical text is all context', () => {
  const lines = diffLines('a\nb', 'a\nb')
  assert.deepEqual(lines.map(line => line.kind), ['context', 'context'])
})

test('diff: one changed line is one remove plus one add', () => {
  const lines = diffLines('a\nb\nc', 'a\nB\nc')
  assert.deepEqual(lines.map(line => line.kind), ['context', 'remove', 'add', 'context'])
  assert.deepEqual(diffStats(lines), { added: 1, removed: 1 })
})

test('diff: insertion keeps the surrounding context', () => {
  const lines = diffLines('a\nc', 'a\nb\nc')
  assert.deepEqual(lines.map(line => line.kind), ['context', 'add', 'context'])
})

test('diff: oversized input degrades to whole-block replacement', () => {
  const big = Array.from({ length: 401 }, (_, index) => `line ${index}`).join('\n')
  const lines = diffLines(big, 'short')
  assert.equal(lines.filter(line => line.kind === 'remove').length, 401)
  assert.equal(lines.filter(line => line.kind === 'add').length, 1)
})

test('diff: compactDiff collapses long unchanged runs', () => {
  const before = ['1', '2', '3', '4', '5', '6', '7', '8'].join('\n')
  const after = ['1', '2', '3', '4', '5', '6', 'X', '8'].join('\n')
  const compacted = compactDiff(diffLines(before, after), 1)
  assert.ok(compacted.some(line => line.kind === 'gap'))
})

test('fences: extracts language and body', () => {
  const text = 'hi\n```drawio\n<mxGraphModel />\n```\nbye'
  const [fence] = scanFences(text)
  assert.equal(fence.lang, 'drawio')
  assert.equal(fence.code.trim(), '<mxGraphModel />')
  assert.equal(fence.closed, true)
})

test('fences: unclosed fence is reported as open', () => {
  const [fence] = scanFences('```mermaid\nflowchart LR')
  assert.equal(fence.closed, false)
})

test('fences: tilde fences work', () => {
  const [fence] = scanFences('~~~genui\n{}\n~~~')
  assert.equal(fence.lang, 'genui')
})

test('fences: hardenBreaks turns soft breaks into paragraphs', () => {
  const joined = '装好了。\n看脚本要不要改:\n基建三件套'
  assert.equal(hardenBreaks(joined), '装好了。\n\n看脚本要不要改:\n\n基建三件套')
})

test('fences: hardenBreaks keeps tables, lists and quotes tight', () => {
  const table = '| a | b |\n|---|---|\n| 1 | 2 |'
  assert.equal(hardenBreaks(table), table)
  const list = '- 第一项\n- 第二项'
  assert.equal(hardenBreaks(list), list)
  const quote = '> 引用行\n> 另一行'
  assert.equal(hardenBreaks(quote), quote)
})

test('fences: hardenBreaks keeps existing blank lines and structure', () => {
  const spaced = '第一段\n\n第二段'
  assert.equal(hardenBreaks(spaced), spaced)
})

test('fences: split keeps prose and lifts only requested languages', () => {
  const text = 'before\n```mermaid\nA-->B\n```\nafter\n```js\nconsole.log(1)\n```'
  const parts = splitFences(text, ['mermaid'])
  assert.deepEqual(parts.map(part => part.kind), ['markdown', 'fence', 'markdown'])
  assert.ok(parts[0].text.includes('before'))
  assert.ok(parts[2].text.includes('```js'))
})

test('fences: no fence means one markdown segment without scanning', () => {
  const parts = splitFences('just prose', ['mermaid'])
  assert.equal(parts.length, 1)
  assert.equal(parts[0].kind, 'markdown')
})

test('schema: parses components, state defaults and unknown types', () => {
  const result = parseGenUi(JSON.stringify({
    state: { budget: 50 },
    components: [
      { type: 'stat', label: 'x', value: '{{budget}}' },
      { type: 'slider', label: 'b', stateKey: 'budget', min: 10, max: 100 },
      { type: 'mythical' },
    ],
  }))
  assert.equal(result.ok, true)
  assert.equal(result.block.components.length, 2)
  assert.deepEqual(result.block.unknown, ['mythical'])
  assert.equal(result.block.state.budget, 50)
})

test('schema: rejects non-object roots with a message', () => {
  const result = parseGenUi('"just a string"')
  assert.equal(result.ok, false)
  assert.ok(result.error.length > 0)
})

test('schema: table options default to sortable and no search', () => {
  const result = parseGenUi(JSON.stringify({ components: [{ type: 'table', columns: ['a'], rows: [['1']] }] }))
  assert.equal(result.ok, true)
  const table = result.block.components[0]
  assert.equal(table.sortable, true)
  assert.equal(table.search, false)
})

test('schema: plan keeps goal, phases and nested tasks', () => {
  const result = parseGenUi(JSON.stringify({
    components: [{
      type: 'plan',
      title: '大计划',
      goal: '通过全部用例',
      deadline: '10 月 20 日',
      items: [
        {
          label: '阶段一',
          state: 'done',
          time: '3 天',
          output: '内核合入',
          note: '无阻塞',
          owner: '渲染组',
          tasks: [{ text: '结构', state: 'done' }, '帧同步'],
        },
        { label: '阶段二', state: 'current' },
        { label: '' },
      ],
    }],
  }))
  assert.equal(result.ok, true)
  const plan = result.block.components[0]
  assert.equal(plan.type, 'plan')
  assert.equal(plan.goal, '通过全部用例')
  assert.equal(plan.deadline, '10 月 20 日')
  assert.equal(plan.items.length, 2)
  assert.equal(plan.items[0].state, 'done')
  assert.equal(plan.items[0].time, '3 天')
  assert.equal(plan.items[0].output, '内核合入')
  assert.equal(plan.items[0].owner, '渲染组')
  assert.deepEqual(plan.items[0].tasks, [{ text: '结构', state: 'done' }, { text: '帧同步', state: 'todo' }])
  assert.equal(plan.items[1].state, 'current')
  assert.equal(plan.items[1].tasks, undefined)
})

test('schema: plan without items is dropped', () => {
  const result = parseGenUi(JSON.stringify({ components: [{ type: 'plan', title: '空计划', items: 'nope' }] }))
  assert.equal(result.ok, true)
  assert.equal(result.block.components.length, 0)
})

test('schema: progress clamps to its range and defaults the maximum', () => {
  const result = parseGenUi(JSON.stringify({
    components: [
      { type: 'progress', label: 'a', value: 12 },
      { type: 'progress', label: 'b', value: 99, max: 10, tone: 'success' },
      { type: 'progress', label: 'c', value: -3, max: 8 },
      { type: 'progress', value: 5 },
      { type: 'progress', label: 'd', value: 'x' },
    ],
  }))
  assert.equal(result.ok, true)
  const bars = result.block.components
  assert.equal(bars.length, 3)
  assert.equal(bars[0].max, 100)
  assert.equal(bars[0].value, 12)
  assert.equal(bars[1].value, 10)
  assert.equal(bars[1].tone, 'success')
  assert.equal(bars[2].value, 0)
})

test('schema: tags accept strings and objects with tones', () => {
  const result = parseGenUi(JSON.stringify({
    components: [{
      type: 'tags',
      title: '状态',
      items: ['纯文本', { label: '成功', tone: 'success' }, { value: '按值', tone: 'nonsense' }, { tone: 'info' }],
    }],
  }))
  assert.equal(result.ok, true)
  const tags = result.block.components[0]
  assert.equal(tags.items.length, 3)
  assert.deepEqual(tags.items[0], { label: '纯文本', tone: 'neutral' })
  assert.deepEqual(tags.items[1], { label: '成功', tone: 'success' })
  assert.deepEqual(tags.items[2], { label: '按值', tone: 'neutral' })
})

test('schema: kv drops incomplete pairs', () => {
  const result = parseGenUi(JSON.stringify({
    components: [{ type: 'kv', items: [{ key: 'a', value: '1' }, { key: 'b' }, { value: '2' }, { key: 'c', value: '3' }] }],
  }))
  assert.equal(result.ok, true)
  assert.deepEqual(result.block.components[0].items, [{ key: 'a', value: '1' }, { key: 'c', value: '3' }])
})

test('schema: stat keeps a numeric sparkline and drops unusable ones', () => {
  const result = parseGenUi(JSON.stringify({
    components: [
      { type: 'stat', label: 'a', value: '1', spark: [1, 2, 3] },
      { type: 'stat', label: 'b', value: '2', spark: [5] },
      { type: 'stat', label: 'c', value: '3', spark: ['x', 2, 4] },
      { type: 'stat', label: 'd', value: '4', spark: 'nope' },
    ],
  }))
  assert.equal(result.ok, true)
  const [a, b, c, d] = result.block.components
  assert.deepEqual(a.spark, [1, 2, 3])
  assert.equal(b.spark, undefined)
  assert.deepEqual(c.spark, [0, 2, 4])
  assert.equal(d.spark, undefined)
})

test('schema: steps default to todo and keep notes', () => {
  const result = parseGenUi(JSON.stringify({
    components: [{
      type: 'steps',
      title: '流水线',
      items: [
        { label: '拉取', state: 'done' },
        { label: '编译', state: 'weird', note: '42s' },
        { title: '测试', state: 'current' },
        { state: 'done' },
        'plain',
      ],
    }],
  }))
  assert.equal(result.ok, true)
  const steps = result.block.components[0]
  assert.equal(steps.items.length, 3)
  assert.deepEqual(steps.items[0], { label: '拉取', state: 'done' })
  assert.deepEqual(steps.items[1], { label: '编译', state: 'todo', note: '42s' })
  assert.deepEqual(steps.items[2], { label: '测试', state: 'current' })
})

test('schema: divider keeps its label and needs nothing else', () => {
  const result = parseGenUi(JSON.stringify({ components: [{ type: 'divider' }, { type: 'divider', label: '明细' }] }))
  assert.equal(result.ok, true)
  assert.equal(result.block.components.length, 2)
  assert.equal(result.block.components[0].label, undefined)
  assert.equal(result.block.components[1].label, '明细')
})

test('schema: list keeps states, notes and bare strings', () => {
  const result = parseGenUi(JSON.stringify({
    components: [{
      type: 'list',
      title: '环境检查',
      items: [
        'node 二十以上',
        { text: '端口占用', state: 'error', note: '11452' },
        { text: '插件包', state: 'done' },
        { text: '证书', state: 'weird' },
        { state: 'done' },
      ],
    }],
  }))
  assert.equal(result.ok, true)
  const list = result.block.components[0]
  assert.equal(list.items.length, 4)
  assert.deepEqual(list.items[0], { text: 'node 二十以上', state: 'none' })
  assert.deepEqual(list.items[1], { text: '端口占用', state: 'error', note: '11452' })
  assert.deepEqual(list.items[2], { text: '插件包', state: 'done' })
  assert.deepEqual(list.items[3], { text: '证书', state: 'todo' })
})

test('schema: table cells accept text plus tone', () => {
  const result = parseGenUi(JSON.stringify({
    components: [{
      type: 'table',
      columns: ['批次', '数量', '状态'],
      rows: [
        ['批 1', 12, { text: '已收工', tone: 'success' }],
        ['批 2', '18', { text: '失败', tone: 'nonsense' }],
      ],
    }],
  }))
  assert.equal(result.ok, true)
  const table = result.block.components[0]
  assert.equal(table.rows[0][0], '批 1')
  assert.equal(table.rows[0][1], '12')
  assert.deepEqual(table.rows[0][2], { text: '已收工', tone: 'success' })
  assert.equal(table.rows[1][2], '失败')
})

test('schema: chart keeps donut and value toggles', () => {
  const result = parseGenUi(JSON.stringify({
    components: [
      { type: 'chart', kind: 'pie', donut: true, labels: ['a'], series: [{ name: 's', values: [1] }] },
      { type: 'chart', kind: 'bar', values: true, labels: ['a'], series: [{ name: 's', values: [1] }] },
      { type: 'chart', kind: 'line', labels: ['a'], series: [{ name: 's', values: [1] }] },
    ],
  }))
  assert.equal(result.ok, true)
  const [pie, bar, line] = result.block.components
  assert.equal(pie.donut, true)
  assert.equal(bar.values, true)
  assert.equal(line.donut, false)
  assert.equal(line.values, false)
})

test('schema: markdown keeps text and variant, drops empty', () => {
  const result = parseGenUi(JSON.stringify({
    components: [
      { type: 'markdown', text: '**手搓** 的是编译器主体。', variant: 'compact' },
      { type: 'markdown', text: '正文块' },
      { type: 'markdown', text: '' },
    ],
  }))
  assert.equal(result.ok, true)
  const [compact, normal, dropped] = result.block.components
  assert.equal(compact.type, 'markdown')
  assert.equal(compact.variant, 'compact')
  assert.equal(normal.variant, 'normal')
  assert.equal(dropped, undefined)
})

test('schema: code keeps lines, marks, notes and clamps them', () => {
  const result = parseGenUi(JSON.stringify({
    components: [{
      type: 'code',
      language: 'c',
      filename: 'a.cpp',
      lines: ['int main() {', '  return 0;', '}'],
      highlight: [2, 2, 99, 1],
      annotations: [
        { line: 2, text: '先验边界，再读' },
        { line: 99, text: '越界旁注被丢' },
        { line: 1, text: '' },
      ],
    }],
  }))
  assert.equal(result.ok, true)
  const code = result.block.components[0]
  assert.equal(code.lines.length, 3)
  assert.deepEqual(code.highlight, [2, 1])
  assert.deepEqual(code.annotations, [{ line: 2, text: '先验边界，再读' }])
  assert.equal(code.lineNumbers, true)
  assert.equal(code.wrap, false)
  assert.equal(code.copy, true)
})

test('schema: code clips at 300 lines and reports the original length', () => {
  const lines = Array.from({ length: 305 }, (_, index) => `line ${index}`)
  const result = parseGenUi(JSON.stringify({ components: [{ type: 'code', lines }] }))
  assert.equal(result.ok, true)
  const code = result.block.components[0]
  assert.equal(code.lines.length, 300)
  assert.equal(code.truncatedFrom, 305)
})

test('schema: tree keeps hierarchy, states, safe links only', () => {
  const result = parseGenUi(JSON.stringify({
    components: [{
      type: 'tree',
      nodes: [
        {
          label: 'soc',
          note: 'simple-bus',
          state: 'current',
          children: [
            { label: 'uart@1000', badge: 'M1', href: 'https://example.com/dts' },
            { label: 'bad', href: 'javascript:alert(1)' },
          ],
        },
      ],
    }],
  }))
  assert.equal(result.ok, true)
  const tree = result.block.components[0]
  assert.equal(tree.nodes[0].state, 'current')
  const [uart, bad] = tree.nodes[0].children
  assert.equal(uart.href, 'https://example.com/dts')
  assert.equal(bad.href, undefined)
  assert.equal(bad.label, 'bad')
  assert.equal(tree.defaultOpenDepth, 2)
  assert.equal(tree.mono, true)
})

test('schema: table rich columns and cells survive, hostile widths do not', () => {
  const result = parseGenUi(JSON.stringify({
    components: [{
      type: 'table',
      caption: '部件清单',
      columns: [
        { label: '部件', width: '28%', mono: true },
        { label: '链接', align: 'right' },
        { label: '坏列', width: 'url(evil)' },
      ],
      rows: [[
        { text: 'file_reader.cpp', code: true },
        { text: '说明', href: '/docs/x', code: true },
        'plain',
      ]],
    }],
  }))
  assert.equal(result.ok, true)
  const table = result.block.components[0]
  assert.equal(table.caption, '部件清单')
  const [part, link, plain] = table.columns
  assert.deepEqual(part, { label: '部件', width: '28%', mono: true })
  assert.equal(link.align, 'right')
  assert.equal(plain.width, undefined)
  assert.equal(table.rows[0][0].code, true)
  assert.equal(table.rows[0][1].href, '/docs/x')
  assert.equal(table.rows[0][2], 'plain')
})

test('schema: layout containers nest and empty ones drop out', () => {
  const result = parseGenUi(JSON.stringify({
    components: [
      { type: 'row', gap: 's', components: [
        { type: 'stat', label: 'a', value: '1' },
        { type: 'grid', columns: 3, components: [{ type: 'stat', label: 'b', value: '2' }] },
      ] },
      { type: 'section', title: '分节', description: '一句话', components: [
        { type: 'markdown', text: '正文' },
      ] },
      { type: 'row', components: [] },
      { type: 'section', title: '', components: [{ type: 'stat', label: 'x', value: '1' }] },
    ],
  }))
  assert.equal(result.ok, true)
  const [row, section] = result.block.components
  assert.equal(row.type, 'row')
  assert.equal(row.gap, 's')
  assert.equal(row.wrap, true)
  const [stat, grid] = row.components
  assert.equal(stat.type, 'stat')
  assert.equal(grid.type, 'grid')
  assert.equal(grid.columns, 3)
  assert.equal(section.title, '分节')
  assert.equal(section.components[0].type, 'markdown')
  assert.equal(result.block.components.length, 2)
})

test('schema: containers nested past the limit keep their children inline', () => {
  // row > section > row > grid: the grid shell sits at depth 3 and falls off,
  // but its stat is lifted into the inner row instead of vanishing with it.
  const inner = { type: 'grid', components: [{ type: 'stat', label: 'deep', value: '1' }] }
  const result = parseGenUi(JSON.stringify({
    components: [{ type: 'row', components: [{ type: 'section', title: 'a', components: [
      { type: 'row', components: [inner] },
    ] }] }],
  }))
  assert.equal(result.ok, true)
  const [row] = result.block.components
  const [section] = row.components
  const [innerRow] = section.components
  assert.equal(innerRow.type, 'row')
  assert.equal(innerRow.components.length, 1)
  assert.equal(innerRow.components[0].type, 'stat')
  assert.ok(result.block.limits.some(item => item.includes('平铺')))
})

test('schema: component budget is 50 including nested children', () => {
  const stat = { type: 'stat', label: 's', value: '1' }
  const result = parseGenUi(JSON.stringify({
    components: [{ type: 'row', components: Array.from({ length: 60 }, () => stat) }],
  }))
  assert.equal(result.ok, true)
  const [row] = result.block.components
  assert.equal(row.components.length, 49)
  assert.ok(result.block.limits.some(item => item.includes('50')))
})

test('schema: controls inside containers get their state seeded', () => {
  const result = parseGenUi(JSON.stringify({
    components: [{ type: 'row', components: [
      { type: 'select', label: '环境', stateKey: 'env', options: [{ value: 'staging' }, { value: 'prod' }] },
      { type: 'checkbox', label: '详细', stateKey: 'verbose' },
    ] }],
  }))
  assert.equal(result.ok, true)
  assert.equal(result.block.state.env, 'staging')
  assert.equal(result.block.state.verbose, false)
})

test('schema: plan items accept the next state', () => {
  const result = parseGenUi(JSON.stringify({
    components: [{ type: 'plan', items: [
      { label: 'M0', state: 'done' },
      { label: 'M1', state: 'next' },
      { label: 'M2' },
    ] }],
  }))
  assert.equal(result.ok, true)
  const plan = result.block.components[0]
  assert.equal(plan.items[0].state, 'done')
  assert.equal(plan.items[1].state, 'next')
  assert.equal(plan.items[2].state, 'todo')
})

test('schema: tabs keep panels, clamp the default, drop single panels', () => {
  const result = parseGenUi(JSON.stringify({
    components: [
      { type: 'tabs', defaultTab: 9, items: [
        { label: '范围', components: [{ type: 'markdown', text: 'a' }] },
        { label: '路线', components: [{ type: 'markdown', text: 'b' }] },
        { label: '空页', components: [] },
      ] },
      { type: 'tabs', items: [{ label: '只有一页', components: [{ type: 'markdown', text: 'c' }] }] },
    ],
  }))
  assert.equal(result.ok, true)
  const [tabs] = result.block.components
  assert.equal(tabs.items.length, 2)
  assert.equal(tabs.defaultTab, 1)
  assert.equal(tabs.items[1].components[0].text, 'b')
  assert.equal(result.block.components.length, 1)
})

test('schema: accordion keeps open flags and defaults to multiple', () => {
  const result = parseGenUi(JSON.stringify({
    components: [{ type: 'accordion', items: [
      { label: 'a', open: true, components: [{ type: 'markdown', text: 'a' }] },
      { label: 'b', components: [{ type: 'markdown', text: 'b' }] },
    ] }],
  }))
  assert.equal(result.ok, true)
  const accordion = result.block.components[0]
  assert.equal(accordion.multiple, true)
  assert.equal(accordion.items[0].open, true)
  assert.equal(accordion.items[1].open, false)
})

test('schema: terminal keeps kinds and falls back to out', () => {
  const result = parseGenUi(JSON.stringify({
    components: [{ type: 'terminal', lines: [
      { kind: 'cmd', text: 'dtc -I dts -O dtb board.dts' },
      { kind: 'out', text: 'written 576 bytes' },
      { kind: 'err', text: 'board.dts:12: syntax error' },
      { kind: 'note', text: '先修语法错' },
      { kind: 'weird', text: '归到 out' },
      { text: '没有 kind 也是 out' },
    ] }],
  }))
  assert.equal(result.ok, true)
  const terminal = result.block.components[0]
  assert.equal(terminal.prompt, '$')
  assert.equal(terminal.lines.length, 6)
  assert.deepEqual(
    terminal.lines.map(line => line.kind),
    ['cmd', 'out', 'err', 'note', 'out', 'out'],
  )
  assert.equal(terminal.copy, true)
})

test('schema: terminal without lines is dropped', () => {
  const result = parseGenUi(JSON.stringify({ components: [{ type: 'terminal', lines: [] }] }))
  assert.equal(result.ok, true)
  assert.equal(result.block.components.length, 0)
})

test('schema: diagram needs mermaid source and caps at three per card', () => {
  const diagram = { type: 'diagram', source: 'flowchart LR\n  a-->b' }
  const result = parseGenUi(JSON.stringify({ components: [diagram, diagram, diagram, diagram] }))
  assert.equal(result.ok, true)
  assert.equal(result.block.components.length, 3)
  assert.ok(result.block.limits.some(item => item.includes('3 张图')))
  const bad = parseGenUi(JSON.stringify({
    components: [
      { type: 'diagram', format: 'graphviz', source: 'digraph {}' },
      { type: 'diagram', source: '' },
    ],
  }))
  assert.equal(bad.ok, true)
  assert.equal(bad.block.components.length, 0)
})

test('schema: diff keeps hunks, maps context, clips at 300 lines', () => {
  const result = parseGenUi(JSON.stringify({
    components: [{ type: 'diff', filename: 'reader.c', hunks: [
      {
        header: '@@ -1,3 +1,3 @@',
        lines: [
          { kind: 'ctx', text: 'int main() {' },
          { kind: 'del', text: '  return 1;' },
          { kind: 'add', text: '  return 0;' },
          { kind: 'context', text: '}' },
          { kind: 'nonsense', text: '被丢' },
        ],
      },
    ] }],
  }))
  assert.equal(result.ok, true)
  const diff = result.block.components[0]
  assert.equal(diff.filename, 'reader.c')
  assert.equal(diff.hunks[0].lines.length, 4)
  assert.deepEqual(
    diff.hunks[0].lines.map(line => line.kind),
    ['ctx', 'del', 'add', 'ctx'],
  )
  const big = Array.from({ length: 305 }, () => ({ kind: 'ctx', text: 'x' }))
  const clipped = parseGenUi(JSON.stringify({
    components: [{ type: 'diff', hunks: [{ header: '@@ -1 +1 @@', lines: big }] }],
  }))
  const bigDiff = clipped.block.components[0]
  assert.equal(bigDiff.hunks[0].lines.length, 300)
  assert.equal(bigDiff.truncatedFrom, 305)
})

test('schema: range-map detects overlaps and drops broken segments', () => {
  const result = parseGenUi(JSON.stringify({
    components: [{ type: 'range-map', total: 576, segments: [
      { offset: 0, length: 40, label: 'header' },
      { offset: 40, length: 16, label: 'mem rsv' },
      { offset: 48, length: 8, label: '重叠段' },
      { offset: -4, length: 10, label: '负 offset 被丢' },
      { offset: 100, length: 0, label: '零长被丢' },
    ] }],
  }))
  assert.equal(result.ok, true)
  const map = result.block.components[0]
  assert.equal(map.segments.length, 3)
  assert.equal(map.overlapError.includes('重叠'), true)
  assert.equal(map.unit, 'byte')
})

test('schema: range-map rejects missing totals', () => {
  const result = parseGenUi(JSON.stringify({
    components: [{ type: 'range-map', segments: [{ offset: 0, length: 1, label: 'x' }] }],
  }))
  assert.equal(result.ok, true)
  assert.equal(result.block.components.length, 0)
})

test('schema: flow keeps layers, states and edge kinds', () => {
  const result = parseGenUi(JSON.stringify({
    components: [{ type: 'flow', direction: 'TB', layers: [
      [{ id: 'm0', label: 'M0 环境', state: 'done' }],
      [{ id: 'm1', label: 'M1 reader', state: 'next' }, { id: 'm3', label: 'M3 writer', badge: 'P1' }],
    ], edges: [
      { from: 'm0', to: 'm1', label: '先读' },
      { from: 'm0', to: 'm3', kind: 'dashed' },
    ] }],
  }))
  assert.equal(result.ok, true)
  const flow = result.block.components[0]
  assert.equal(flow.direction, 'TB')
  assert.equal(flow.structureError, undefined)
  assert.equal(flow.layers[1][0].state, 'next')
  assert.equal(flow.edges[0].label, '先读')
  assert.equal(flow.edges[1].kind, 'dashed')
  assert.equal(flow.edges[0].kind, 'solid')
})

test('schema: flow flags duplicate ids, dangling edges and empty layers', () => {
  const result = parseGenUi(JSON.stringify({
    components: [{ type: 'flow', layers: [
      [{ id: 'a', label: 'A' }, { id: 'a', label: '又是 A' }],
      [],
      [{ id: 'b', label: 'B' }],
    ], edges: [
      { from: 'a', to: 'ghost' },
      { from: 'a', to: 'b' },
    ] }],
  }))
  assert.equal(result.ok, true)
  const flow = result.block.components[0]
  assert.ok(flow.structureError.includes('重复'))
  assert.equal(flow.layers[0].length, 1)
  assert.equal(flow.edges.length, 1)
  assert.equal(flow.edges[0].to, 'b')
})

test('schema: image accepts only safe sources', () => {
  const result = parseGenUi(JSON.stringify({
    components: [
      { type: 'image', src: 'https://example.com/a.png', alt: '架构图', caption: '一层' },
      { type: 'image', src: '/static/b.png', alt: '站内' },
      { type: 'image', src: 'data:image/png;base64,xxx', alt: 'data 被拒' },
      { type: 'image', src: 'javascript:alert(1)', alt: 'js 被拒' },
    ],
  }))
  assert.equal(result.ok, true)
  const [remote, local, dataUri, jsUri] = result.block.components
  assert.equal(remote.caption, '一层')
  assert.equal(local.src, '/static/b.png')
  assert.equal(dataUri, undefined)
  assert.equal(jsUri, undefined)
})

test('schema: quote keeps text, source and safe links', () => {
  const result = parseGenUi(JSON.stringify({
    components: [
      { type: 'quote', text: '先验边界，再读。', source: 'file_reader.cpp 注释', href: '/blob/x#L12' },
      { type: 'quote', text: '没有链接的', href: 'javascript:alert(1)' },
      { type: 'quote', text: '' },
    ],
  }))
  assert.equal(result.ok, true)
  const [withLink, withoutLink, empty] = result.block.components
  assert.equal(withLink.href, '/blob/x#L12')
  assert.equal(withoutLink.href, undefined)
  assert.equal(empty, undefined)
})

test('schema: math keeps tex and defaults to display mode', () => {
  const result = parseGenUi(JSON.stringify({
    components: [
      { type: 'math', tex: 'E = mc^2' },
      { type: 'math', tex: 'a+b', display: false },
      { type: 'math', tex: '' },
    ],
  }))
  assert.equal(result.ok, true)
  const [display, inline, empty] = result.block.components
  assert.equal(display.display, true)
  assert.equal(inline.display, false)
  assert.equal(empty, undefined)
})

test('schema: preview keeps source, clamps height, defaults interactive', () => {
  const result = parseGenUi(JSON.stringify({
    components: [
      { type: 'preview', source: '<div style="color:red">hi</div>' },
      { type: 'preview', source: '<b>大</b>', height: 5000 },
      { type: 'preview', source: '<i>小</i>', height: 10, interactive: false },
      { type: 'preview', html: '<u>html 别名</u>' },
      { type: 'preview', source: '' },
    ],
  }))
  assert.equal(result.ok, true)
  const [live, tall, small, aliased] = result.block.components
  assert.equal(live.height, 240)
  assert.equal(live.interactive, true)
  assert.equal(live.clampedHeight, undefined)
  assert.equal(tall.height, 800)
  assert.equal(tall.clampedHeight.from, 5000)
  assert.equal(small.height, 80)
  assert.equal(small.interactive, false)
  assert.equal(aliased.source, '<u>html 别名</u>')
  assert.equal(result.block.components.length, 4)
})

test('active tool: the newest running card owns the open slot', () => {
  setToolRunning('a', true)
  assert.equal(activeToolId(), 'a')
  setToolRunning('b', true)
  assert.equal(activeToolId(), 'b')
  // Restarting an id moves it back to the front of the queue.
  setToolRunning('a', true)
  assert.equal(activeToolId(), 'a')
  setToolRunning('a', false)
  setToolRunning('b', false)
  assert.equal(activeToolId(), null)
})

test('active tool: settling the live card hands the slot to the one before it', () => {
  setToolRunning('a', true)
  setToolRunning('b', true)
  setToolRunning('b', false)
  assert.equal(activeToolId(), 'a')
  setToolRunning('a', false)
  assert.equal(activeToolId(), null)
})

test('active tool: unknown ids and repeated settles change nothing', () => {
  const seen = []
  const off = subscribeActiveTool(() => seen.push(activeToolId()))
  setToolRunning('a', true)
  const afterStart = seen.length
  setToolRunning('ghost', false)
  setToolRunning('a', false)
  setToolRunning('a', false)
  assert.equal(seen.length, afterStart + 1)
  off()
  setToolRunning('b', true)
  assert.equal(seen.length, afterStart + 1)
  setToolRunning('b', false)
  assert.equal(activeToolId(), null)
})

test('interpolate: replaces keys and renders booleans as 开/关', () => {
  assert.equal(interpolate('{{a}} / {{b}} / {{c}}', { a: 'x', b: 3, c: true }), 'x / 3 / 开')
  assert.equal(interpolate('{{missing}}', {}), '{{missing}}')
})
