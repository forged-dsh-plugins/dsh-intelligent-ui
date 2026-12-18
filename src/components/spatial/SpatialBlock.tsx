import React, { useEffect, useMemo, useRef, useState } from 'react'
import { clamp, mapGeometry, type Point, type SpatialItem } from './geometry.js'
import { layoutEdges, minimumSpan, type Measurements } from './schematic-layout.js'

type MapItem = Extract<SpatialItem, { type: 'map' }>
type SchematicItem = Extract<SpatialItem, { type: 'schematic' }>
const center = { x: 50, y: 50 }
const arrows = new Map<string, Point>([
  ['ArrowUp', { x: 0, y: -1 }],
  ['ArrowDown', { x: 0, y: 1 }],
  ['ArrowLeft', { x: -1, y: 0 }],
  ['ArrowRight', { x: 1, y: 0 }],
])

function position(p: Point) {
  return { left: `${p.x}%`, top: `${p.y}%` }
}

// Keep drag deltas in canvas percentages even when the card resizes. Pointer
// capture keeps the gesture alive when the cursor leaves a small node.
function useDrag() {
  const drag = useRef<{ pointer: number; x: number; y: number; origin: Point; bounds: DOMRect } | null>(null)
  return (origin: Point, move: (p: Point) => void): React.HTMLAttributes<HTMLElement> => ({
    onPointerDown(event) {
      if (event.button !== 0 || !event.isPrimary) return
      const canvas = event.currentTarget.closest('.dsh-genui-spatial-canvas')
      if (!canvas) return
      const bounds = canvas.getBoundingClientRect()
      if (!bounds.width || !bounds.height) return
      event.currentTarget.setPointerCapture(event.pointerId)
      drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, origin, bounds }
    },
    onPointerMove(event) {
      const start = drag.current
      if (start?.pointer !== event.pointerId || !event.currentTarget.hasPointerCapture(event.pointerId)) return
      move({
        x: start.origin.x + ((event.clientX - start.x) * 100) / start.bounds.width,
        y: start.origin.y + ((event.clientY - start.y) * 100) / start.bounds.height,
      })
    },
    onLostPointerCapture(event) {
      if (drag.current?.pointer === event.pointerId) drag.current = null
    },
  })
}

function Choice({
  label,
  options,
  value,
  select,
}: {
  label: string
  options: string[]
  value: number
  select: (i: number) => void
}) {
  return (
    <select aria-label={label} value={value} onChange={event => select(Number(event.target.value))}>
      {options.map((name, i) => (
        <option key={i} value={i}>
          {name}
        </option>
      ))}
    </select>
  )
}

function degrees(value: number) {
  return `${Number(value.toFixed(7))}°`
}

function MapView({ item }: { item: MapItem }) {
  const { features, latitude, longitude } = useMemo(() => mapGeometry(item), [item])
  const [selection, setSelection] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [focus, setFocus] = useState(center)
  const drag = useDrag()
  const selected = features[selection] ?? features[0]!
  function pan(p: Point, scale = zoom) {
    const margin = 50 / scale
    setFocus({ x: clamp(p.x, margin, 100 - margin), y: clamp(p.y, margin, 100 - margin) })
  }
  function resize(next: number) {
    pan(zoom === 1 ? selected.center : focus, next)
    setZoom(next)
  }
  function select(i: number) {
    setSelection(i)
    pan(features[i]!.center)
  }
  const screen = (p: Point) => ({ x: 50 + (p.x - focus.x) * zoom, y: 50 + (p.y - focus.y) * zoom })
  const shape = (feature: typeof selected, i: number) => {
    const points = feature.points
      .map(screen)
      .map(p => `${p.x},${p.y}`)
      .join(' ')
    const props = {
      points,
      'data-selected': i === selection,
      // When zoomed, the canvas captures the pointer for panning. Select the
      // shape before capture so a large polygon can still be dragged across.
      onPointerDown: (event: React.PointerEvent) => {
        if (event.button === 0) setSelection(i)
      },
      onClick: () => setSelection(i),
    }
    return feature.kind === '区域' ? <polygon key={i} {...props} /> : <polyline key={i} {...props} />
  }
  return (
    <>
      <div className="dsh-genui-spatial-bar">
        <Choice
          label="选择地点、路线或区域"
          options={features.map(f => `${f.kind} · ${f.label}`)}
          value={selection}
          select={select}
        />
        <button type="button" aria-label="缩小" disabled={zoom === 1} onClick={() => resize(zoom / 2)}>
          −
        </button>
        <span>{zoom}×</span>
        <button type="button" aria-label="放大" disabled={zoom === 16} onClick={() => resize(zoom * 2)}>
          +
        </button>
        <button type="button" onClick={() => resize(1)}>
          全图
        </button>
      </div>
      <div
        className="dsh-genui-spatial-canvas"
        data-pan={zoom > 1}
        tabIndex={0}
        role="group"
        aria-label="经纬度图，放大后可用方向键平移"
        {...(zoom > 1
          ? drag({ x: -focus.x * zoom, y: -focus.y * zoom }, p => pan({ x: -p.x / zoom, y: -p.y / zoom }))
          : {})}
        onKeyDown={event => {
          const delta = arrows.get(event.key)
          if (!delta || zoom === 1) return
          event.preventDefault()
          pan({ x: focus.x + (delta.x * 15) / zoom, y: focus.y + (delta.y * 15) / zoom })
        }}
      >
        {item.grid &&
          [20, 40, 60, 80].map(tick => {
            const lat = latitude(focus.y + (tick - 50) / zoom)
            return (
              <React.Fragment key={tick}>
                <span className="dsh-genui-spatial-lng" style={{ left: `${tick}%` }}>
                  {degrees(longitude(focus.x + (tick - 50) / zoom))}
                </span>
                {Math.abs(lat) <= 90 && (
                  <span className="dsh-genui-spatial-lat" style={{ top: `${tick}%` }}>
                    {degrees(lat)}
                  </span>
                )}
              </React.Fragment>
            )
          })}
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
          {features.map((feature, i) => feature.kind === '区域' && shape(feature, i))}
          {features.map((feature, i) => feature.kind === '路线' && shape(feature, i))}
        </svg>
        {features.map((feature, i) => {
          if (!feature.location) return null
          const p = screen(feature.center)
          if (p.x < 0 || p.x > 100 || p.y < 0 || p.y > 100) return null
          return (
            <button
              type="button"
              key={i}
              className="dsh-genui-spatial-pin"
              aria-label={feature.label}
              title={feature.label}
              style={position(p)}
              aria-pressed={selection === i}
              onPointerDown={e => e.stopPropagation()}
              onClick={() => setSelection(i)}
            >
              <span data-side={p.x > 70 ? 'left' : 'right'}>{feature.label}</span>
            </button>
          )
        })}
      </div>
      <div aria-live="polite">
        <strong>{selected.label}</strong> ·{' '}
        {selected.location
          ? `纬度 ${degrees(selected.location.lat)}，经度 ${degrees(selected.location.lng)}`
          : `${selected.kind} · ${selected.points.length} 个坐标`}
        {selected.note && ` · ${selected.note}`}
      </div>
      <small>离线经纬度示意，北向上。连线仅按给定坐标绘制，不提供道路导航。放大后可拖动或用方向键平移。</small>
    </>
  )
}

function useSchematicSize(item: SchematicItem) {
  const canvas = useRef<HTMLDivElement>(null)
  const [measurement, setMeasurement] = useState<{
    item: SchematicItem
    sizes: Measurements
    overflow: boolean
    span: number
  }>()
  useEffect(() => {
    const root = canvas.current!
    const board = root.parentElement!
    const nodes = Array.from(root.querySelectorAll<HTMLElement>('.dsh-genui-spatial-node'))
    const labels = Array.from(root.querySelectorAll<HTMLElement>('.dsh-genui-spatial-edge'))
    const size = (el: HTMLElement) => ({ width: el.offsetWidth, height: el.offsetHeight })
    function measure() {
      if (!root.offsetWidth || !root.offsetHeight) return
      const buttons = nodes.map(size)
      const span = minimumSpan(item.nodes, buttons, root.offsetHeight)
      const width = Math.max(root.offsetWidth, span)
      setMeasurement({
        item,
        sizes: { canvas: { width, height: root.offsetHeight }, nodes: buttons, labels: labels.map(size) },
        span,
        overflow: width + 2 * root.offsetLeft > board.clientWidth + 1,
      })
    }
    measure()
    window.addEventListener('resize', measure)
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure)
    for (const el of [board, root, ...nodes, ...labels]) observer?.observe(el, { box: 'border-box' })
    return () => {
      window.removeEventListener('resize', measure)
      observer?.disconnect()
    }
  }, [item])
  return { canvas, ...(measurement?.item === item ? measurement : {}) }
}

function SchematicView({ item }: { item: SchematicItem }) {
  const [step, setStep] = useState(0)
  const [selection, setSelection] = useState(() =>
    Math.max(
      0,
      item.nodes.findIndex(node => node.id === item.steps[0]?.active[0]),
    ),
  )
  const [moved, setMoved] = useState(new Map<string, Point>())
  const { canvas, sizes, overflow, span } = useSchematicSize(item)
  const layout = useMemo(() => sizes && layoutEdges(item, moved, sizes), [item, moved, sizes])
  const drag = useDrag()
  const phase = item.steps[step]
  const active = new Set(phase?.active)
  const selected = item.nodes[selection] ?? item.nodes[0]!
  const points = new Map(item.nodes.map(node => [node.id, moved.get(node.id) ?? node]))
  const names = new Map(item.nodes.map(node => [node.id, node.label]))
  // Scroll only this board, never the surrounding conversation. Don't fight a drag.
  useEffect(() => {
    const root = canvas.current
    const node = root?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!overflow || !root || !node || node.matches(':active')) return
    const board = root.parentElement!
    const bounds = board.getBoundingClientRect()
    const rect = node.getBoundingClientRect()
    if (rect.left < bounds.left + 8 || rect.right > bounds.right - 8) {
      board.scrollLeft += (rect.left + rect.right - bounds.left - bounds.right) / 2
    }
  }, [canvas, selection, step, moved, sizes, overflow])
  function chooseStep(i: number) {
    setStep(i)
    setSelection(item.nodes.findIndex(node => node.id === item.steps[i]?.active[0]))
  }
  return (
    <>
      {phase && (
        <>
          <div className="dsh-genui-spatial-bar">
            <button type="button" disabled={step === 0} onClick={() => chooseStep(step - 1)}>
              上一步
            </button>
            <Choice
              label="选择步骤或状态"
              options={item.steps.map((s, i) => `${i + 1}. ${s.label}`)}
              value={step}
              select={chooseStep}
            />
            <button type="button" disabled={step === item.steps.length - 1} onClick={() => chooseStep(step + 1)}>
              下一步
            </button>
          </div>
          <div aria-live="polite">
            {phase.note ?? phase.label} · 高亮：{phase.active.map(id => names.get(id)).join('、')}
          </div>
        </>
      )}
      {overflow && <small>可左右滑动查看全图。</small>}
      <div className="dsh-genui-spatial-board">
        <div
          ref={canvas}
          className="dsh-genui-spatial-canvas"
          role="group"
          aria-label="可移动的示意图节点"
          style={{ minWidth: span }}
        >
          <svg aria-hidden="true">
            {item.edges.map((edge, i) => {
              const line = layout?.[i]
              if (!line) return null
              return (
                <g key={i} data-active={active.has(edge.from) && active.has(edge.to)}>
                  <path
                    d={`M${line.start.x},${line.start.y} ${line.bend ? `L${line.bend.x},${line.bend.y}` : ''} L${line.end.x},${line.end.y}`}
                  />
                  <polygon points={line.arrow} />
                </g>
              )
            })}
          </svg>
          {item.edges.map((edge, i) => {
            const label = layout?.[i]?.label
            return (
              <span
                key={i}
                className="dsh-genui-spatial-edge"
                aria-hidden="true"
                title={edge.label}
                style={label ? { left: label.x, top: label.y } : { left: '50%', top: '50%', visibility: 'hidden' }}
              >
                {edge.label}
              </span>
            )
          })}
          {item.nodes.map((node, i) => {
            const p = points.get(node.id)!
            function move(next: Point) {
              setMoved(previous => new Map(previous).set(node.id, { x: clamp(next.x), y: clamp(next.y) }))
              setSelection(i)
            }
            return (
              <button
                type="button"
                className="dsh-genui-spatial-node"
                key={node.id}
                style={position(p)}
                title={node.label}
                data-active={active.has(node.id)}
                aria-pressed={selection === i}
                onClick={() => setSelection(i)}
                {...drag(p, move)}
                onKeyDown={event => {
                  const delta = arrows.get(event.key)
                  if (!delta) return
                  event.preventDefault()
                  const stride = event.shiftKey ? 5 : 1
                  move({ x: p.x + delta.x * stride, y: p.y + delta.y * stride })
                }}
              >
                {node.label}
              </button>
            )
          })}
        </div>
      </div>
      {layout &&
        item.edges.map((edge, i) => {
          if (layout[i] && (!edge.label || layout[i]?.label)) return null
          return (
            <small key={i}>
              {names.get(edge.from)} → {names.get(edge.to)}
              {edge.label && ` · ${edge.label}`}
            </small>
          )
        })}
      <div className="dsh-genui-spatial-bar">
        <Choice label="查看节点说明" options={item.nodes.map(n => n.label)} value={selection} select={setSelection} />
        <button type="button" onClick={() => setMoved(new Map())}>
          恢复位置
        </button>
      </div>
      <div aria-live="polite">
        <strong>{selected.label}</strong>
        {selected.note && ` · ${selected.note}`}
        {moved.has(selected.id) && (
          <span>
            {' '}
            · 位置 ({Math.round(points.get(selected.id)!.x)}, {Math.round(points.get(selected.id)!.y)})
          </span>
        )}
        {item.edges
          .filter(edge => edge.from === selected.id || edge.to === selected.id)
          .map((edge, i) => (
            <div key={i}>
              {names.get(edge.from)} → {names.get(edge.to)}
              {edge.label && ` · ${edge.label}`}
            </div>
          ))}
      </div>
      <small>点击节点查看说明。拖动或用方向键移动节点，按住 Shift 可加大步长。</small>
    </>
  )
}

export function SpatialBlock({ item }: { item: SpatialItem }) {
  return (
    <div className="dsh-genui-spatial">
      {item.title && <div className="dsh-genui-block-title">{item.title}</div>}
      {item.type === 'map' ? <MapView item={item} /> : <SchematicView item={item} />}
    </div>
  )
}
