import { z } from 'zod'

const id = z.string().trim().min(1).max(64)
const label = z.string().trim().min(1).max(80)
const note = z.string().trim().min(1).max(500).optional()
const title = z.string().trim().min(1).max(160).optional()
const location = z.strictObject({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) })
const point = z.union([id, location])
const path = (minimum: number) => z.strictObject({ label, points: z.array(point).min(minimum).max(128), note })

function uniqueIds(entries: { id: string }[], key: string, ctx: z.RefinementCtx) {
  const ids = new Set<string>()
  entries.forEach((entry, index) => {
    if (ids.has(entry.id)) ctx.addIssue({ code: 'custom', path: [key, index, 'id'], message: 'id 不能重复' })
    ids.add(entry.id)
  })
  return ids
}

const map = z
  .strictObject({
    type: z.literal('map'),
    title,
    markers: z.array(location.extend({ id, label, note })).max(64).default([]),
    routes: z.array(path(2)).max(12).default([]),
    regions: z.array(path(3)).max(12).default([]),
    grid: z.boolean().default(true),
  })
  .superRefine((item, ctx) => {
    if (!item.markers.length && !item.routes.length && !item.regions.length) {
      ctx.addIssue({ code: 'custom', message: '地图至少需要一个地点、一条路线或一个区域' })
    }
    uniqueIds(item.markers, 'markers', ctx)
    const byId = new Map(item.markers.map(marker => [marker.id, marker]))
    for (const key of ['routes', 'regions'] as const) {
      item[key].forEach((shape, i) => {
        const distinct = new Set<string>()
        shape.points.forEach((ref, j) => {
          const p = typeof ref === 'string' ? byId.get(ref) : ref
          if (p === undefined) {
            ctx.addIssue({ code: 'custom', path: [key, i, 'points', j], message: '请引用 markers 中已有的地点 id' })
          } else {
            distinct.add(`${p.lat},${p.lng === 180 ? -180 : p.lng}`)
          }
        })
        const min = key === 'routes' ? 2 : 3
        if (distinct.size < min) {
          ctx.addIssue({ code: 'custom', path: [key, i, 'points'], message: `至少需要 ${min} 个不同的坐标` })
        }
      })
    }
  })

const axis = z.number().min(0).max(100)
const schematic = z
  .strictObject({
    type: z.literal('schematic'),
    title,
    nodes: z
      .array(z.strictObject({ id, label, x: axis, y: axis, note }))
      .min(1)
      .max(40),
    edges: z
      .array(z.strictObject({ from: id, to: id, label: label.optional() }))
      .max(80)
      .default([]),
    steps: z
      .array(z.strictObject({ label, active: z.array(id).min(1).max(40), note }))
      .max(24)
      .default([]),
  })
  .superRefine((item, ctx) => {
    const ids = uniqueIds(item.nodes, 'nodes', ctx)
    item.edges.forEach((edge, i) => {
      for (const key of ['from', 'to'] as const) {
        if (!ids.has(edge[key])) ctx.addIssue({ code: 'custom', path: ['edges', i, key], message: '节点 id 不存在' })
      }
      if (edge.from === edge.to)
        ctx.addIssue({ code: 'custom', path: ['edges', i, 'to'], message: '连线两端请用不同节点' })
    })
    item.steps.forEach((step, i) => {
      step.active.forEach((ref, j) => {
        if (!ids.has(ref)) ctx.addIssue({ code: 'custom', path: ['steps', i, 'active', j], message: '节点 id 不存在' })
      })
    })
  })

export const spatialSchemas = { map, schematic } as const
