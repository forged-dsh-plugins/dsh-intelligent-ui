/**
 * Smoke test: load the built bundle in Node with stubbed platform modules,
 * run `apply` against a fake client context, then render the registered
 * assistant view with server rendering.
 *
 * This catches the failures a browser would show as a blank chat: a broken
 * envelope, a throw inside the renderer, or a registration that never
 * happens. It does not exercise Mermaid itself (that needs a DOM).
 */
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const source = await readFile(new URL('../dist/client/client.js', import.meta.url), 'utf8')
for (const selector of ['.dsh-genui-card-head', '.dsh-genui-mode-trigger', '.dsh-genui-plan-ring', '.dsh-genui-filetool']) {
  assert.ok(source.includes(selector), `stylesheet missing from the standalone client: ${selector}`)
}

const registrations = []
let registration = null
const context = {
  slots: {
    register(options, component) {
      registration = { options, component }
      registrations.push({ options, component })
      return () => {}
    },
    inject(_owner, install) {
      install()
    },
  },
  effect(create) {
    create()
  },
  sessions: {
    async using(_target, _options, operation) {
      return operation({ binding: { session: { async prompt() {} } } })
    },
  },
}

const stubPrimitives = {
  MarkdownText: props => React.createElement('div', { 'data-stub': 'md' }, props.text),
  DisclosureRow: props => React.createElement('div', { 'data-stub': 'disclosure' }, props.children),
  TextShimmer: props => React.createElement('span', null, props.children),
  IconThinkOutlineRegular: () => React.createElement('span', { 'data-stub': 'icon' }),
  JsonBlock: props => React.createElement('pre', { 'data-stub': 'json' }, JSON.stringify(props.payload)),
}

const registry = new Map()
globalThis.window = {
  __ModuleLoader__: {
    load(entry) {
      registry.set(entry.id, entry.factory)
    },
  },
}

const requireStub = specifier => {
  if (specifier === 'react') return React
  if (specifier === '@deepseek-ai/dsh-client-ui-primitives') return stubPrimitives
  throw new Error(`unexpected require: ${specifier}`)
}

new Function('window', source)(globalThis.window)
const factory = registry.get('dsh-genui')
assert.ok(factory, 'bundle did not register its factory')

const exports = factory(requireStub)
exports.apply(context)
assert.ok(registration, 'apply did not register a slot entry')
assert.equal(registration.options.name, 'conversation.chat.node')
assert.equal(registration.options.key, 'assistant-step')
assert.equal(registration.options.priority, -20)

const blocks = [
  { kind: 'text', text: '先看这张图：' },
  { kind: 'text', text: '```mermaid\nflowchart LR\n  A[开始] --> B[结束]\n```' },
  { kind: 'reasoning', text: '想一下怎么画。' },
  { kind: 'text', text: '```genui\n{"components":[{"type":"stat","label":"延迟","value":"12ms","delta":"-3ms","tone":"down"},{"type":"callout","tone":"info","text":"小提示"}]}\n```' },
  { kind: 'text', text: '```genui\n{"state":{"name":"","kind":"quick"},"components":[{"type":"input","label":"任务名","stateKey":"name","placeholder":"写点什么"},{"type":"radio","label":"优先级","stateKey":"kind","options":[{"value":"quick","label":"马上"},{"value":"later","label":"稍后"}]},{"type":"table","title":"队列","search":true,"columns":["任务","耗时"],"rows":[["甲","3"],["乙","1"]]}]}\n```' },
  { kind: 'text', text: '```genui\n{"components":[{"type":"chart","kind":"bar","title":"日活","labels":["一","二","三"],"series":[{"name":"DAU","values":[12,18,15]}]}]}\n```' },
  { kind: 'text', text: '```genui\n{"components":[{"type":"progress","label":"批次进度","value":3,"max":8,"tone":"success","note":"下一批是执行器最小闭环"},{"type":"tags","title":"状态","items":[{"label":"已收工","tone":"success"},{"label":"进行中","tone":"info"},{"label":"粗排","tone":"neutral"}]},{"type":"kv","title":"元信息","items":[{"key":"分支","value":"main"},{"key":"改动","value":"+412 −87"}]}]}\n```' },
  { kind: 'text', text: '```genui\n{"components":[{"type":"stat","label":"近七次构建","value":"42s","tone":"up","delta":"-6s","spark":[62,58,51,55,47,44,42]},{"type":"steps","title":"流水线","items":[{"label":"拉取","state":"done"},{"label":"编译","state":"done","note":"42s"},{"label":"测试","state":"current"},{"label":"发布","state":"todo"}]}]}\n```' },
  { kind: 'text', text: '```genui\n{"components":[{"type":"divider","label":"明细"},{"type":"list","title":"环境检查","items":["node 二十以上",{"text":"端口占用","state":"error","note":"11452"},{"text":"插件包","state":"done"}]},{"type":"table","columns":["批次","状态"],"rows":[["批 1",{"text":"已收工","tone":"success"}],["批 2",{"text":"失败","tone":"error"}]]},{"type":"chart","kind":"pie","donut":true,"labels":["甲","乙"],"series":[{"name":"占比","values":[3,7]}]},{"type":"chart","kind":"bar","values":true,"labels":["一","二"],"series":[{"name":"数量","values":[3,5]}]}]}\n```' },
  { kind: 'text', text: '```genui\n{"state":{"model":"deepseek","budget":50},"components":[{"type":"select","label":"目标模型","stateKey":"model","options":[{"value":"deepseek","label":"DeepSeek"},{"value":"gpt","label":"GPT"}]},{"type":"slider","label":"预算","stateKey":"budget","min":10,"max":100,"step":10},{"type":"stat","label":"当前","value":"{{model}} / {{budget}}"},{"type":"button","label":"发回对话","text":"按 {{model}}、预算 {{budget}} 继续"}]}\n```' },
]

const props = {
  node: { kind: 'assistant-step', data: { status: 'settled', step: 0, blocks } },
  groupPart: undefined,
  useDisclosure: () => ({ expanded: false, setExpanded() {}, toggle() {} }),
  useGroupAction: () => ({ current: null }),
  t: key => key,
}

const html = renderToStaticMarkup(React.createElement(registration.component, props))
const withoutHostHooks = renderToStaticMarkup(React.createElement(registration.component, {
  ...props, useDisclosure: undefined, useGroupAction: undefined, groupPart: 'reasoning',
}))
assert.ok(withoutHostHooks.includes('想一下怎么画。'), 'reasoning must remain readable without host hooks')

// Exercise the registered, bundled view rather than the standalone component preview.
const fence = body => `\`\`\`genui\n${body}\n\`\`\``
const good = fence('{"type":"stat","value":"accepted-sibling"}')
const bad = fence('{"components":[{"type":"stat","value":"forbidden-preview"},{"type":"no-such-component"}]}')
const repaired = fence('{"type":"stat","value":"corrected-value"}')
function stepData(step, strings, status = 'settled') {
  return { turn: 8, step, status, blocks: strings.map(text => ({ kind: 'text', text })),
    finalNode: status === 'running' ? undefined : { messageId: `answer-${step}`, seq: step * 10 } }
}
const original = stepData(2, [`before\n${good}`, `${bad}\nafter`])
const retry = stepData(3, [bad])
const fixed = stepData(4, [repaired])
const notices = [2, 3].map(step => ({ seq: step * 10 + 1, source: {
  kind: 'dsh-genui:post-check', turn: 8, step, messageId: `answer-${step}`, fences: [step === 2 ? 2 : 1],
} }))
function renderStep(data, steps = [data], contexts = [], extra = {}) {
  const useChat = selector => selector({ nodes: { turnDataSource(turn, kind) {
    assert.equal(turn, 8)
    return { subscribe: () => () => {}, getSnapshot: () => kind === 'context' ? contexts : steps }
  } } })
  return renderToStaticMarkup(React.createElement(registration.component, {
    ...props, node: { kind: 'assistant-step', data }, useChat, ...extra,
  }))
}
const pending = renderStep(stepData(1, [`visible-prose\n${good}`, `still-streaming\n${bad}`], 'running'))
assert.match(pending, /visible-prose.*正在生成界面.*still-streaming.*正在生成界面/s)
assert.doesNotMatch(pending, /accepted-sibling|forbidden-preview|看源码|dsh-genui-card-head/)
const settled = renderStep(original)
assert.match(settled, /before.*accepted-sibling.*组件生成失败.*after/s)
assert.equal((settled.match(/dsh-genui-card-head/g) ?? []).length, 1)
assert.doesNotMatch(settled, /forbidden-preview|no-such-component/)
for (const invalid of ['```genui\n{"type":"stat","value":"never-render"}', fence('never-render'), fence('[]')]) {
  const hidden = renderStep(stepData(1, [invalid]))
  assert.match(hidden, /组件生成失败/)
  assert.doesNotMatch(hidden, /never-render|dsh-genui-card-head|看源码/)
}
assert.doesNotMatch(renderStep(stepData(1, [good, bad], 'interrupted')), /accepted-sibling|forbidden-preview|看源码/)
assert.match(renderStep(stepData(1, [fence('{"type":"stat","value":"{{missing}}"}')])), /dsh-genui-card-head/)
const replay = [original, retry, fixed]
const firstRow = renderStep(original, replay, notices)
assert.match(firstRow, /before.*accepted-sibling.*corrected-value.*after/s)
assert.doesNotMatch(firstRow, /组件生成失败|forbidden-preview/)
for (const row of [retry, fixed]) assert.doesNotMatch(renderStep(row, replay, notices), /corrected-value|组件生成失败/)
const folded = renderStep(fixed, replay, notices, {
  usePresentation: select => select({ foldedReplies: 'last' }),
  turnProcess: { foldable: true, open: false, spec: { answerStep: 4 } },
})
assert.match(folded, /before.*accepted-sibling.*corrected-value.*after/s)
assert.equal((folded.match(/corrected-value/g) ?? []).length, 1)
// Incomplete history and unrelated assistant replies must never lose their only visible correction.
assert.match(renderStep(fixed, [fixed], notices), /corrected-value/)
assert.match(renderStep(fixed, replay, []), /corrected-value/)
assert.match(renderStep(fixed, replay, [{ ...notices[1], source: { ...notices[1].source, turn: 7 } }]), /corrected-value/)
assert.match(renderStep(fixed, replay, [{ ...notices[1], source: { ...notices[1].source, messageId: 'elsewhere' } }]), /corrected-value/)
const ambiguous = stepData(4, [repaired, good])
assert.match(renderStep(ambiguous, [retry, ambiguous], notices), /corrected-value.*accepted-sibling/s)
assert.doesNotMatch(renderStep(original, [original, stepData(3, [repaired], 'running')], notices), /corrected-value/)

const runningProps = {
  ...props,
  node: {
    kind: 'assistant-step',
    data: { status: 'running', step: 0, blocks: [{ kind: 'text', text: '```mermaid\nflowchart LR\n  A --> B' }] },
  },
}
const runningHtml = renderToStaticMarkup(React.createElement(registration.component, runningProps))
assert.ok(runningHtml.includes('data-streaming'), 'streaming marker missing')
assert.ok(runningHtml.includes('正在画图'), 'streaming fence should show the pending state')

const stoppedProps = {
  ...props,
  node: { kind: 'assistant-step', data: { status: 'interrupted', step: 0, blocks: [{ kind: 'text', text: '写到一半' }] } },
}
const stoppedHtml = renderToStaticMarkup(React.createElement(registration.component, stoppedProps))
assert.ok(stoppedHtml.includes('Stopped'), 'interrupted marker missing')
assert.ok(html.includes('dsh-genui-root'), 'root class missing')
assert.ok(html.includes('dsh-genui-card'), 'mermaid card missing')
assert.ok(html.includes('正在画图'), 'pending diagram state missing')
assert.ok((html.match(/dsh-genui-card/g) ?? []).length >= 2, 'structured block card missing')
assert.ok(html.includes('12ms'), 'stat value missing')
assert.ok(html.includes('小提示'), 'callout text missing')
assert.ok(html.includes('<select'), 'select control missing')
assert.ok(html.includes('type="range"'), 'slider control missing')
assert.ok(html.includes('deepseek / 50'), 'state interpolation missing')
assert.ok(html.includes('发回对话'), 'action button missing')
assert.ok(html.includes('dsh-genui-chart'), 'chart block missing')
assert.ok(html.includes('日活'), 'chart title missing')
assert.ok(html.includes('dsh-genui-input'), 'text input missing')
assert.ok(html.includes('role="radiogroup"'), 'radio group missing')
assert.ok(html.includes('dsh-genui-th-btn'), 'sortable table header missing')
assert.ok(html.includes('dsh-genui-table-search'), 'table search missing')
assert.ok(html.includes('data-stub'), 'markdown stub output missing')
assert.ok(html.includes('dsh-genui-progress-fill'), 'progress bar missing')
assert.ok(html.includes('role="progressbar"'), 'progress role missing')
assert.ok(html.includes('dsh-genui-chip-success'), 'tag chip tone missing')
assert.ok(html.includes('dsh-genui-kv-grid'), 'key-value grid missing')
assert.ok(html.includes('批次进度'), 'progress label missing')
assert.ok(html.includes('+412 −87'), 'kv value missing')
assert.ok(html.includes('dsh-genui-spark-line'), 'sparkline missing')
assert.ok(html.includes('dsh-genui-step-current'), 'current step missing')
assert.ok(html.includes('dsh-genui-step-done'), 'done step missing')
assert.ok(html.includes('测试'), 'step label missing')
assert.ok(html.includes('dsh-genui-divider-label'), 'divider label missing')
assert.ok(html.includes('dsh-genui-list-item'), 'list item missing')
assert.ok(html.includes('data-state="error"'), 'list error state missing')
assert.ok(html.includes('dsh-genui-cell-tag dsh-genui-chip-success'), 'toned table cell missing')
assert.ok(html.includes('dsh-genui-pie-hole'), 'donut hole missing')
assert.ok(html.includes('合计'), 'donut total label missing')

const toolEntry = registrations.find(entry => entry.options.key === 'edit')
assert.ok(toolEntry, 'edit tool view not registered')
const editArgs = {
  '/x/notes.ts': { file_path: '/x/notes.ts', old_string: 'const a = 1\nconst b = 2', new_string: 'const a = 1\nconst b = 3' },
}
const toolHtml = renderToStaticMarkup(React.createElement(toolEntry.component, {
  toolName: 'edit',
  phase: 'result',
  block: { args: { text: key => editArgs['/x/notes.ts'][key], complete: () => true }, isError: false },
  openFile: () => {},
}))
assert.ok(toolHtml.includes('notes.ts'), 'file name missing from tool view')
assert.ok(toolHtml.includes('+1'), 'add stat missing')
assert.ok(!toolHtml.includes('dsh-genui-diff-line'), 'a settled card should stay collapsed')

const runningToolHtml = renderToStaticMarkup(React.createElement(toolEntry.component, {
  toolName: 'edit',
  phase: 'start',
  block: { args: { text: key => editArgs['/x/notes.ts'][key], complete: () => false }, isError: false },
  openFile: () => {},
}))
assert.ok(runningToolHtml.includes('dsh-genui-diff-add'), 'running card should show added lines')
assert.ok(runningToolHtml.includes('dsh-genui-diff-remove'), 'running card should show removed lines')
assert.ok(runningToolHtml.includes('dsh-genui-diff-running'), 'running card should be marked')

const preparingHtml = renderToStaticMarkup(React.createElement(toolEntry.component, {
  toolName: 'write',
  phase: 'preparing',
  block: { args: { text: key => (key === 'file_path' ? '/x/new.md' : undefined), complete: () => false } },
  openFile: () => {},
}))
assert.ok(preparingHtml.includes('new.md'), 'preparing row should show the partial path')
assert.ok(preparingHtml.includes('正在写入'), 'preparing row should show the writing state')

const failedHtml = renderToStaticMarkup(React.createElement(toolEntry.component, {
  toolName: 'write',
  phase: 'result',
  block: { args: { text: key => (key === 'file_path' ? '/x/bad.md' : key === 'content' ? 'hello' : undefined) }, isError: true },
  openFile: () => {},
}))
assert.ok(failedHtml.includes('失败'), 'failed state missing')

console.log('smoke ok:', html.length, 'chars')
