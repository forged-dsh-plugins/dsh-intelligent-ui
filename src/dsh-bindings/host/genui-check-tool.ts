/**
 * The `genui_check` host tool: compiler-style validation of genui fence JSON
 * before the fence reaches a reply. The rule table lives in post-check;
 * this file only adapts its report to the tool contract.
 */
import { lintGenUiSource } from '../../post-check/index.js'
import type { ToolDefinition } from './types.js'

const DIAGNOSTIC_ITEM = {
  type: 'object',
  properties: {
    code: { type: 'string' },
    component: { type: 'string' },
    path: { type: 'string' },
    message: { type: 'string' },
  },
  required: ['path', 'message'],
}

interface CheckReport {
  ok: boolean
  fences: number
  components: number
  errors: Array<{ path: string; message: string }>
  warnings: Array<{ path: string; message: string }>
  summary: string
}

function toReport(value: unknown): CheckReport {
  const raw = (typeof value === 'object' && value !== null ? value : {}) as Partial<CheckReport>
  const diagnostic = (entry: unknown): { path: string; message: string } => {
    const item = (typeof entry === 'object' && entry !== null ? entry : {}) as Partial<{
      path: string
      message: string
    }>
    return { path: item.path ?? '?', message: item.message ?? '' }
  }
  return {
    ok: raw.ok === true,
    fences: raw.fences ?? 0,
    components: raw.components ?? 0,
    errors: Array.isArray(raw.errors) ? raw.errors.map(diagnostic) : [],
    warnings: Array.isArray(raw.warnings) ? raw.warnings.map(diagnostic) : [],
    summary: raw.summary ?? '',
  }
}

export const genuiCheckTool: ToolDefinition = {
  name: 'genui_check',
  description:
    '可选预检，返回字段、枚举、必填项与 {{key}} 引用的诊断。回复完成后系统会自动校验，无需重复提交 JSON。' +
    'source 参数接受围栏里的 JSON 原文，也接受整段回复草稿（会自动提取其中的 genui 围栏）。',
  parameters: {
    type: 'object',
    properties: {
      source: { type: 'string', description: 'genui 围栏里的 JSON 原文，或包含 genui 围栏的整段回复草稿' },
    },
    required: ['source'],
  },
  output: {
    schema: {
      type: 'object',
      properties: {
        ok: { type: 'boolean' },
        fences: { type: 'number' },
        components: { type: 'number' },
        errors: { type: 'array', items: DIAGNOSTIC_ITEM },
        warnings: { type: 'array', items: DIAGNOSTIC_ITEM },
        summary: { type: 'string' },
      },
      required: ['ok', 'fences', 'components', 'errors', 'warnings', 'summary'],
    },
    render: (_args: unknown, value: unknown): Array<{ type: 'text'; text: string }> => {
      const report = toReport(value)
      const lines: string[] = [`genui 校验：${report.summary}`]
      for (const error of report.errors) lines.push(`error   ${error.path}: ${error.message}`)
      for (const warning of report.warnings) lines.push(`warning ${warning.path}: ${warning.message}`)
      lines.push(
        report.ok ? '校验通过，可以把这份 JSON 写进 genui 围栏' : '请根据字段路径修正错误。回复完成后会自动校验。',
      )
      return [{ type: 'text', text: lines.join('\n') }]
    },
  },
  async execute(args: unknown): Promise<unknown> {
    const source = typeof args === 'object' && args !== null ? (args as { source?: unknown }).source : undefined
    if (typeof source !== 'string' || source.trim() === '') {
      return {
        ok: false,
        fences: 0,
        components: 0,
        errors: [
          { path: '$', message: '参数 source 缺失或不是字符串。把 genui 围栏里的 JSON 原文（或整段回复草稿）传进来' },
        ],
        warnings: [],
        summary: '没有拿到可校验的内容',
      } satisfies CheckReport
    }
    const report = lintGenUiSource(source)
    const summary =
      `${report.fences} 个围栏、${report.components} 个组件：${report.errors.length} 个错误、${report.warnings.length} 个警告。` +
      (report.errors.length > 0
        ? '这些错误会阻止卡片显示。'
        : report.warnings.length > 0
          ? '没有错误，警告建议顺手处理。'
          : '校验通过，可以写进回复。')
    return {
      ok: report.ok,
      fences: report.fences,
      components: report.components,
      errors: report.errors,
      warnings: report.warnings,
      summary,
    } satisfies CheckReport
  },
  isConcurrencySafe: () => true,
}
