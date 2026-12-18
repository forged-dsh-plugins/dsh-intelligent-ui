import { scanFences, type Fence } from '../protocol/fences.js'
import type { GenUiBlock } from '../protocol/types.js'
import type { GenUiLintReport } from './diagnostics.js'
import { validateBody } from './validate.js'

export type { GenUiLintDiagnostic, GenUiLintReport } from './diagnostics.js'

/** A renderer may use only the exact block that passed the checks. */
interface Validation {
  report: GenUiLintReport
  block?: GenUiBlock
}

function rejected(message: string, path = '$', fences = 1): GenUiLintReport {
  return { ok: false, fences, components: 0, errors: [{ path, message }], warnings: [] }
}

function inspectBody(source: string, prefix: string | null, requireContent: boolean): Validation {
  try {
    const { run, block } = validateBody(source, prefix)
    if (requireContent && !run.errors.length && !block?.components.length) {
      run.error('components', '没有可渲染的组件。请在 components 中提供至少一个有效组件')
    }
    const { components, errors, warnings } = run
    const report = { ok: errors.length === 0, fences: 1, components, errors, warnings }
    return report.ok && block ? { report, block } : { report }
  } catch (error) {
    // Malformed or deeply nested inputs must not disable the rest of the reply.
    const reason =
      error instanceof RangeError ? '输入嵌套过深或超出处理上限，请简化组件层级' : '检查器发生异常，请简化内容后重试'
    return { report: rejected(`无法完成校验：${reason}`, prefix ? `${prefix}.$` : '$') }
  }
}

/** Strict post-check. Do not interpret a card body as a new Markdown document. */
export function validateGenUiFence(fence: Fence): Validation {
  if (fence.lang !== 'genui') return { report: rejected('围栏语言必须是 genui') }
  if (!fence.closed) return { report: rejected('genui 围栏未闭合。请用与开头相同的标记单独一行结束围栏') }
  if (!fence.code.trim()) return { report: rejected('genui 围栏为空。请提供包含 components 的 JSON') }
  return inspectBody(fence.code, null, true)
}

export function checkGenUiFence(fence: Fence): GenUiLintReport {
  return validateGenUiFence(fence).report
}

/** Preflight accepts bare JSON or a draft with still-open fences. */
export function lintGenUiSource(source: string): GenUiLintReport {
  if (!source.trim()) return rejected('输入是空的。把 genui 围栏里的 JSON 原文（或整段回复草稿）发过来', '$', 0)
  const fences = scanFences(source)
  if (fences.length === 0) return inspectBody(source.trim(), null, false).report
  const cards = fences.filter(fence => fence.lang === 'genui')
  const result: GenUiLintReport = { ok: true, fences: cards.length, components: 0, errors: [], warnings: [] }
  for (const [index, card] of cards.entries()) {
    const prefix = cards.length > 1 ? `fence[${index + 1}]` : null
    const { report } = inspectBody(card.code, prefix, false)
    result.components += report.components
    for (const error of report.errors) result.errors.push(error)
    for (const warning of report.warnings) result.warnings.push(warning)
  }
  result.ok = result.errors.length === 0
  return result
}
