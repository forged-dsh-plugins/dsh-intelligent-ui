import assert from 'node:assert/strict'
import test from 'node:test'
import { renderFileTool, renderGenUi } from './out/view.mjs'

const bigWrite = Array.from({ length: 40 }, (_, index) => `line ${index + 1}`).join('\n')

test('view: a settled write collapses to its header', () => {
  const html = renderFileTool({ toolName: 'write', phase: 'result', path: '/tmp/demo.ts', content: bigWrite })
  assert.ok(html.includes('已完成'), 'status missing')
  assert.ok(html.includes('+40'), 'diff stats missing')
  assert.ok(html.includes('展开全部 40 行'), 'expand control missing')
  assert.ok(!html.includes('dsh-genui-diff-line'), 'collapsed card still renders diff rows')
  assert.ok(!html.includes('dsh-genui-diff-expanded'), 'collapsed card still carries the expanded class')
})

test('view: a settled edit collapses too', () => {
  const html = renderFileTool({
    toolName: 'edit',
    phase: 'result',
    path: '/tmp/demo.ts',
    oldString: 'alpha\nbeta\ngamma',
    newString: 'alpha\nbeta two\ngamma',
  })
  assert.ok(html.includes('已完成'))
  assert.ok(!html.includes('dsh-genui-diff-line'), 'collapsed edit still renders diff rows')
  assert.ok(html.includes('展开改动'), 'short diff should offer a plain expand control')
})

test('view: a failed edit keeps the error state without rows', () => {
  const html = renderFileTool({
    toolName: 'edit',
    phase: 'result',
    path: '/tmp/demo.ts',
    oldString: 'one',
    newString: 'two',
    isError: true,
  })
  assert.ok(html.includes('失败'))
  assert.ok(html.includes('dsh-genui-filetool-status-error'))
  assert.ok(!html.includes('dsh-genui-diff-line'))
})

test('view: the running write stays open and follows the tail', () => {
  const html = renderFileTool({ toolName: 'write', phase: 'start', path: '/tmp/demo.ts', content: bigWrite })
  assert.ok(html.includes('执行中'), 'running status missing')
  assert.ok(html.includes('dsh-genui-diff-running'), 'running card is not marked')
  assert.ok(html.includes('dsh-genui-diff-line'), 'running card does not render its rows')
  assert.ok(html.includes('收起改动'), 'running card should offer a collapse control')
})

const card = (components) => renderGenUi(JSON.stringify({ components }))

test('genui view: composition card renders row, code lines, tree and rich table', () => {
  const html = card([
    { type: 'markdown', text: '**手搓**的是编译器主体' },
    { type: 'row', components: [
      { type: 'stat', label: '已实现', value: '1' },
      { type: 'stat', label: '下一块', value: 'reader' },
    ] },
    { type: 'code', language: 'c', filename: 'reader.c', lines: ['int x;', 'return 0;'], highlight: [2], annotations: [{ line: 2, text: '先验边界' }] },
    { type: 'tree', nodes: [{ label: 'soc', state: 'current', children: [{ label: 'uart@1000', badge: 'M1' }] }] },
    { type: 'table', columns: [{ label: '部件', mono: true }, '状态'], rows: [
      [{ text: 'reader.c', code: true }, { text: '进行中', tone: 'info' }],
    ] },
    { type: 'tabs', items: [
      { label: '甲', components: [{ type: 'kv', items: [{ key: 'k', value: 'v' }] }] },
      { label: '乙', components: [{ type: 'list', items: ['a'] }] },
    ] },
  ])
  assert.ok(html.includes('stub-markdown'), 'markdown did not reach the host renderer')
  assert.ok(html.includes('dsh-genui-row'), 'row container missing')
  assert.ok((html.match(/dsh-genui-stat/g) ?? []).length >= 2, 'stats missing')
  assert.ok(html.includes('dsh-genui-code-ln'), 'code line numbers missing')
  assert.ok(html.includes('data-mark'), 'highlight row missing')
  assert.ok(html.includes('先验边界'), 'code annotation missing')
  assert.ok(html.includes('dsh-genui-tree-dot'), 'tree state dot missing')
  assert.ok(html.includes('dsh-genui-tree-badge'), 'tree badge missing')
  assert.ok(html.includes('dsh-genui-cell-code'), 'table code cell missing')
  assert.ok(html.includes('dsh-genui-cell-tag'), 'table tone chip missing')
  assert.ok(html.includes('dsh-genui-tablist'), 'tablist missing')
  assert.ok(html.includes('hidden'), 'inactive tabpanel not hidden')
})

test('genui view: hostile links stay text, not anchors', () => {
  const html = card([
    { type: 'table', columns: ['链接'], rows: [[{ text: '点我', href: 'javascript:alert(1)' }]] },
    { type: 'tree', nodes: [{ label: 'x', href: 'data:text/html,evil' }] },
  ])
  assert.ok(!html.includes('javascript:alert'), 'javascript href rendered as an anchor')
  assert.ok(!html.includes('<a'), 'unsafe link became an anchor somewhere')
  assert.ok(html.includes('点我'), 'cell text lost')
})

test('genui view: unknown types and clipped containers surface notices', () => {
  const html = card([
    { type: 'hovercraft' },
    { type: 'row', components: [{ type: 'section', title: 'a', components: [
      { type: 'row', components: [{ type: 'grid', components: [{ type: 'stat', label: 'd', value: '1' }] }] },
    ] }] },
  ])
  assert.ok(html.includes('还不支持'), 'unknown type notice missing')
  assert.ok(html.includes('平铺'), 'clip notice missing')
  assert.ok(html.includes('dsh-genui-stat'), 'flattened child should still render')
})

test('genui view: terminal renders kinds and prompt', () => {
  const html = card([{ type: 'terminal', title: '编译', lines: [
    { kind: 'cmd', text: 'dtc board.dts' },
    { kind: 'out', text: '576 bytes' },
    { kind: 'err', text: 'syntax error' },
    { kind: 'note', text: '先修错' },
  ] }])
  assert.ok(html.includes('dsh-genui-terminal-prompt'), 'prompt missing')
  assert.ok(html.includes('dtc board.dts'), 'command text missing')
  assert.ok(html.includes('data-kind="err"'), 'error kind missing')
  assert.ok(html.includes('data-kind="note"'), 'note kind missing')
})

test('genui view: diff renders stats, line numbers and file-card colours', () => {
  const html = card([{ type: 'diff', filename: 'reader.c', hunks: [
    { header: '@@ -10,4 +10,4 @@', lines: [
      { kind: 'ctx', text: 'keep' },
      { kind: 'del', text: 'old' },
      { kind: 'add', text: 'new' },
    ] },
  ] }])
  assert.ok(html.includes('+1'), 'added stat missing')
  assert.ok(html.includes('−1'), 'removed stat missing')
  assert.ok(html.includes('dsh-genui-diff-add'), 'add colour missing')
  assert.ok(html.includes('dsh-genui-diff-remove'), 'remove colour missing')
  assert.ok(html.includes('10'), 'old line number missing')
})

test('genui view: range-map draws segments and flags overruns', () => {
  const html = card([{ type: 'range-map', title: 'DTB', total: 100, segments: [
    { offset: 0, length: 40, label: 'header', tone: 'info' },
    { offset: 60, length: 60, label: 'strings' },
  ] }])
  assert.ok(html.includes('dsh-genui-range-seg'), 'segment bar missing')
  assert.ok(html.includes('data-beyond'), 'overrun flag missing')
  assert.ok(html.includes('越界'), 'overrun label missing')
  const broken = card([{ type: 'range-map', total: 100, segments: [
    { offset: 0, length: 50, label: 'a' },
    { offset: 40, length: 10, label: 'b' },
  ] }])
  assert.ok(broken.includes('重叠'), 'overlap error missing')
  assert.ok(!broken.includes('dsh-genui-range-seg'), 'overlapping data still drawn as a bar')
})

test('genui view: flow draws svg nodes or reports structure errors', () => {
  const html = card([{ type: 'flow', layers: [[{ id: 'a', label: '甲', state: 'done' }], [{ id: 'b', label: '乙' }]], edges: [{ from: 'a', to: 'b' }] }])
  assert.ok(html.includes('dsh-genui-flow-node'), 'flow nodes missing')
  assert.ok(html.includes('dsh-genui-flow-edge'), 'flow edges missing')
  const bad = card([{ type: 'flow', layers: [[{ id: 'a', label: '甲' }]], edges: [{ from: 'a', to: 'ghost' }] }])
  assert.ok(bad.includes('指向不存在的节点'), 'dangling edge not reported')
  assert.ok(!bad.includes('dsh-genui-flow-canvas'), 'bad flow still drawn as a graph')
})

test('genui view: preview ships a sandboxed iframe, source stays inspectable', () => {
  const html = card([{ type: 'preview', title: 'demo', source: '<b>hi</b><script>void 0</script>' }])
  assert.ok(html.includes('sandbox="allow-scripts"'), 'sandbox missing')
  assert.ok(!html.includes('sandbox="allow-scripts allow-same-origin"'), 'same-origin leaked into sandbox')
  assert.ok(html.includes('&lt;b&gt;hi&lt;/b&gt;'), 'srcdoc not escaped')
  const still = card([{ type: 'preview', source: '<b>hi</b>', interactive: false }])
  assert.ok(still.includes('sandbox=""'), 'static preview still allows scripts')
})

test('genui view: math falls back to raw tex before the engine loads', () => {
  const html = card([{ type: 'math', tex: 'E = mc^2' }])
  assert.ok(html.includes('dsh-genui-math-raw'), 'raw tex fallback missing')
  assert.ok(html.includes('E = mc^2'), 'tex text lost')
  assert.ok(!html.includes('katex'), 'SSR should not pretend the engine ran')
})

test('genui view: quote renders text with attribution', () => {
  const html = card([{ type: 'quote', text: '先验边界', source: '注释', href: '/x#L1' }])
  assert.ok(html.includes('dsh-genui-quote'), 'quote block missing')
  assert.ok(html.includes('先验边界'), 'quote text missing')
  assert.ok(html.includes('href="/x#L1"'), 'attribution link missing')
})
