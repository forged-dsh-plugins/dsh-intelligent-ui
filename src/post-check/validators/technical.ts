import * as limits from '../../protocol/limits.js'
import * as enums from '../../protocol/enums.js'
import { diffLineKind, isFiniteNumber, isObject, rangeOverlap, text } from '../../protocol/values.js'
import { enumOf } from '../../protocol/enums.js'
import { type Unknown, type LintRun, typeName } from '../diagnostics.js'
import { checkEnum, checkOptionalText, checkTextLength, checkBool, checkItemFields } from './common.js'

export function lintTerminal(raw: Unknown, path: string, run: LintRun): boolean {
  checkOptionalText(raw, 'title', path, run)
  checkOptionalText(raw, 'prompt', path, run)
  checkBool(raw, 'copy', path, run, '显示复制按钮（默认）', '隐藏复制按钮')
  if (!Array.isArray(raw.lines) || raw.lines.length === 0) {
    run.error(`${path}.lines`, `lines 是${typeName(raw.lines)}，需要 [{ kind, text }] 数组，整个 terminal 会被丢弃`)
    return false
  }
  if (raw.lines.length > limits.MAX_TERMINAL_LINES) {
    run.warn(`${path}.lines`, `lines 有 ${raw.lines.length} 行，最多保留前 ${limits.MAX_TERMINAL_LINES} 行`)
  }
  let alive = 0
  raw.lines.slice(0, limits.MAX_TERMINAL_LINES).forEach((entry, index) => {
    const linePath = `${path}.lines[${index}]`
    if (!isObject(entry)) {
      run.error(linePath, `这一行是${typeName(entry)}，需要 { kind, text }，会被丢弃`)
      return
    }
    checkItemFields(entry, ['kind', 'text'], 'terminal 行', linePath, run)
    if (text(entry.text) === '') {
      run.warn(`${linePath}.text`, `text 为空，这一行会被丢弃`)
      return
    }
    checkEnum(entry, 'kind', enums.TERMINAL_KINDS, linePath, run)
    alive += 1
  })
  if (alive === 0) {
    run.error(path, 'terminal 没有任何可用行，整个组件会被丢弃')
    return false
  }
  return true
}

export function lintDiagram(raw: Unknown, path: string, run: LintRun): boolean {
  checkOptionalText(raw, 'title', path, run)
  if (text(raw.format, 'mermaid').toLowerCase() !== 'mermaid') {
    run.error(`${path}.format`, `format 是${typeName(raw.format)}，只支持 "mermaid"，整个 diagram 会被丢弃`)
    return false
  }
  if (text(raw.source) === '') {
    run.error(`${path}.source`, `source 是${typeName(raw.source)}，为空，整个 diagram 会被丢弃`)
    return false
  }
  checkTextLength(raw.source, `${path}.source`, run)
  return true
}

export function lintDiff(raw: Unknown, path: string, run: LintRun): boolean {
  checkOptionalText(raw, 'filename', path, run)
  checkOptionalText(raw, 'language', path, run)
  checkBool(raw, 'copy', path, run, '显示复制按钮（默认）', '隐藏复制按钮')
  if (!Array.isArray(raw.hunks) || raw.hunks.length === 0) {
    run.error(`${path}.hunks`, `hunks 是${typeName(raw.hunks)}，需要 [{ header, lines }] 数组，整个 diff 会被丢弃`)
    return false
  }
  if (raw.hunks.length > limits.MAX_DIFF_HUNKS) {
    run.warn(`${path}.hunks`, `hunks 有 ${raw.hunks.length} 个，最多保留前 ${limits.MAX_DIFF_HUNKS} 个`)
  }
  let totalLines = 0
  let aliveHunks = 0
  raw.hunks.slice(0, limits.MAX_DIFF_HUNKS).forEach((entry, index) => {
    const hunkPath = `${path}.hunks[${index}]`
    if (!isObject(entry)) {
      run.error(hunkPath, `hunk 是${typeName(entry)}，需要对象，会被丢弃`)
      return
    }
    checkItemFields(entry, ['header', 'lines'], 'hunk', hunkPath, run)
    if (!Array.isArray(entry.lines) || entry.lines.length === 0) {
      run.warn(hunkPath, 'lines 为空，这个 hunk 会被丢弃')
      return
    }
    let aliveLines = 0
    entry.lines.forEach((line, lineIndex) => {
      const linePath = `${hunkPath}.lines[${lineIndex}]`
      if (!isObject(line)) {
        run.error(linePath, `这一行是${typeName(line)}，需要 { kind, text }，会被丢弃`)
        return
      }
      checkItemFields(line, ['kind', 'text'], 'diff 行', linePath, run)
      if (diffLineKind(line.kind) === null) {
        run.error(`${linePath}.kind`, `kind 是${typeName(line.kind)}，允许 add、del、ctx，这一行会被丢弃`)
        return
      }
      if (text(line.text) === '') {
        run.warn(`${linePath}.text`, 'text 为空，这一行会被丢弃')
        return
      }
      aliveLines += 1
    })
    totalLines += entry.lines.length
    if (aliveLines > 0) aliveHunks += 1
  })
  if (aliveHunks === 0) {
    run.error(path, 'diff 没有任何可用 hunk，整个组件会被丢弃')
    return false
  }
  if (totalLines > limits.MAX_DIFF_LINES) {
    run.warn(path, `总行数 ${totalLines} 超过 ${limits.MAX_DIFF_LINES}，多出的行会被丢弃`)
  }
  return true
}

export function lintRangeMap(raw: Unknown, path: string, run: LintRun): boolean {
  checkOptionalText(raw, 'title', path, run)
  checkOptionalText(raw, 'unit', path, run)
  if (!isFiniteNumber(raw.total) || raw.total <= 0) {
    run.error(`${path}.total`, `total 是${typeName(raw.total)}，必须是大于 0 的数字，整个 range-map 会被丢弃`)
    return false
  }
  if (!Array.isArray(raw.segments) || raw.segments.length === 0) {
    run.error(`${path}.segments`, `segments 是${typeName(raw.segments)}，需要数组，整个 range-map 会被丢弃`)
    return false
  }
  if (raw.segments.length > limits.MAX_RANGE_SEGMENTS) {
    run.warn(`${path}.segments`, `segments 有 ${raw.segments.length} 段，最多保留前 ${limits.MAX_RANGE_SEGMENTS} 段`)
  }
  const segments: Array<{ offset: number; length: number; label: string }> = []
  raw.segments.slice(0, limits.MAX_RANGE_SEGMENTS).forEach((entry, index) => {
    const segPath = `${path}.segments[${index}]`
    if (!isObject(entry)) {
      run.error(segPath, `段是${typeName(entry)}，需要对象，会被丢弃`)
      return
    }
    checkItemFields(entry, ['offset', 'length', 'label', 'tone', 'note'], '段', segPath, run)
    if (!isFiniteNumber(entry.offset) || entry.offset < 0) {
      run.error(`${segPath}.offset`, `offset 是${typeName(entry.offset)}，需要不小于 0 的数字，这段会被丢弃`)
      return
    }
    if (!isFiniteNumber(entry.length) || entry.length <= 0) {
      run.error(`${segPath}.length`, `length 是${typeName(entry.length)}，需要大于 0 的数字，这段会被丢弃`)
      return
    }
    if (text(entry.label) === '') {
      run.error(`${segPath}.label`, `label 是${typeName(entry.label)}，为空，这段会被丢弃`)
      return
    }
    checkEnum(entry, 'tone', enums.CHIP_TONE, segPath, run)
    segments.push({ offset: entry.offset, length: entry.length, label: text(entry.label) })
  })
  if (segments.length === 0) {
    run.error(path, 'range-map 没有任何可用段，整个组件会被丢弃')
    return false
  }
  const overlap = rangeOverlap(segments)
  if (overlap !== undefined) run.error(path, `段${overlap}，渲染器会放弃画条形图，改为显示数据表`)
  return true
}

export function lintFlow(raw: Unknown, path: string, run: LintRun): boolean {
  checkOptionalText(raw, 'title', path, run)
  if (raw.direction !== undefined && enumOf(raw.direction, enums.FLOW_DIRECTIONS) === undefined) {
    run.warn(`${path}.direction`, `direction 是${typeName(raw.direction)}，只认 LR 和 TB，按 LR 渲染`)
  }
  if (!Array.isArray(raw.layers) || raw.layers.length === 0) {
    run.error(`${path}.layers`, `layers 是${typeName(raw.layers)}，需要二维数组，整个 flow 会被丢弃`)
    return false
  }
  if (raw.layers.length > limits.MAX_FLOW_LAYERS) {
    run.warn(`${path}.layers`, `layers 有 ${raw.layers.length} 层，最多保留前 ${limits.MAX_FLOW_LAYERS} 层`)
  }
  const seen = new Set<string>()
  let clipped = false
  let emptyLayer = false
  raw.layers.slice(0, limits.MAX_FLOW_LAYERS).forEach((layer, layerIndex) => {
    const layerPath = `${path}.layers[${layerIndex}]`
    if (!Array.isArray(layer)) {
      run.error(layerPath, `这一层是${typeName(layer)}，需要节点数组`)
      emptyLayer = true
      return
    }
    if (layer.length > limits.MAX_FLOW_NODES_PER_LAYER) {
      run.warn(layerPath, `这一层有 ${layer.length} 个节点，最多保留 ${limits.MAX_FLOW_NODES_PER_LAYER} 个`)
    }
    let aliveInLayer = 0
    for (const [index, node] of layer.slice(0, limits.MAX_FLOW_NODES_PER_LAYER).entries()) {
      if (seen.size >= limits.MAX_FLOW_NODES) {
        clipped = true
        break
      }
      const nodePath = `${layerPath}[${index}]`
      if (!isObject(node)) {
        run.error(nodePath, `节点是${typeName(node)}，需要对象，会被丢弃`)
        continue
      }
      checkItemFields(node, ['id', 'label', 'note', 'state', 'badge'], 'flow 节点', nodePath, run)
      const id = text(node.id)
      if (id === '') {
        run.error(`${nodePath}.id`, `id 是${typeName(node.id)}，为空，这个节点会被丢弃`)
        continue
      }
      if (text(node.label, id) === '') {
        run.error(`${nodePath}.label`, 'label 是空字符串，这个节点会被丢弃')
        continue
      }
      if (seen.has(id)) {
        run.error(`${nodePath}.id`, `节点 id "${id}" 重复，后出现的这个会被丢弃`)
        continue
      }
      checkEnum(node, 'state', enums.TREE_STATE, nodePath, run)
      seen.add(id)
      aliveInLayer += 1
    }
    if (aliveInLayer === 0) emptyLayer = true
  })
  if (clipped) run.warn(`${path}.layers`, `节点总数超过 ${limits.MAX_FLOW_NODES}，多出的不渲染`)
  if (seen.size === 0) {
    run.error(path, 'flow 没有任何可用节点，整个组件会被丢弃')
    return false
  }
  if (emptyLayer) {
    run.warn(path, '有空层，渲染器会在卡片上提示结构错误')
  }
  if (raw.edges !== undefined) {
    if (!Array.isArray(raw.edges)) {
      run.error(`${path}.edges`, `edges 是${typeName(raw.edges)}，需要数组`)
    } else {
      if (raw.edges.length > limits.MAX_FLOW_EDGES)
        run.warn(`${path}.edges`, `edges 有 ${raw.edges.length} 条，最多保留 ${limits.MAX_FLOW_EDGES} 条`)
      raw.edges.slice(0, limits.MAX_FLOW_EDGES).forEach((entry, index) => {
        const edgePath = `${path}.edges[${index}]`
        if (!isObject(entry)) {
          run.error(edgePath, `边是${typeName(entry)}，需要 { from, to }，会被丢弃`)
          return
        }
        checkItemFields(entry, ['from', 'to', 'label', 'kind'], '边', edgePath, run)
        const from = text(entry.from)
        const to = text(entry.to)
        if (from === '' || to === '') {
          run.error(edgePath, 'from 或 to 为空，这条边会被丢弃')
          return
        }
        if (!seen.has(from) || !seen.has(to)) {
          run.error(edgePath, `边 "${from} → ${to}" 指向不存在的节点 id，这条边会被丢弃，卡片会提示结构错误`)
          return
        }
        if (entry.kind !== undefined && enumOf(entry.kind, enums.EDGE_KINDS) === undefined) {
          run.warn(`${edgePath}.kind`, `kind 是${typeName(entry.kind)}，只认 solid 和 dashed，按 solid 画`)
        }
      })
    }
  }
  return true
}
