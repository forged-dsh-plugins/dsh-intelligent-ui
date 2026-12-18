import * as limits from '../protocol/limits.js'
import type { FormField } from '../protocol/forms.js'

export interface GenUiLintDiagnostic {
  code?: string
  component?: string
  /** JSON path of the offending value, e.g. `components[2].tone`. */
  path: string
  /** What the renderer will do and why, with allowed values when relevant. */
  message: string
}

export interface GenUiLintReport {
  /** False when at least one error was found. Warnings do not block. */
  ok: boolean
  /** Number of genui fence bodies examined (1 when the input is bare JSON). */
  fences: number
  /** Components in the input, containers and children included. */
  components: number
  errors: GenUiLintDiagnostic[]
  warnings: GenUiLintDiagnostic[]
}

export type Unknown = Record<string, unknown>

/** One lint run's bookkeeping. */
export class LintRun {
  readonly errors: GenUiLintDiagnostic[] = []
  readonly warnings: GenUiLintDiagnostic[] = []
  /** `{{key}}` references found in interpolatable positions. */
  readonly interpolations: Array<{ key: string; path: string }> = []
  readonly formulaRefs: Array<{ key: string; path: string }> = []
  readonly formFields: FormField[] = []
  components = 0
  /** Components this walk predicts will render (one fence = one card). */
  alive = 0
  /** Component budget, spent in parse order so the count matches the parser. */
  budget = limits.MAX_COMPONENTS
  diagrams = 0
  warnedBudget = false
  warnedFlatten = false

  error(path: string, message: string, code = 'INVALID_FIELD'): void {
    this.errors.push({ path, message, code })
  }

  warn(path: string, message: string): void {
    this.warnings.push({ path, message })
  }
}

/** Chinese name of a JSON value's type, for messages. */
export function typeName(value: unknown): string {
  if (value === undefined) return '缺失'
  if (value === null) return 'null'
  if (Array.isArray(value)) return '数组'
  switch (typeof value) {
    case 'string':
      return `字符串 "${value.slice(0, 24)}"`
    case 'number':
      return `数字 ${value}`
    case 'boolean':
      return `布尔值 ${value}`
    default:
      return '对象'
  }
}

export function quoteList(values: readonly string[]): string {
  return values.join('、')
}
