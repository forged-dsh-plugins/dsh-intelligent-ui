import assert from 'node:assert/strict'
import test from 'node:test'
import { renderGenUi } from './out/view.mjs'

const render = item => renderGenUi(JSON.stringify({ components: [item] }))

test('spatial: offline grid, markers and shapes take the short arc across the date line', () => {
  const html = render({
    type: 'map',
    markers: [
      { id: 'west', label: '出发', lat: 1, lng: 179, note: '第一站' },
      { id: 'east', label: '到达', lat: 1, lng: -179 },
    ],
    routes: [{ label: '连线', points: ['west', 'east'] }],
    regions: [{ label: '边界', points: ['west', 'east', { lat: 0, lng: 180 }] }],
  })
  assert.match(html, /<polygon /)
  assert.match(html, /<polyline /)
  assert.match(html, /dsh-genui-spatial-lng/)
  assert.match(html, /第一站/)
  assert.match(html, /不提供道路导航/)
  assert.match(html, /aria-label="放大"/)
  assert.doesNotMatch(html, /NaN|Infinity|<image|<iframe|<img/)
  const coords = html
    .match(/<polyline points="([^"]+)"/)[1]
    .split(' ')
    .map(pair => pair.split(',').map(Number))
  assert.ok(coords[0][0] < coords[1][0], '179°E must be west of 179°W in this viewport')
})

test('spatial: a single polar point stays centered with grid off', () => {
  const html = render({ type: 'map', grid: false, markers: [{ id: 'n', label: '极点', lat: 90, lng: 180 }] })
  assert.match(html, /left:50%;top:50%/)
  assert.doesNotMatch(html, /dsh-genui-spatial-lng|dsh-genui-spatial-lat|NaN|Infinity/)
})

test('spatial: schematic exposes keyboard controls, node details and step highlights without injecting markup', () => {
  const html = render({
    type: 'schematic',
    nodes: [
      { id: 'a', label: '入口', x: 10, y: 50, note: '<script>bad()</script>' },
      { id: 'b', label: '出口', x: 90, y: 50 },
    ],
    edges: [{ from: 'a', to: 'b', label: '传输' }],
    steps: [
      { label: '开始', active: ['a'], note: '读取输入' },
      { label: '结束', active: ['b'] },
    ],
  })
  // Pixel endpoints require browser measurements. The static view retains the labels and details.
  assert.match(html, /dsh-genui-spatial-edge[^>]*>传输/)
  assert.match(html, /入口 → 出口/)
  assert.match(html, /读取输入/)
  assert.match(html, /data-active="true"/)
  assert.match(html, /下一步/)
  assert.match(html, /方向键移动节点/)
  assert.match(html, /恢复位置/)
  assert.match(html, /&lt;script&gt;/)
  assert.doesNotMatch(html, /<script>/)
})
