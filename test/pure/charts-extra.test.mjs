import assert from 'node:assert/strict'
import test from 'node:test'
import { lintGenUiSource, parseGenUi } from './out/pure.mjs'

function source(kind, labels, ...rows) {
  const series = rows.map((values, i) => ({ name: `数据 ${i + 1}`, values }))
  return JSON.stringify({ components: [{ type: 'chart', kind, labels, series }] })
}

function rejects(path, ...args) {
  const { errors } = lintGenUiSource(source(...args))
  assert.ok(
    errors.some(error => error.path === `components[0].${path}`),
    JSON.stringify(errors),
  )
}

test('new chart kinds pass through validation and parsing without falling back to line', () => {
  const cases = [
    ['scatter', [2, '-1.5', '2', '1e-3'], [-4, 0, 2, 2]],
    ['heatmap', ['一', '二'], [-1, 0], [0, 1]],
    ['histogram', ['-10–0', '0-10', '10-20'], [0, 8, 3]],
    ['histogram', ['[0,0.1)', '[0.1,0.2)', '[0.2,0.3)'], [1, 2, 1]],
    ['box', ['甲', '乙'], [0, -2], [0, -1], [1, 0], [1, 1], [1, 2]],
    ['radar', ['成本', '效率', '容量'], [0, 0, 0]],
  ]
  for (const [kind, labels, ...rows] of cases) {
    const code = source(kind, labels, ...rows)
    const result = lintGenUiSource(code)
    assert.deepEqual(result.errors, [])
    assert.deepEqual(result.warnings, [])
    const parsed = parseGenUi(code)
    assert.equal(parsed.ok, true)
    assert.equal(parsed.block.components[0].kind, kind)
    assert.deepEqual(parsed.block.components[0].labels, labels.map(String))
  }
})

test('scatter and heatmap reject nonnumeric values and truncated data', () => {
  for (const bad of [' ', '1e400', '0xf', '23kg', null]) rejects('labels[0]', 'scatter', [bad], [0])
  rejects('series[0].values[1]', 'scatter', [1, 3], [4, '3'])
  rejects('series[1].values', 'heatmap', ['a', 'b'], [1, 2], [3])
  rejects('series[0].values', 'heatmap', ['a'], [1, 2])
  assert.equal(lintGenUiSource(source('line', ['a', 'b'], [1])).ok, true)
})

test('histogram accepts one count series and equal consecutive bins', () => {
  rejects('series', 'histogram', ['0-1'], [0], [1])
  for (const bad of [-1, 0.01, Number.MAX_SAFE_INTEGER + 1]) rejects('series[0].values[0]', 'histogram', ['0-1'], [bad])
  for (const label of ['2-3', '1-3', '1-1', '1-0', '2', '[1, 2']) {
    rejects('labels[1]', 'histogram', ['0-1', label], [1, 2])
  }
})

test('box checks five statistics in each column, radar checks axis count and radius', () => {
  rejects('series', 'box', ['a'], [1], [2], [3], [4])
  rejects('series[2].values[1]', 'box', ['a', 'b'], [1, 1], [2, 3], [3, 2], [4, 4], [5, 5])
  rejects('labels', 'radar', ['a', 'b'], [1, 2])
  rejects('labels', 'radar', Array(13).fill('a'), Array(13).fill(0))
  rejects('series[0].values[2]', 'radar', ['a', 'b', 'c'], [1, 2, -1])
})
