/**
 * Layout checks for hand-authored draw.io XML.
 *
 * A model placing boxes by coordinates gets layouts wrong in predictable
 * ways: overlapping boxes, nodes hanging off the page, edges pointing at
 * nothing, duplicated ids. These checks are advisory — the diagram still
 * renders — but the card shows exactly what looks wrong.
 */
export interface DrawioIssue {
  level: 'error' | 'warning'
  message: string
}

export interface DrawioLintResult {
  issues: DrawioIssue[]
  /** Vertices found, for the summary line. */
  vertices: number
  /** Edges found. */
  edges: number
}

interface Rect {
  id: string
  label: string
  x: number
  y: number
  width: number
  height: number
}

const MAX_OVERLAP_CHECK = 120
const OVERLAP_RATIO = 0.2

function numberAttr(element: Element, name: string, fallback?: number): number | undefined {
  const raw = element.getAttribute(name)
  if (raw === null) return fallback
  const value = Number(raw)
  return Number.isFinite(value) ? value : fallback
}

function shortLabel(cell: Element): string {
  const value = (cell.getAttribute('value') ?? '').replace(/<[^>]*>/g, '').trim()
  const id = cell.getAttribute('id') ?? '?'
  return value === '' ? id : `${id}（${value.slice(0, 24)}）`
}

function overlapArea(a: Rect, b: Rect): number {
  const x = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
  const y = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))
  return x * y
}

/**
 * Check one fence body.
 *
 * @param source - raw XML: `mxGraphModel` or an `mxfile` wrapper.
 * @returns issues in document order, most structural first.
 */
export function lintDrawio(source: string): DrawioLintResult {
  const issues: DrawioIssue[] = []
  if (typeof DOMParser === 'undefined') return { issues, vertices: 0, edges: 0 }
  let doc: Document
  try {
    doc = new DOMParser().parseFromString(source, 'application/xml')
  } catch {
    return { issues: [{ level: 'error', message: 'XML 解析失败' }], vertices: 0, edges: 0 }
  }
  if (doc.querySelector('parsererror') !== null) {
    return { issues: [{ level: 'error', message: 'XML 格式不对，解析器报了错' }], vertices: 0, edges: 0 }
  }
  const model = doc.querySelector('mxGraphModel')
  if (model === null) {
    return {
      issues: [{ level: 'error', message: '找不到 mxGraphModel，drawio 的图要从它开始' }],
      vertices: 0,
      edges: 0,
    }
  }

  const pageWidth = numberAttr(model, 'pageWidth', 0) ?? 0
  const pageHeight = numberAttr(model, 'pageHeight', 0) ?? 0
  const cells = Array.from(model.querySelectorAll('mxCell'))
  const ids = new Set<string>()
  const vertices: Rect[] = []
  const edges: Array<{ id: string; source: string | null; target: string | null }> = []

  for (const cell of cells) {
    const id = cell.getAttribute('id')
    if (id === null) {
      issues.push({ level: 'error', message: '有节点缺少 id' })
      continue
    }
    if (ids.has(id)) issues.push({ level: 'error', message: `id 重复：${id}` })
    ids.add(id)
    if (cell.getAttribute('vertex') === '1') {
      const geometry = cell.querySelector('mxGeometry')
      if (geometry === null) {
        issues.push({ level: 'error', message: `节点 ${shortLabel(cell)} 没有 geometry` })
        continue
      }
      const x = numberAttr(geometry, 'x')
      const y = numberAttr(geometry, 'y')
      const width = numberAttr(geometry, 'width')
      const height = numberAttr(geometry, 'height')
      if (x === undefined || y === undefined || width === undefined || height === undefined) {
        issues.push({ level: 'error', message: `节点 ${shortLabel(cell)} 的坐标或尺寸不是数字` })
        continue
      }
      vertices.push({ id, label: shortLabel(cell), x, y, width, height })
    } else if (cell.getAttribute('edge') === '1') {
      edges.push({ id, source: cell.getAttribute('source'), target: cell.getAttribute('target') })
    }
  }

  for (const edge of edges) {
    for (const [name, value] of [
      ['source', edge.source],
      ['target', edge.target],
    ] as const) {
      if (value !== null && !ids.has(value)) {
        issues.push({ level: 'error', message: `连线 ${edge.id} 的 ${name} 指向不存在的节点 ${value}` })
      }
    }
  }

  if (pageWidth > 0 && pageHeight > 0) {
    for (const rect of vertices) {
      if (rect.x < -1 || rect.y < -1 || rect.x + rect.width > pageWidth + 1 || rect.y + rect.height > pageHeight + 1) {
        issues.push({ level: 'warning', message: `节点 ${rect.label} 超出画布 ${pageWidth}×${pageHeight}` })
      }
    }
  }

  if (vertices.length > 1 && vertices.length <= MAX_OVERLAP_CHECK) {
    for (let i = 0; i < vertices.length; i += 1) {
      for (let j = i + 1; j < vertices.length; j += 1) {
        const a = vertices[i]
        const b = vertices[j]
        if (a === undefined || b === undefined) continue
        const area = overlapArea(a, b)
        const smaller = Math.min(a.width * a.height, b.width * b.height)
        if (smaller > 0 && area / smaller >= OVERLAP_RATIO) {
          issues.push({ level: 'warning', message: `节点重叠：${a.label} 和 ${b.label}` })
        }
      }
    }
  } else if (vertices.length > MAX_OVERLAP_CHECK) {
    issues.push({ level: 'warning', message: `节点超过 ${MAX_OVERLAP_CHECK} 个，跳过重叠检查` })
  }

  const errors = issues.filter(issue => issue.level === 'error')
  const warnings = issues.filter(issue => issue.level === 'warning')
  return {
    issues: [...errors, ...warnings].slice(0, 20),
    vertices: vertices.length,
    edges: edges.length,
  }
}
