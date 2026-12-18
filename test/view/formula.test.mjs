import assert from 'node:assert/strict'
import test from 'node:test'
import { renderGenUi } from './out/view.mjs'

test('numeric input and chart resolve the same computed state without preview scripts', () => {
  const html = renderGenUi(
    JSON.stringify({
      state: { r: 10 },
      computed: { tau: 'r/10' },
      components: [
        { type: 'number', label: '电阻', stateKey: 'r' },
        { type: 'stat', value: '{{tau}} ms' },
        { type: 'chart', labels: [0, 1, 2], series: [{ name: 'curve', formula: 'x*tau + 3' }] },
      ],
    }),
  )
  assert.match(html, /type="number"/)
  assert.match(html, /1 ms/)
  assert.match(html, /curve: 3, 4, 5/)
  assert.doesNotMatch(html, /<iframe|<script|NaN/)
})

test('undefined chart values surface a recoverable message without hiding controls', () => {
  const html = renderGenUi(
    JSON.stringify({
      components: [
        { type: 'number', label: '除数', stateKey: 'n' },
        { type: 'chart', labels: ['1'], series: [{ formula: 'x/n' }] },
      ],
    }),
  )
  assert.match(html, /无法绘图/)
  assert.match(html, /除数/)
  assert.doesNotMatch(html, /Infinity|NaN/)
})
