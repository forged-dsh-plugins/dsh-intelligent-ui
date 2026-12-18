import type { z } from 'zod'
import type { spatialSchemas } from '../../protocol/spatial.js'

export type SpatialItem = z.infer<(typeof spatialSchemas)[keyof typeof spatialSchemas]>
export type Point = { x: number; y: number }
type GeoPoint = { lat: number; lng: number }
type Feature = { kind: '地点' | '路线' | '区域'; label: string; note?: string; points: GeoPoint[] }

export function clamp(value: number, min = 0, max = 100) {
  return Math.min(max, Math.max(min, value))
}

function extent(values: number[]) {
  const min = Math.min(...values)
  const max = Math.max(...values)
  return { center: (min + max) / 2, span: max - min }
}

// Place the longitude seam in the largest empty arc, so 179°E and 179°W
// remain neighbours. A local equirectangular projection is enough for a grid.
function projection(points: GeoPoint[]) {
  const sorted = [...new Set(points.map(p => p.lng))].sort((a, b) => a - b)
  let start = sorted[0]!
  let largestGap = 360 + start - sorted[sorted.length - 1]!
  for (let i = 1; i < sorted.length; i++) {
    const gap = sorted[i]! - sorted[i - 1]!
    if (gap > largestGap) {
      start = sorted[i]!
      largestGap = gap
    }
  }
  const unwrap = (lng: number) => (lng < start ? lng + 360 : lng)
  const lon = extent(points.map(p => unwrap(p.lng)))
  const lat = extent(points.map(p => p.lat))
  const parallel = Math.max(0.01, Math.cos((lat.center * Math.PI) / 180))
  const height = Math.max(0.00001, lat.span / 0.68, (lon.span * parallel) / 1.48)
  const width = (height * 2) / parallel
  return {
    project: (p: GeoPoint) => ({
      x: 50 + ((unwrap(p.lng) - lon.center) * 100) / width,
      y: 50 - ((p.lat - lat.center) * 100) / height,
    }),
    longitude: (x: number) => {
      const value = lon.center + ((x - 50) * width) / 100
      return value - 360 * Math.floor((value + 180) / 360)
    },
    latitude: (y: number) => lat.center - ((y - 50) * height) / 100,
  }
}

export function mapGeometry(item: Extract<SpatialItem, { type: 'map' }>) {
  const byId = new Map(item.markers.map(marker => [marker.id, marker]))
  const resolve = (point: GeoPoint | string) => (typeof point === 'string' ? byId.get(point)! : point)
  const features: Feature[] = [
    ...item.markers.map(p => ({ ...p, kind: '地点' as const, points: [p] })),
    ...item.routes.map(p => ({ ...p, kind: '路线' as const, points: p.points.map(resolve) })),
    ...item.regions.map(p => ({ ...p, kind: '区域' as const, points: p.points.map(resolve) })),
  ]
  const { project, latitude, longitude } = projection(features.flatMap(f => f.points))
  return {
    latitude,
    longitude,
    features: features.map(feature => {
      const points = feature.points.map(project)
      const center = { x: extent(points.map(p => p.x)).center, y: extent(points.map(p => p.y)).center }
      return { ...feature, points, center, location: feature.kind === '地点' ? feature.points[0] : undefined }
    }),
  }
}
