import assert from 'node:assert/strict'
import test from 'node:test'
import { compileFormula, computeState, computeChart, lintGenUiSource, parseGenUi } from './out/pure.mjs'

const lint = spec => lintGenUiSource(JSON.stringify(spec))
const series = formula => ({ type: 'chart', kind: 'line', labels: ['0', '1', '2'], series: [{ name: 'y', formula }] })
const field = (type, props = {}) => ({ type, label: type, stateKey: 'n', ...props })

test('arithmetic is bounded, observes precedence and never runs scripts', () => {
  const calc = source =>
    compileFormula(source).evaluate(() => {
      throw Error('variable')
    })
  assert.equal(calc('-2^2+2^3^2+pow(2,-1)'), 508.5)
  assert.equal(calc('round(1e2 * sin(pi / 2)) + min(9, max(2,3))'), 103)
  for (const source of [
    '1/0',
    '1e400',
    '1e309 * 0',
    'sqrt(-1)',
    'abs(1,2)',
    'new Date()',
    'eval(1)',
    'constructor(1)',
    'Math.PI',
    '2()',
    'sin()',
    '1+',
    '(1',
    '2 3',
    '-'.repeat(100) + '1',
    '0'.repeat(257),
  ]) {
    assert.throws(() => calc(source), source)
  }
})

test('nested controls seed computed values, sorted once, recomputed on edit including chart series', () => {
  const spec = {
    computed: { total: 'tax + n', tax: 'round(n / 2)' },
    components: [
      { type: 'row', components: [field('number', { min: 2 })] },
      { type: 'stat', value: '{{total}}' },
      series('total * x + i'),
    ],
  }
  assert.deepEqual(lint(spec).warnings, [])
  assert.ok(lint(spec).ok)
  const { block } = parseGenUi(JSON.stringify(spec))
  assert.deepEqual(Object.keys(block.computed), ['tax', 'total'])
  const plot = inputs => computeChart(block.components[2], computeState(inputs, block.computed).state).series[0].values
  assert.deepEqual(plot(block.state), [0, 4, 8])
  assert.deepEqual(plot({ n: 10 }), [0, 16, 32])
  assert.equal(block.state.n, 2)
  assert.equal(computeState({ n: 0 }, { v: '1/n' }).state.v, '—')
  assert.throws(() => plot({ n: '10+10' }))
})

test('invalid and ambiguous expressions fail preflight at their field', () => {
  for (const computed of [
    { a: 'a+1' },
    { a: 'b', b: 'a' },
    { n: '42' },
    { a: 'b' },
    { constructor: '5' },
    { a: 1 },
    { a: 'Math.sin(1)' },
  ]) {
    assert.equal(lint({ components: [field('number')], computed }).errors[0].path, 'computed')
  }
  for (const chart of [
    series('abs('),
    series('missing'),
    { ...series('x'), kind: 'pie' },
    { ...series('x'), labels: ['a'] },
    { ...series('x'), series: [{ values: [1, 2, 3], formula: 'x' }] },
  ]) {
    assert.ok(lint(chart).errors.some(e => e.path.endsWith('.series[0].formula')))
  }
})

test('typed form controls validate initial values, bounds and option identity', () => {
  const options = [{ value: 'a' }, { value: 'b' }]
  for (const [item, valid, invalid] of [
    [field('number', { min: 0, max: 6, step: 2 }), 4, 5],
    [field('time'), '12:31', '12:70'],
    [field('date'), '2024-02-29', '2023-02-29'],
    [field('color'), '#12abCD', 'red'],
    [field('multiselect', { options }), 'a,b', 'a,c'],
  ]) {
    assert.ok(lint({ components: [item], state: { n: valid } }).ok)
    assert.equal(lint({ components: [item], state: { n: invalid } }).errors[0].path, 'state.n')
  }
  for (const item of [
    field('number', { min: 8, max: 4 }),
    field('number', { step: 0 }),
    field('multiselect', { options: [...options, { value: 'a' }] }),
    field('date', { onclick: 'no' }),
  ])
    assert.ok(!lint(item).ok)
})
