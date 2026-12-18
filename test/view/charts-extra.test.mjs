import assert from 'node:assert/strict'
import test from 'node:test'
import { renderGenUi } from './out/view.mjs'

function plot(kind, labels, ...rows) {
  const series = rows.map((values, index) => ({ name: `行${index}`, values }))
  const html = renderGenUi(JSON.stringify({ components: [{ type: 'chart', kind, labels, series }] }))
  assert.ok(html.includes(`data-kind="${kind}"`))
  assert.doesNotMatch(html, /NaN|Infinity/)
  assert.match(html, /scope="row"/)
  assert.match(html, /scope="col"/)
  if (kind !== 'heatmap') {
    assert.match(html, /<select[^>]*aria-label="选择要查看的数据列"/)
    assert.match(html, /role="status"/)
  }
  return html
}

test('scatter uses true x distances, keeps exact data and handles degenerate domains', () => {
  const html = plot('scatter', [0, 1, 4], [0.0013, -3, 0])
  const [a, b, c] = Array.from(html.matchAll(/<circle cx="([^"]+)"/g), match => Number(match[1]))
  assert.equal((b - a) / (c - a), 0.25)
  assert.match(html, /<td>0\.0013<\/td>/)
  assert.doesNotMatch(html, /<polyline/)
  plot('scatter', [2, 2], [4, 4])
  plot('scatter', [-1e308, 1e308], [-1e308, 1e308])
  plot('scatter', [-Number.MAX_VALUE, Number.MAX_VALUE], [0, 0])
})

test('heatmap uses a scrollable data table with exact numeric values, even for constant cells', () => {
  const html = plot('heatmap', ['早', '晚'], [-4, 5], [0, 1])
  assert.match(html, /dsh-genui-heatmap/)
  assert.match(html, /color-mix/)
  assert.match(html, />-4<\/td>/)
  assert.match(html, /行1/)
  assert.match(plot('heatmap', ['早'], [0]), /所有值均为 0/)
})

test('histogram bars have matching edges and zero counts remain selectable', () => {
  const html = plot('histogram', ['0-1', '1-2'], [2, 0])
  const bars = Array.from(html.matchAll(/<rect x="([^"]+)" y="[^"]+" width="([^"]+)" height="([^"]+)"/g))
  assert.equal(bars.length, 2)
  assert.equal(Number(bars[0][1]) + Number(bars[0][2]), Number(bars[1][1]))
  assert.equal(Number(bars[1][3]), 0)
  assert.match(html, />1-2<\/option>/)
})

test('box plot labels each statistic and renders a median even when quartiles coincide', () => {
  const html = plot('box', ['甲'], [-2], [1], [1], [1], [4])
  for (const label of ['最小值', '下四分位数', '中位数', '上四分位数', '最大值']) assert.ok(html.includes(label))
  assert.match(html, /<line[^>]+stroke-width="2\.5"/)
})

test('radar draws a common grid and an area per series, including all-zero data', () => {
  const html = plot('radar', ['甲', '乙', '丙'], [1, 2, 3], [5, 2, 1])
  assert.match(html, /雷达图，共用刻度 0 到 5/)
  assert.equal(html.match(/<polygon/g)?.length, 6)
  plot('radar', ['甲', '乙', '丙'], [0, 0, 0])
})
