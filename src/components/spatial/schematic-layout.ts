import type { Point, SpatialItem } from './geometry.js'

type Schematic = Extract<SpatialItem, { type: 'schematic' }>
export type Size = { width: number; height: number }
type Box = Point & Size
type Segment = { start: Point; tip: Point; direction: Point }

export type Measurements = {
  canvas: Size
  nodes: Size[]
  labels: Size[]
}

const arrowLength = 9
const gap = 5

// Keep the original coordinate system stable during drags. Only require scrolling
// when a row would otherwise have no room for the nodes and their arrowheads.
export function minimumSpan(nodes: Schematic['nodes'], sizes: Size[], height: number) {
  let span = 0
  for (const [i, a] of nodes.entries()) {
    for (let j = 0; j < i; j++) {
      const b = nodes[j]!
      const dx = Math.abs(a.x - b.x) / 100
      const dy = (Math.abs(a.y - b.y) * height) / 100
      if (!dx || dy > (sizes[i]!.height + sizes[j]!.height) / 2 + 2 * gap) continue
      const needed = (sizes[i]!.width + sizes[j]!.width) / 2 + 2 * gap + arrowLength + 8
      span = Math.max(span, needed / dx)
    }
  }
  return Math.min(1100, Math.ceil(span))
}

function along(origin: Point, direction: Point, distance: number): Point {
  return { x: origin.x + direction.x * distance, y: origin.y + direction.y * distance }
}

// Intersect the centre ray with the actual button border, including its focus ring.
function radius(size: Size, direction: Point) {
  return Math.min((size.width / 2 + gap) / Math.abs(direction.x), (size.height / 2 + gap) / Math.abs(direction.y))
}

function connect(a: Point | Box, b: Point | Box): Segment | null {
  const length = Math.hypot(b.x - a.x, b.y - a.y)
  if (!length) return null
  const direction = { x: (b.x - a.x) / length, y: (b.y - a.y) / length }
  const from = 'width' in a ? radius(a, direction) : 0
  const to = 'width' in b ? radius(b, direction) : 0
  if (length < from + to + (to ? arrowLength : 0) + 2) return null
  return { start: along(a, direction, from), tip: along(b, direction, -to), direction }
}

function overlaps(a: Box, b: Box) {
  return Math.abs(a.x - b.x) < (a.width + b.width) / 2 + gap && Math.abs(a.y - b.y) < (a.height + b.height) / 2 + gap
}

// Separating axes: the box's x/y axes and the normal to the segment.
function crosses(box: Box, { start, tip, direction }: Segment) {
  const dx = box.x - (start.x + tip.x) / 2
  const dy = box.y - (start.y + tip.y) / 2
  const w = box.width / 2 + 3
  const h = box.height / 2 + 3
  return (
    Math.abs(dx) <= w + Math.abs(start.x - tip.x) / 2 &&
    Math.abs(dy) <= h + Math.abs(start.y - tip.y) / 2 &&
    Math.abs(dx * direction.y - dy * direction.x) <= w * Math.abs(direction.y) + h * Math.abs(direction.x)
  )
}

// A shallow diagonal can cross the neighbouring branch on a narrow board.
// Prefer a straight segment, then try a single bend clear of every other node.
function route(a: Box, b: Box, boxes: Box[], canvas: Size): Segment[] {
  const direct = connect(a, b)
  if (!direct) return []
  const blocked = (line: Segment) => boxes.some(box => box !== a && box !== b && crosses(box, line))
  if (!blocked(direct)) return [direct]
  const normal = { x: direct.direction.y, y: -direct.direction.x }
  const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  for (const distance of [18, -18, 36, -36, 60, -60, 96, -96]) {
    const bend = along(middle, normal, distance)
    if (bend.x < -24 || bend.x > canvas.width + 24 || bend.y < -24 || bend.y > canvas.height + 24) continue
    const first = connect(a, bend)
    const last = connect(bend, b)
    if (first && last && !blocked(first) && !blocked(last)) return [first, last]
  }
  return []
}

function placeLabel(segment: Segment, size: Size, canvas: Size, occupied: Box[], lines: Segment[]) {
  const { start, tip, direction } = segment
  const normal = { x: direction.y, y: -direction.x }
  const clearance = (Math.abs(normal.x) * size.width + Math.abs(normal.y) * size.height) / 2 + gap
  const length = Math.hypot(tip.x - start.x, tip.y - start.y)
  // Try both sides before moving farther from the line. Short connections
  // may need the label entirely above the two adjacent buttons.
  for (const extra of [0, 10, 20, 30]) {
    for (const fraction of [0.5, 0.35, 0.65, 0.2, 0.8]) {
      const anchor = along(start, direction, length * fraction)
      for (const side of [1, -1]) {
        const box = { ...size, ...along(anchor, normal, side * (clearance + extra)) }
        if (box.x < size.width / 2 - 64 || box.x > canvas.width + 64 - size.width / 2) continue
        if (box.y < size.height / 2 - 32 || box.y > canvas.height + 32 - size.height / 2) continue
        if (occupied.some(other => overlaps(box, other)) || lines.some(line => crosses(box, line))) continue
        occupied.push(box)
        return box
      }
    }
  }
  return null
}

export function layoutEdges(
  item: Schematic,
  moved: ReadonlyMap<string, Point>,
  { canvas, nodes, labels }: Measurements,
) {
  const boxes = item.nodes.map((node, i) => {
    const p = moved.get(node.id) ?? node
    return { ...nodes[i]!, x: (p.x * canvas.width) / 100, y: (p.y * canvas.height) / 100 }
  })
  const byId = new Map(item.nodes.map((node, i) => [node.id, boxes[i]!]))
  const routes = item.edges.map(edge => route(byId.get(edge.from)!, byId.get(edge.to)!, boxes, canvas))
  const lines = routes.flat()
  return routes.map((segments, i) => {
    const segment = segments.at(-1)
    if (!segment) return null
    const { start, tip, direction } = segment
    const base = along(tip, direction, -arrowLength)
    const normal = { x: direction.y, y: -direction.x }
    const arrow = [tip, along(base, normal, 4.5), along(base, normal, -4.5)].map(p => `${p.x},${p.y}`).join(' ')
    let label = null
    if (item.edges[i]!.label) {
      for (const part of segments) {
        label = placeLabel(part, labels[i]!, canvas, boxes, lines)
        if (label) break
      }
    }
    return {
      start: segments[0]!.start,
      bend: segments.length > 1 ? start : null,
      end: along(base, direction, 1),
      arrow,
      label,
    }
  })
}
