import * as limits from '../../protocol/limits.js'
import * as enums from '../../protocol/enums.js'
import { isFiniteNumber, isObject, isText, safeImageSrc, text, WIDTH_PATTERN } from '../../protocol/values.js'
import { type Unknown, type LintRun, typeName } from '../diagnostics.js'
import { checkEnum, checkOptionalText, checkTextLength, checkBool, checkHref, checkItemFields } from './common.js'

export function lintCode(raw: Unknown, path: string, run: LintRun): boolean {
  checkOptionalText(raw, 'language', path, run)
  checkOptionalText(raw, 'filename', path, run)
  checkBool(raw, 'lineNumbers', path, run, '显示行号（默认）', '隐藏行号')
  checkBool(raw, 'wrap', path, run, '长行折行', '横向滚动（默认）')
  checkBool(raw, 'copy', path, run, '显示复制按钮（默认）', '隐藏复制按钮')
  if (!Array.isArray(raw.lines) || raw.lines.length === 0) {
    run.error(`${path}.lines`, `lines 是${typeName(raw.lines)}，需要字符串数组（每行一个元素），整个 code 会被丢弃`)
    return false
  }
  if (raw.lines.length > limits.MAX_CODE_LINES) {
    run.warn(`${path}.lines`, `lines 有 ${raw.lines.length} 行，最多保留前 ${limits.MAX_CODE_LINES} 行`)
  }
  const lineCount = Math.min(raw.lines.length, limits.MAX_CODE_LINES)
  const badLines = raw.lines.slice(0, lineCount).filter(line => !isText(line)).length
  if (badLines > 0) run.warn(`${path}.lines`, `有 ${badLines} 行不是字符串，会渲染成空行`)
  const longLines = raw.lines.filter(line => typeof line === 'string' && line.length > limits.MAX_TEXT).length
  if (longLines > 0) run.warn(`${path}.lines`, `有 ${longLines} 行超过 ${limits.MAX_TEXT} 字符，会被截断`)
  if (raw.highlight !== undefined) {
    if (!Array.isArray(raw.highlight)) {
      run.warn(`${path}.highlight`, `highlight 是${typeName(raw.highlight)}，需要行号数组`)
    } else {
      const bad = raw.highlight.filter(n => !isFiniteNumber(n) || n < 1 || n > lineCount)
      if (bad.length > 0)
        run.warn(`${path}.highlight`, `有 ${bad.length} 个行号不在 1–${lineCount} 范围内，这些高亮会被丢弃`)
      if (raw.highlight.length > limits.MAX_CODE_HIGHLIGHT)
        run.warn(
          `${path}.highlight`,
          `highlight 有 ${raw.highlight.length} 个，最多保留 ${limits.MAX_CODE_HIGHLIGHT} 个`,
        )
    }
  }
  if (raw.annotations !== undefined) {
    if (!Array.isArray(raw.annotations)) {
      run.warn(`${path}.annotations`, `annotations 是${typeName(raw.annotations)}，需要 { line, text } 数组`)
    } else {
      if (raw.annotations.length > limits.MAX_CODE_ANNOTATIONS)
        run.warn(
          `${path}.annotations`,
          `annotations 有 ${raw.annotations.length} 条，最多保留 ${limits.MAX_CODE_ANNOTATIONS} 条`,
        )
      raw.annotations.slice(0, limits.MAX_CODE_ANNOTATIONS).forEach((entry, index) => {
        const notePath = `${path}.annotations[${index}]`
        if (!isObject(entry)) {
          run.warn(notePath, `这一条是${typeName(entry)}，会被丢弃`)
          return
        }
        checkItemFields(entry, ['line', 'text'], 'annotation', notePath, run)
        if (!isFiniteNumber(entry.line) || entry.line < 1 || entry.line > lineCount) {
          run.warn(`${notePath}.line`, `line 是${typeName(entry.line)}，不在 1–${lineCount} 范围内，这条批注会被丢弃`)
        }
      })
    }
  }
  return true
}

function lintTreeNodes(nodes: unknown, path: string, run: LintRun): boolean {
  if (!Array.isArray(nodes)) {
    run.error(`${path}`, `nodes 是${typeName(nodes)}，需要数组，整个 tree 会被丢弃`)
    return false
  }
  if (nodes.length === 0) {
    run.error(`${path}`, 'nodes 是空数组，整个 tree 会被丢弃')
    return false
  }
  let count = 0
  let clipped = false
  const walk = (list: unknown[], listPath: string, depth: number): void => {
    list.forEach((entry, index) => {
      const nodePath = `${listPath}[${index}]`
      if (count >= limits.MAX_TREE_NODES) {
        clipped = true
        return
      }
      if (!isObject(entry)) {
        run.error(nodePath, `节点是${typeName(entry)}，会被丢弃`)
        return
      }
      checkItemFields(
        entry,
        ['label', 'name', 'note', 'state', 'badge', 'href', 'open', 'children'],
        'tree 节点',
        nodePath,
        run,
      )
      if (text(entry.label, text(entry.name)) === '') {
        run.error(nodePath, 'label 为空（name 别名也为空），这个节点连同子树会被丢弃')
        return
      }
      count += 1
      checkEnum(entry, 'state', enums.TREE_STATE, nodePath, run)
      checkHref(entry, 'href', nodePath, run)
      if (entry.children !== undefined && !Array.isArray(entry.children)) {
        run.warn(`${nodePath}.children`, `children 是${typeName(entry.children)}，需要数组，子树不渲染`)
      } else if (Array.isArray(entry.children) && depth + 1 < limits.MAX_TREE_DEPTH) {
        walk(entry.children, `${nodePath}.children`, depth + 1)
      } else if (Array.isArray(entry.children) && entry.children.length > 0) {
        run.warn(`${nodePath}.children`, `嵌套超过 ${limits.MAX_TREE_DEPTH} 层，更深的子树不渲染`)
      }
    })
  }
  walk(nodes, path, 0)
  if (clipped) {
    run.warn(path, `节点总数超过 ${limits.MAX_TREE_NODES}，多出的不渲染`)
  }
  return count > 0
}

export function lintTree(raw: Unknown, path: string, run: LintRun): boolean {
  checkOptionalText(raw, 'title', path, run)
  const alive = lintTreeNodes(raw.nodes, `${path}.nodes`, run)
  if (raw.defaultOpenDepth !== undefined && !isFiniteNumber(raw.defaultOpenDepth)) {
    run.warn(`${path}.defaultOpenDepth`, `defaultOpenDepth 是${typeName(raw.defaultOpenDepth)}，按默认值 2 处理`)
  }
  checkBool(raw, 'mono', path, run, '等宽字体（默认）', '正文字体')
  checkBool(raw, 'compact', path, run, '紧凑行距', '常规行距（默认）')
  return alive
}

export function lintImage(raw: Unknown, path: string, run: LintRun): boolean {
  checkOptionalText(raw, 'alt', path, run)
  checkOptionalText(raw, 'caption', path, run)
  const src = safeImageSrc(raw.src)
  if (src === undefined) {
    run.error(
      `${path}.src`,
      `src 是${typeName(raw.src)}，只允许 http(s) 地址或以 / 、./ 开头的站内路径（data: 一律不渲染），整个 image 会被丢弃`,
    )
    return false
  }
  if (src.startsWith('/') && !src.startsWith('//')) {
    run.warn(`${path}.src`, '站内绝对路径要求页面本身提供这个文件，外部地址通常取不到')
  }
  if (raw.width !== undefined && (typeof raw.width !== 'string' || !WIDTH_PATTERN.test(raw.width.trim()))) {
    run.warn(`${path}.width`, `width 是${typeName(raw.width)}，只接受 "60%" 或 "300px" 这样的写法，否则忽略`)
  }
  return true
}

export function lintQuote(raw: Unknown, path: string, run: LintRun): boolean {
  if (text(raw.text) === '') {
    run.error(`${path}.text`, `text 是${typeName(raw.text)}，为空，整个 quote 会被丢弃`)
    return false
  }
  checkTextLength(raw.text, `${path}.text`, run)
  checkOptionalText(raw, 'source', path, run)
  checkHref(raw, 'href', path, run)
  return true
}

export function lintMath(raw: Unknown, path: string, run: LintRun): boolean {
  if (text(raw.tex) === '') {
    run.error(`${path}.tex`, `tex 是${typeName(raw.tex)}，为空，整个 math 会被丢弃`)
    return false
  }
  checkTextLength(raw.tex, `${path}.tex`, run)
  checkBool(raw, 'display', path, run, '独占一行（默认）', '行内排版')
  return true
}

export function lintPreview(raw: Unknown, path: string, run: LintRun): boolean {
  checkOptionalText(raw, 'title', path, run)
  const source = isText(raw.source) ? raw.source : raw.html
  if (text(source) === '') {
    run.error(`${path}.source`, `source 是${typeName(source)}，为空，整个 preview 会被丢弃`)
    return false
  }
  checkTextLength(source, `${path}.source`, run)
  if (raw.height !== undefined && !isFiniteNumber(raw.height)) {
    run.warn(
      `${path}.height`,
      `height 是${typeName(raw.height)}，需要数字（像素），按默认 ${limits.DEFAULT_PREVIEW_HEIGHT} 处理`,
    )
  } else if (
    isFiniteNumber(raw.height) &&
    (Math.round(raw.height) < limits.MIN_PREVIEW_HEIGHT || Math.round(raw.height) > limits.MAX_PREVIEW_HEIGHT)
  ) {
    run.warn(
      `${path}.height`,
      `height 是 ${raw.height}，会被夹到 ${limits.MIN_PREVIEW_HEIGHT}–${limits.MAX_PREVIEW_HEIGHT} 范围内`,
    )
  }
  checkBool(raw, 'interactive', path, run, '允许运行脚本（默认）', '纯静态')
  return true
}
