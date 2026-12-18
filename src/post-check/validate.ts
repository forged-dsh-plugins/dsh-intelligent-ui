import * as limits from '../protocol/limits.js'
import { componentList, isObject, stateValue } from '../protocol/values.js'
import { normalizeGenUi, type GenUiBlock } from '../protocol/schema.js'
import { LintRun, typeName } from './diagnostics.js'
import { lintComponentList } from './walk.js'
import { initialFieldValue } from '../protocol/forms.js'
import { errorText } from '../protocol/formula.js'

/**
 * Lint one fence body. Each fence is its own card on the client, so it gets
 * its own state keys, component budget and diagram allowance.
 */
export function validateBody(source: string, pathPrefix: string | null): { run: LintRun; block?: GenUiBlock } {
  const run = new LintRun()
  const path = (rest: string): string => (pathPrefix === null ? rest : `${pathPrefix}.${rest}`)

  let parsed: unknown
  try {
    parsed = JSON.parse(source)
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : String(cause)
    const position = /position (\d+)/.exec(message)?.[1]
    let location = ''
    if (position !== undefined) {
      const before = source.slice(0, Number(position))
      const line = before.split('\n').length
      const column = Number(position) - before.lastIndexOf('\n')
      location = `（第 ${line} 行第 ${column} 列附近）`
    } else {
      const lineInfo = /line (\d+) column (\d+)/.exec(message)
      if (lineInfo !== null) location = `（第 ${lineInfo[1] ?? '?'} 行第 ${lineInfo[2] ?? '?'} 列附近）`
    }
    run.error(
      path('$'),
      `JSON 语法错误${location}：${message}。围栏里必须是合法 JSON，没有注释，没有结尾多余的逗号`,
      'INVALID_JSON',
    )
    return { run }
  }

  const list = componentList(parsed)
  if (list === null) {
    run.error(path('$'), '根对象不对。标准写法是 { "state": {}, "components": [] }，也可以直接写组件数组或单个组件')
    return { run }
  }

  if (isObject(parsed) && Array.isArray(parsed.components) && parsed.state !== undefined) {
    const state = parsed.state
    if (!isObject(state)) {
      run.warn(path('state'), `state 是${typeName(state)}，需要对象，会被忽略`)
    } else {
      for (const [key, value] of Object.entries(state)) {
        if (stateValue(value) !== undefined) {
          if (typeof value === 'string' && value.length > limits.MAX_TEXT) {
            run.warn(path(`state.${key}`), `字符串超过 ${limits.MAX_TEXT} 字符，会被截断`)
          }
        } else {
          run.warn(path(`state.${key}`), `值是${typeName(value)}，state 只存字符串、数字、布尔，这个键会被丢弃`)
        }
      }
    }
  }

  lintComponentList(list, path('components'), run)

  const parseResult = normalizeGenUi(parsed)
  if (!parseResult.ok) {
    run.error(path(parseResult.error.startsWith('computed：') ? 'computed' : '$'), parseResult.error)
    return { run }
  }
  const { state, computed } = parseResult.block
  const known = (key: string) => Object.hasOwn(state, key) || (computed !== undefined && Object.hasOwn(computed, key))
  for (const field of run.formFields) {
    try {
      initialFieldValue(field, state[field.stateKey])
    } catch (error) {
      run.error(path(`state.${field.stateKey}`), errorText(error))
    }
  }
  for (const { key, path: location } of run.formulaRefs) {
    if (!known(key)) run.error(location, `公式引用了不存在的变量 ${key}`)
  }
  for (const reference of run.interpolations) {
    if (!known(reference.key)) {
      run.warn(
        reference.path,
        `引用了 {{${reference.key}}}，但这张卡片的 state 里没有这个键，也没有控件的 stateKey 是它，页面上会原样显示 {{${reference.key}}}，要改 state 或改引用`,
      )
    }
  }

  // Drift guard: run the real parser on the same source and compare the
  // component count it keeps with what this walk predicted. A shortfall means
  // the validation rules and schema.ts have drifted apart — report that
  // loudly instead of waving a broken card through.
  const rendered = countParsedComponents(parseResult.block.components)
  if (rendered < run.alive) {
    run.error(
      path('$'),
      `本校验认为 ${run.alive} 个组件都能渲染，渲染器实际只保留 ${rendered} 个，校验规则和渲染器不同步，这份 JSON 请人工核对`,
    )
  }
  return { run, block: parseResult.block }
}

/** Count components in a parsed tree, containers' and panels' children included. */
function countParsedComponents(list: readonly unknown[]): number {
  let total = 0
  for (const entry of list) {
    if (!isObject(entry)) continue
    total += 1
    if (Array.isArray(entry.components)) total += countParsedComponents(entry.components)
    if (Array.isArray(entry.items)) {
      for (const panel of entry.items) {
        if (isObject(panel) && Array.isArray(panel.components)) {
          total += countParsedComponents(panel.components)
        }
      }
    }
  }
  return total
}
