import assert from 'node:assert/strict'
import test from 'node:test'
import { layoutEdges, minimumSpan, lintGenUiSource, parseGenUi } from './out/pure.mjs'

const draft = item => JSON.stringify({ components: [item] })
const check = item => lintGenUiSource(draft(item))
const marker = { id: 'a', label: '码头', lat: 30, lng: 121 }
const map = { type: 'map', markers: [marker] }
const b = { lat: 31, lng: 122 }
const c = { lat: 31, lng: 123 }
const path = points => ({ label: '示例', points })
const node = { id: 'a', label: '电源', x: 0, y: 100 }
const schematic = { type: 'schematic', nodes: [node, { id: 'b', label: '开关', x: 100, y: 0 }] }

const connection = { ...schematic, edges: [{ from: 'a', to: 'b', label: '回合结束时' }] }
const sizes = {
  canvas: { width: 500, height: 200 },
  nodes: [
    { width: 70, height: 30 },
    { width: 80, height: 30 },
  ],
  labels: [{ width: 68, height: 20 }],
}

test('schematic: arrow tips follow the actual slope and clear both node borders', () => {
  for (const [x, y] of [
    [100, 0],
    [100, 100],
    [0, 0],
    [35, 88],
  ]) {
    const [line] = layoutEdges(connection, new Map([['b', { x, y }]]), sizes)
    const [tip, left, right] = line.arrow.split(' ').map(pair => pair.split(',').map(Number))
    const dx = tip[0] - (left[0] + right[0]) / 2
    const dy = tip[1] - (left[1] + right[1]) / 2
    const vx = 5 * x
    const vy = 2 * (y - 100)
    assert.ok(Math.abs(dx * vy - dy * vx) < 1e-8)
    assert.ok(dx * vx + dy * vy > 0)
    assert.ok(line.start.x >= 39.99 || line.start.y <= 180.01)
    assert.ok(tip[0] <= vx - 44.99 || tip[1] >= vy + 219.99)
  }
})

test('schematic: a long label clears both ends of a short arrow, even with a reverse connection', () => {
  const nodes = [node, { ...schematic.nodes[1], x: 22, y: 100 }]
  const edges = [...connection.edges, { from: 'b', to: 'a', label: '返回' }]
  const width = minimumSpan(nodes, sizes.nodes, 200)
  assert.ok(width >= 450 && width < 500)
  const [a, b] = layoutEdges({ nodes, edges }, new Map(), {
    ...sizes,
    canvas: { width, height: 200 },
    labels: [...sizes.labels, ...sizes.labels],
  })
  assert.ok(a.label.y <= 170)
  assert.ok(!b.label || Math.abs(a.label.y - b.label.y) >= 25)
})

test('schematic: overlapping nodes never draw backwards arrows and moving apart restores the line', () => {
  const moved = new Map([['b', { x: 0, y: 100 }]])
  assert.deepEqual(layoutEdges(connection, moved, sizes), [null])
  moved.set('b', { x: 18, y: 100 })
  assert.deepEqual(layoutEdges(connection, moved, sizes), [null])
  assert.ok(layoutEdges(connection, new Map(), sizes)[0].label)
})

test('schematic: route around an intervening node and keep oversized labels off the canvas', () => {
  const nodes = [...connection.nodes, { id: 'c', label: '中间节点', x: 50, y: 50 }]
  const [line] = layoutEdges({ ...connection, nodes }, new Map(), {
    ...sizes,
    nodes: [...sizes.nodes, { width: 70, height: 30 }],
    labels: [{ width: 144, height: 300 }],
  })
  assert.ok(Math.abs(line.bend.y - 100) > 15)
  assert.equal(line.label, null)
})

test('spatial: markers, routes and polygons accept mixed coordinates and id references', () => {
  const value = { ...map, routes: [path(['a', b])], regions: [path([c, 'a', b, c])] }
  assert.equal(check(value).ok, true)
  const parsed = parseGenUi(draft(value))
  assert.equal(parsed.ok, true)
  assert.deepEqual(parsed.block.components[0], { ...value, grid: true })
  assert.equal(check({ type: 'map', grid: false, routes: [path([b, c])] }).ok, true)
  assert.equal(check({ type: 'map', regions: [path([b, c, { lat: 32, lng: 122 }])] }).ok, true)
})

test('spatial: reject invalid geography, degenerate shapes, extra data and unknown references', () => {
  for (const invalid of [
    { type: 'map' },
    { ...map, tiles: 'https://example.org/{z}' },
    { ...map, markers: [{ ...marker, lat: 91 }] },
    { ...map, markers: [{ ...marker, lng: -181 }] },
    { ...map, markers: [marker, marker] },
    { ...map, markers: [{ ...marker, html: '<p>' }] },
    { ...map, routes: [path(['a', 'missing'])] },
    { ...map, routes: [path([b, b])] },
    {
      ...map,
      routes: [
        path([
          { lat: 0, lng: 180 },
          { lat: 0, lng: -180 },
        ]),
      ],
    },
    { ...map, regions: [path(['a', b, 'a'])] },
    { ...map, regions: [path(['a', b, c, ...Array(126).fill(b)])] },
    { ...map, routes: Array(13).fill(path([b, c])) },
  ])
    assert.equal(check(invalid).ok, false, JSON.stringify(invalid).slice(0, 100))
})

test('spatial: schematic validates its own graph and active nodes per step', () => {
  const value = { ...schematic, edges: [{ from: 'a', to: 'b' }], steps: [{ label: '通电', active: ['a', 'b'] }] }
  assert.equal(check(value).ok, true)
  assert.equal(parseGenUi(draft(value)).ok, true)
  for (const invalid of [
    { ...value, nodes: [] },
    { ...value, nodes: [node, node] },
    { ...schematic, nodes: [{ ...node, x: -1 }] },
    { ...schematic, nodes: [{ ...node, y: 101 }] },
    { ...schematic, nodes: [{ ...node, label: 'x'.repeat(81) }] },
    { ...schematic, nodes: [{ ...node, svg: '<svg />' }] },
    { ...value, edges: [{ from: 'a', to: 'c' }] },
    { ...value, edges: [{ from: 'a', to: 'a' }] },
    { ...value, steps: [{ label: '状态', active: ['missing'] }] },
    { ...value, steps: Array(25).fill(value.steps[0]) },
  ])
    assert.equal(check(invalid).ok, false, JSON.stringify(invalid).slice(0, 100))
})
