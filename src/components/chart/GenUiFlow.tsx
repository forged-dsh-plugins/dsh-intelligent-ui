/**
 * Layered flow (DAG) drawn as SVG: layers become rows or columns, nodes
 * carry a state colour, edges are bezier curves with arrowheads. The model
 * gives layers and id-referenced edges — never coordinates — and structural
 * problems (duplicate ids, dangling edges, empty layers) surface as an error
 * card with the parsed data instead of a half-drawn graph.
 */
import React, { useMemo } from 'react'
import type { FlowNode, GenUiComponent, TreeState } from '../../protocol/types'

export type FlowComponent = Extract<GenUiComponent, { type: 'flow' }>

interface PlacedNode {
  node: FlowNode
  x: number
  y: number
  w: number
  h: number
}

interface Layout {
  placed: Map<string, PlacedNode>
  order: string[]
  width: number
  height: number
}

/** Rough text width: CJK glyphs are full width, ASCII about half. */
function units(text: string): number {
  let total = 0
  for (const char of text) total += /[\u2e80-\u9fff\uff00-\uffef]/.test(char) ? 2 : 1
  return total
}

/** Wrap a label into lines of at most `perLine` units. */
function wrapLabel(label: string, perLine: number): string[] {
  const lines: string[] = []
  let current = ''
  let currentUnits = 0
  for (const char of label) {
    const cost = /[\u2e80-\u9fff\uff00-\uffef]/.test(char) ? 2 : 1
    if (currentUnits + cost > perLine && current !== '') {
      lines.push(current)
      current = char
      currentUnits = cost
      continue
    }
    current += char
    currentUnits += cost
  }
  if (current !== '') lines.push(current)
  return lines
}

const CHAR_PX = 6.5
const PAD_X = 14
const LINE_H = 16
const MIN_W = 76
const MAX_W = 170
const MIN_H = 34
const NODE_GAP = 14
const LAYER_GAP = 64

function layout(item: FlowComponent): Layout {
  const vertical = item.direction === 'TB'
  const placed = new Map<string, PlacedNode>()
  const order: string[] = []
  // `along` walks from layer to layer, `inner` stacks nodes inside a layer:
  // LR advances in x and stacks in y, TB is the transpose.
  let along = 10
  let maxCross = 10
  for (const layer of item.layers) {
    const wrapped = layer.map(node => {
      const lines = wrapLabel(node.label, 14)
      const w = Math.min(MAX_W, Math.max(MIN_W, Math.max(...lines.map(line => units(line))) * CHAR_PX + PAD_X * 2))
      const h = Math.max(MIN_H, lines.length * LINE_H + 18)
      return { node, lines, w, h }
    })
    const stackSpan = wrapped.reduce((sum, entry) => sum + (vertical ? entry.w : entry.h) + NODE_GAP, -NODE_GAP)
    const thickness = vertical
      ? Math.max(MIN_H, ...wrapped.map(entry => entry.h))
      : Math.max(MIN_W, ...wrapped.map(entry => entry.w))
    let inner = 0
    for (const entry of wrapped) {
      const offset = inner
      inner += (vertical ? entry.w : entry.h) + NODE_GAP
      const position: PlacedNode = vertical
        ? { node: entry.node, x: 10 + offset, y: along, w: entry.w, h: entry.h }
        : { node: entry.node, x: along, y: 10 + offset, w: entry.w, h: entry.h }
      placed.set(entry.node.id, position)
      order.push(entry.node.id)
    }
    maxCross = Math.max(maxCross, 10 + Math.max(0, stackSpan))
    along += thickness + LAYER_GAP
  }
  const width = vertical ? maxCross + 10 : Math.max(40, along - LAYER_GAP + 10)
  const height = vertical ? Math.max(40, along - LAYER_GAP + 10) : maxCross + 10
  return { placed, order, width, height }
}

function stateClass(state: TreeState | undefined): string {
  return state === undefined ? '' : `dsh-genui-flow-node-${state}`
}

function edgePath(from: PlacedNode, to: PlacedNode, vertical: boolean): string {
  if (vertical) {
    const y0 = from.y + from.h
    const y1 = to.y
    const x0 = from.x + from.w / 2
    const x1 = to.x + to.w / 2
    const mid = (y0 + y1) / 2
    return `M ${x0} ${y0} C ${x0} ${mid}, ${x1} ${mid}, ${x1} ${y1}`
  }
  const x0 = from.x + from.w
  const x1 = to.x
  const y0 = from.y + from.h / 2
  const y1 = to.y + to.h / 2
  const mid = (x0 + x1) / 2
  return `M ${x0} ${y0} C ${mid} ${y0}, ${mid} ${y1}, ${x1} ${y1}`
}

export function GenUiFlow({ item }: { item: FlowComponent }): React.ReactElement {
  const plan = useMemo(() => layout(item), [item])

  if (item.structureError !== undefined) {
    const summary = item.layers.flatMap(layer => layer.map(node => `${node.label}(${node.id})`)).join('、')
    const edgeSummary = item.edges.map(edge => `${edge.from}→${edge.to}`).join('、')
    return (
      <div className="dsh-genui-flow">
        {item.title !== undefined ? <div className="dsh-genui-block-title">{item.title}</div> : null}
        <div className="dsh-genui-error">结构有问题：{item.structureError}，先改数据再看图</div>
        <div className="dsh-genui-flow-data">节点：{summary}</div>
        {edgeSummary !== '' ? <div className="dsh-genui-flow-data">边：{edgeSummary}</div> : null}
      </div>
    )
  }

  return (
    <div className="dsh-genui-flow">
      {item.title !== undefined ? <div className="dsh-genui-block-title">{item.title}</div> : null}
      <div className="dsh-genui-flow-canvas">
        <svg
          viewBox={`0 0 ${plan.width} ${plan.height}`}
          width={plan.width}
          height={plan.height}
          role="img"
          aria-label={item.title ?? '流程图'}
        >
          <defs>
            <marker id="dsh-genui-flow-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
              <path d="M0,0 L7,3.5 L0,7 Z" className="dsh-genui-flow-arrowhead" />
            </marker>
          </defs>
          {item.edges.map((edge, index) => {
            const from = plan.placed.get(edge.from)
            const to = plan.placed.get(edge.to)
            if (from === undefined || to === undefined) return null
            return (
              <g key={index}>
                <path
                  d={edgePath(from, to, item.direction === 'TB')}
                  className={`dsh-genui-flow-edge ${edge.kind === 'dashed' ? 'dsh-genui-flow-edge-dashed' : ''}`}
                  markerEnd="url(#dsh-genui-flow-arrow)"
                />
                {edge.label !== undefined ? (
                  <text
                    className="dsh-genui-flow-edge-label"
                    x={(from.x + from.w + to.x) / 2}
                    y={(from.y + to.y) / 2 - 4}
                    textAnchor="middle"
                  >
                    {edge.label}
                  </text>
                ) : null}
              </g>
            )
          })}
          {plan.order.map(id => {
            const entry = plan.placed.get(id)
            if (entry === undefined) return null
            const lines = wrapLabel(entry.node.label, 14)
            return (
              <g
                key={id}
                className={`dsh-genui-flow-node ${stateClass(entry.node.state)}`}
                data-state={entry.node.state ?? undefined}
              >
                <rect x={entry.x} y={entry.y} width={entry.w} height={entry.h} rx="7" />
                <text
                  x={entry.x + entry.w / 2}
                  y={entry.y + entry.h / 2 + 4}
                  textAnchor="middle"
                  className="dsh-genui-flow-node-label"
                >
                  {lines.map((line, index) => (
                    <tspan
                      key={index}
                      x={entry.x + entry.w / 2}
                      dy={index === 0 ? (-(lines.length - 1) * LINE_H) / 2 : LINE_H}
                    >
                      {line}
                    </tspan>
                  ))}
                </text>
                {entry.node.state !== undefined ? (
                  <circle
                    cx={entry.x + entry.w - 7}
                    cy={entry.y + 7}
                    r="4"
                    className="dsh-genui-flow-dot"
                    data-state={entry.node.state}
                  />
                ) : null}
              </g>
            )
          })}
        </svg>
      </div>
    </div>
  )
}
