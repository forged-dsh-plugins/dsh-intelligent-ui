/** Writing-time diagnostics for genui fences: compiler-style, path-addressed. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { componentRegistry, lintGenUiSource, parseGenUi } from './out/pure.mjs'

const lint = (source) => lintGenUiSource(source)
const paths = (list) => list.map((entry) => entry.path)
const messages = (list) => list.map((entry) => entry.message).join('\n')

test('each registered component recognizes its type and reports an unknown field exactly once', () => {
  for (const [type, definition] of Object.entries(componentRegistry)) {
    const typos = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`typo${i}`, true]))
    const source = JSON.stringify([{ type, ...typos }])
    const report = lint(source)
    assert.equal(report.components, 1, type)
    const unknown = report.errors.filter(e => e.code === 'UNKNOWN_FIELD')
    assert.deepEqual(paths(unknown), Object.keys(typos).slice(0, 8).map(k => `components[0].${k}`), type)
    assert.deepEqual(parseGenUi(source).block.unknown, [], type)
    assert.equal(new Set(definition.fields).size, definition.fields.length, type)
  }
  for (const type of ['constructor', '__proto__']) {
    const source = JSON.stringify([{ type }])
    assert.deepEqual(parseGenUi(source).block.unknown, [type])
    assert.equal(lint(source).errors[0].code, 'UNKNOWN_COMPONENT')
  }
})

test('nested controls share dispatch without losing normalization or strict field diagnostics', () => {
  const children = [
    { type: 'SLIDER', label: '数量', stateKey: 'count', min: 1, max: 5 },
    { type: 'DATE', label: '日期', stateKey: 'day' },
  ]
  const source = () => JSON.stringify([{ type: 'ROW', components: children }])
  assert.deepEqual(lint(source()).errors, [])
  const { block } = parseGenUi(source())
  assert.deepEqual(block.components[0].components.map(c => c.type), ['slider', 'date'])
  assert.deepEqual(block.state, { count: 1, day: '' })
  children[1].typo = true
  assert.deepEqual(paths(lint(source()).errors), ['components[0].components[1].typo'])
  assert.deepEqual(parseGenUi(source()).block.components[0].components.map(c => c.type), ['slider'])
})

test('valid minimal card passes clean', () => {
  const report = lint('{"components":[{"type":"stat","label":"成功率","value":"98%"}]}')
  assert.equal(report.ok, true)
  assert.equal(report.fences, 1)
  assert.equal(report.components, 1)
  assert.deepEqual(report.errors, [])
  assert.deepEqual(report.warnings, [])
})

test('enum violation is an error with the field path', () => {
  const report = lint('{"components":[{"type":"stat","label":"错误率","value":"3%","tone":"danger"}]}')
  assert.equal(report.ok, false)
  assert.ok(paths(report.errors).includes('components[0].tone'))
  assert.ok(messages(report.errors).includes('tone 的合法取值'))
  assert.ok(messages(report.errors).includes('会被忽略'))
})

test('misspelled field is reported instead of ignored silently', () => {
  const report = lint('{"components":[{"type":"stat","lable":"错误率","value":"3%"}]}')
  assert.equal(report.ok, false)
  assert.ok(paths(report.errors).includes('components[0].lable'))
  assert.ok(messages(report.errors).includes('不认识字段 "lable"'))
})

test('slider with max <= min is dropped by the renderer', () => {
  const report = lint('{"components":[{"type":"slider","label":"阈值","stateKey":"t","min":10,"max":2}]}')
  assert.equal(report.ok, false)
  assert.ok(messages(report.errors).includes('必须大于 min'))
})

test('progress value must be a real number, strings do not coerce', () => {
  const report = lint('{"components":[{"type":"progress","label":"备份","value":"42"}]}')
  assert.equal(report.ok, false)
  assert.ok(messages(report.errors).includes('必须是数字'))
})

test('unknown component type names the supported set', () => {
  const report = lint('{"components":[{"type":"gauge","label":"负载"}]}')
  assert.equal(report.ok, false)
  assert.ok(paths(report.errors).includes('components[0].type'))
  assert.ok(messages(report.errors).includes('不认识组件类型 "gauge"'))
})

test('button action outside copy/send is an error', () => {
  const report = lint('{"components":[{"type":"button","label":"修一下","action":"run","text":"修复命令"}]}')
  assert.equal(report.ok, false)
  assert.ok(paths(report.errors).includes('components[0].action'))
  assert.ok(messages(report.errors).includes('只认 copy 和 send'))
})

test('interpolation key missing from state warns it will show literally', () => {
  const report = lint('{"state":{"name":"备份"},"components":[{"type":"callout","tone":"info","text":"当前任务：{{task}}"}]}')
  assert.equal(report.ok, true)
  assert.ok(messages(report.warnings).includes('{{task}}'))
  assert.ok(messages(report.warnings).includes('原样显示'))
})

test('json syntax error reports a location hint', () => {
  const report = lint('{"components":[{"type":"stat"},]}')
  assert.equal(report.ok, false)
  assert.equal(report.fences, 1)
  assert.ok(messages(report.errors).includes('JSON 语法错误'))
})

test('fences are extracted from a reply draft', () => {
  const draft = [
    '先给个概览：',
    '',
    '```genui',
    '{"components":[{"type":"stat","label":"成功率","value":"98%","tone":"danger"}]}',
    '```',
    '',
    '上面就是全部啦。',
  ].join('\n')
  const report = lint(draft)
  assert.equal(report.fences, 1)
  assert.equal(report.components, 1)
  assert.ok(paths(report.errors).includes('components[0].tone'))
})

test('each fence is linted on its own', () => {
  const draft = [
    '```genui',
    '{"state":{"a":1},"components":[{"type":"callout","tone":"info","text":"{{a}}"}]}',
    '```',
    '```genui',
    '{"components":[{"type":"callout","tone":"info","text":"{{b}}"}]}',
    '```',
  ].join('\n')
  const report = lint(draft)
  assert.equal(report.fences, 2)
  assert.equal(report.warnings.length, 1)
  assert.equal(report.warnings[0].path, 'fence[2].components[0].text')
})

test('over-deep containers warn about flattening once', () => {
  const report = lint(JSON.stringify({
    components: [{
      type: 'row',
      components: [{
        type: 'grid',
        columns: 2,
        components: [{
          type: 'row',
          components: [{
            type: 'row',
            components: [
              { type: 'stat', label: '深层指标', value: '1' },
              { type: 'stat', label: '另一个', value: '2' },
            ],
          }],
        }],
      }],
    }],
  }))
  const flatten = report.warnings.filter((entry) => entry.message.includes('平铺'))
  assert.equal(flatten.length, 1)
  assert.equal(report.ok, true)
  assert.equal(report.components, 6)
})

test('non-scalar state value warns the key is dropped', () => {
  const report = lint('{"state":{"cfg":{"a":1}},"components":[{"type":"stat","label":"状态","value":"ok"}]}')
  assert.ok(messages(report.warnings).includes('state 只存字符串、数字、布尔'))
})

test('empty input asks for content', () => {
  const report = lint('   ')
  assert.equal(report.ok, false)
  assert.equal(report.fences, 0)
  assert.ok(messages(report.errors).includes('输入是空的'))
})

function inspect(component) {
  const source = JSON.stringify({ components: [component] })
  const parsed = parseGenUi(source)
  assert.equal(parsed.ok, true)
  return { block: parsed.block, ...lint(source) }
}

test('progress requires a non-empty label in both the parser and the tool', () => {
  for (const label of [undefined, '']) {
    const { block, errors } = inspect({ type: 'progress', label, value: 3 })
    assert.equal(block.components.length, 0)
    assert.ok(paths(errors).includes('components[0].label'))
  }
})

test('slider checks supplied bounds against defaults before seeding state', () => {
  for (const bounds of [{ min: 100 }, { max: 0 }]) {
    const { block, errors } = inspect({ type: 'slider', stateKey: 'x', ...bounds })
    assert.equal(block.components.length, 0)
    assert.equal(Object.hasOwn(block.state, 'x'), false)
    assert.ok(paths(errors).includes('components[0].max'))
  }
})

test('a panel without surviving children does not count towards the tabs minimum', () => {
  const { block, errors } = inspect({ type: 'tabs', items: [
    { label: 'A', components: [{ type: 'divider' }] },
    { label: 'B', components: [{ type: 'progress', value: 1 }] },
  ] })
  assert.equal(block.components.length, 0)
  assert.ok(paths(errors).includes('components[0]'))
  assert.ok(paths(errors).includes('components[0].items[1].components[0].label'))
})

test('tree warns precisely when the 200-node budget is exceeded', () => {
  const nodes = Array.from({ length: 201 }, (_, i) => ({ label: String(i) }))
  assert.deepEqual(inspect({ type: 'tree', nodes: nodes.slice(1) }).warnings, [])
  const { block, warnings } = inspect({ type: 'tree', nodes })
  assert.equal(block.components[0].nodes.length, 200)
  assert.deepEqual(paths(warnings), ['components[0].nodes'])
})

test('edges cannot refer to a flow node clipped by the layer limit', () => {
  const layer = Array.from({ length: 13 }, (_, i) => ({ id: String(i) }))
  const { block, errors, warnings } = inspect({ type: 'flow', layers: [layer], edges: [{ from: '0', to: '12' }] })
  assert.equal(block.components[0].layers[0].length, 12)
  assert.equal(block.components[0].edges.length, 0)
  assert.ok(paths(warnings).includes('components[0].layers[0]'))
  assert.ok(paths(errors).includes('components[0].edges[0]'))
})

test('only send buttons are subject to the prompt length limit', () => {
  const button = { type: 'button', label: 'Go', text: 'x'.repeat(4001) }
  assert.deepEqual(inspect({ ...button, action: 'copy' }).warnings, [])
  assert.deepEqual(paths(inspect({ ...button, action: 'send' }).warnings), ['components[0].text'])
  assert.deepEqual(inspect({ ...button, text: button.text.slice(1) }).warnings, [])
})

test('nested interpolation diagnostics point to one occurrence only', () => {
  const { warnings } = inspect({ type: 'section', title: 'A', components: [
    { type: 'row', components: [{ type: 'stat', label: 'B', value: '{{unknown}}' }] },
  ] })
  assert.deepEqual(paths(warnings), ['components[0].components[0].components[0].value'])
})
