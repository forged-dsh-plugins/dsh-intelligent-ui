import * as limits from '../../protocol/limits.js'
import { INTERP_PATTERN, isObject, isText, safeHref } from '../../protocol/values.js'
import { enumOf } from '../../protocol/enums.js'
import { type Unknown, type LintRun, typeName, quoteList } from '../diagnostics.js'

/** Report fields the renderer does not know for this type. */
export function checkUnknownFields(
  raw: Unknown,
  type: string,
  known: readonly string[],
  path: string,
  run: LintRun,
): void {
  // Bound the repeated list of suggested fields even for very wide input objects.
  let reported = 0
  for (const key of Object.keys(raw)) {
    if (key !== 'type' && !known.includes(key)) {
      run.error(
        `${path}.${key}`,
        `${type} 不认识字段 "${key.slice(0, 48)}"。请删除或改用支持的字段：${quoteList(known)}`,
        'UNKNOWN_FIELD',
      )
      reported += 1
      if (reported === 8) break
    }
  }
}

/** Enum check: an off-menu value is silently ignored by the parser, so the card differs from intent. */
export function checkEnum(raw: Unknown, field: string, allowed: readonly string[], path: string, run: LintRun): void {
  const value = raw[field]
  if (value === undefined) return
  if (enumOf(value, allowed) !== undefined) return
  run.error(
    `${path}.${field}`,
    `${typeName(value)} 不是 ${field} 的合法取值。允许：${quoteList(allowed)}。渲染时这个字段会被忽略`,
    'INVALID_ENUM',
  )
}

/** Optional string-ish field. Non-string, non-finite-number values become empty. */
export function checkOptionalText(raw: Unknown, field: string, path: string, run: LintRun): void {
  const value = raw[field]
  if (value === undefined) return
  if (!isText(value)) {
    run.warn(`${path}.${field}`, `${field} 是${typeName(value)}，渲染时会被当成空字符串`)
  }
  checkTextLength(value, `${path}.${field}`, run)
}

export function checkTextLength(value: unknown, path: string, run: LintRun): void {
  if (typeof value === 'string' && value.length > limits.MAX_TEXT) {
    run.warn(path, `字符串超过 ${limits.MAX_TEXT} 字符，渲染时会被截断`)
  }
}

/** Booleans the parser reads as `raw.x === true` / `!== false`: wrong types fall to the default. */
export function checkBool(
  raw: Unknown,
  field: string,
  path: string,
  run: LintRun,
  whenTrue: string,
  whenFalse: string,
): void {
  const value = raw[field]
  if (value === undefined || typeof value === 'boolean') return
  run.warn(
    `${path}.${field}`,
    `${field} 是${typeName(value)}，不是布尔值，会被当成没写处理（true：${whenTrue}；false：${whenFalse}）`,
  )
}

/** Link fields go through `safeHref`: bad schemes silently render as plain text. */
export function checkHref(raw: Unknown, field: string, path: string, run: LintRun): void {
  const value = raw[field]
  if (value === undefined) return
  if (typeof value !== 'string' || value.trim() === '') {
    run.warn(`${path}.${field}`, `${field} 是${typeName(value)}，链接不生效，文字按纯文本渲染`)
    return
  }
  if (safeHref(value) !== undefined) return
  const trimmed = value.trim()
  run.error(
    `${path}.${field}`,
    `链接 "${trimmed.slice(0, 48)}" 的协议不在白名单里（只允许 http(s)、mailto、以 / 或 # 开头的站内地址），会退回纯文本`,
  )
}

/**
 * Collect `{{key}}` references from every string in the component. The
 * renderer interpolates a documented subset of positions; everywhere else the
 * literal {{key}} would show on screen, so the unknown-key warning holds for
 * the whole tree.
 */
export function collectDeep(value: unknown, path: string, run: LintRun): void {
  if (typeof value === 'string') {
    for (const match of value.matchAll(INTERP_PATTERN)) {
      const key = match[1]
      if (key !== undefined) run.interpolations.push({ key, path })
    }
    return
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      collectDeep(item, `${path}[${index}]`, run)
    })
    return
  }
  if (isObject(value)) {
    for (const [key, item] of Object.entries(value)) collectDeep(item, `${path}.${key}`, run)
  }
}

/** Item list entry points share the array-and-cap pattern. */
export function itemsOf(raw: Unknown, field: string, cap: number, path: string, run: LintRun): unknown[] {
  const value = raw[field]
  if (!Array.isArray(value)) {
    run.error(`${path}.${field}`, `${field} 是${typeName(value)}，需要数组`)
    return []
  }
  if (value.length > cap) {
    run.warn(`${path}.${field}`, `${field} 有 ${value.length} 项，最多保留前 ${cap} 项，其余会被丢弃`)
  }
  if (value.length === 0) run.error(`${path}.${field}`, `${field} 是空数组，整个组件会被丢弃`)
  return value.slice(0, cap)
}

/** Check an `items` entry object's unknown fields against a known list. */
export function checkItemFields(
  entry: Unknown,
  known: readonly string[],
  kind: string,
  path: string,
  run: LintRun,
): void {
  for (const key of Object.keys(entry)) {
    if (!known.includes(key)) {
      run.error(`${path}.${key}`, `${kind} 的这一项不认识字段 "${key}"，会被忽略。支持的字段：${quoteList(known)}`)
    }
  }
}
