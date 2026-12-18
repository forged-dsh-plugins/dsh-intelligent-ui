/**
 * Structured reply blocks.
 *
 * The model writes a `genui` fence containing JSON. Parsing is tolerant at
 * the edges (unknown component types degrade to a small notice, oversized
 * input is clipped) and strict about types, because everything here ends up
 * as untrusted content on screen.
 */
import * as limits from './limits.js'
import * as enums from './enums.js'
import { enumOf } from './enums.js'
import { schemaLeaves, type ComponentDefinitions } from './definitions.js'
import { lintStat, lintTable, lintTimeline, lintCallout, lintMarkdown } from '../post-check/validators/display.js'
import { lintCode, lintTree, lintImage, lintQuote, lintMath, lintPreview } from '../post-check/validators/content.js'
import { lintSelect, lintSlider, lintCheckbox, lintInput, lintButton } from '../post-check/validators/controls.js'
import {
  lintChart,
  lintProgress,
  lintTags,
  lintKv,
  lintSteps,
  lintList,
  lintPlan,
} from '../post-check/validators/status.js'
import { lintTerminal, lintDiagram, lintDiff, lintRangeMap, lintFlow } from '../post-check/validators/technical.js'
import { errorText, orderComputed } from './formula.js'
import { initialFieldValue, isFormField } from './forms.js'
import {
  componentList,
  diffLineKind,
  isFiniteNumber,
  objectOf,
  optionalText,
  progressMax,
  rangeOverlap,
  safeHref,
  safeImageSrc,
  sliderBounds,
  stateValue,
  text,
  WIDTH_PATTERN,
} from './values.js'
import type {
  ChipTone,
  CodeAnnotation,
  DiffLineKind,
  FlowEdge,
  FlowNode,
  GenUiBlock,
  GenUiComponent,
  ListState,
  ParseResult,
  PlanItem,
  RangeTone,
  StateValue,
  StepState,
  TableCell,
  TableColumn,
  TerminalLineKind,
  TimelineTone,
  TreeNode,
} from './types.js'

export type * from './types.js'
export { interpolate, safeHref, safeImageSrc } from './values.js'

function statOf(raw: Record<string, unknown>): GenUiComponent | null {
  const label = text(raw.label)
  const value = text(raw.value)
  if (label === '' && value === '') return null
  const spark = Array.isArray(raw.spark)
    ? raw.spark.slice(0, limits.MAX_SPARK_POINTS).map(item => (isFiniteNumber(item) ? item : 0))
    : []
  return {
    type: 'stat',
    label,
    value,
    delta: optionalText(raw.delta),
    tone: enumOf(raw.tone, enums.STAT_TONE),
    note: optionalText(raw.note),
    ...(spark.length >= limits.MIN_SPARK_POINTS ? { spark } : {}),
  }
}

function columnOf(value: unknown): TableColumn | null {
  if (typeof value === 'string') {
    const label = text(value)
    return label === '' ? null : label
  }
  const record = objectOf(value)
  if (record === null) return null
  const columnLabel = text(record.label, text(record.title))
  if (columnLabel === '') return null
  const width =
    typeof record.width === 'string' && WIDTH_PATTERN.test(record.width.trim()) ? record.width.trim() : undefined
  const align = enumOf(record.align, enums.COLUMN_ALIGN)
  return {
    label: columnLabel,
    ...(align === undefined ? {} : { align }),
    ...(width === undefined ? {} : { width }),
    ...(record.mono === true ? { mono: true } : {}),
  }
}

/** Label of a column regardless of whether it carries presentation. */
export function columnLabel(column: TableColumn): string {
  return typeof column === 'string' ? column : column.label
}

function stepsOf(raw: Record<string, unknown>): GenUiComponent | null {
  const list = Array.isArray(raw.items) ? raw.items.slice(0, limits.MAX_STEPS) : []
  const items: Array<{ label: string; state: StepState; note?: string }> = []
  for (const entry of list) {
    const record = objectOf(entry)
    if (record === null) continue
    const label = text(record.label, text(record.title))
    if (label === '') continue
    const note = optionalText(record.note)
    items.push({
      label,
      state: enumOf(record.state, enums.STEP_STATE) ?? 'todo',
      ...(note === undefined ? {} : { note }),
    })
  }
  if (items.length === 0) return null
  return { type: 'steps', title: optionalText(raw.title), items }
}

/** Text of a cell regardless of whether it carries a tone. */
export function cellText(cell: TableCell): string {
  return typeof cell === 'string' ? cell : cell.text
}

function cellOf(value: unknown): TableCell {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return text(value)
  const record = value as Record<string, unknown>
  const body = text(record.text, text(record.value))
  if (body === '') return ''
  const tone = enumOf(record.tone, enums.CHIP_TONE)
  const code = record.code === true
  const href = safeHref(record.href)
  const align = enumOf(record.align, enums.COLUMN_ALIGN)
  if (tone === undefined && !code && href === undefined && align === undefined) return body
  return {
    text: body,
    ...(tone === undefined ? {} : { tone }),
    ...(code ? { code: true } : {}),
    ...(href === undefined ? {} : { href }),
    ...(align === undefined ? {} : { align }),
  }
}

function tableOf(raw: Record<string, unknown>): GenUiComponent | null {
  const rawColumns = Array.isArray(raw.columns) ? raw.columns.slice(0, limits.MAX_COLUMNS) : []
  const columns: TableColumn[] = []
  for (const column of rawColumns) {
    const normalized = columnOf(column)
    if (normalized !== null) columns.push(normalized)
  }
  if (columns.length === 0) return null
  const rows = Array.isArray(raw.rows) ? raw.rows.slice(0, limits.MAX_ROWS) : []
  const normalized: TableCell[][] = []
  for (const row of rows) {
    const cells: TableCell[] = Array.isArray(row) ? row.slice(0, columns.length).map(cell => cellOf(cell)) : []
    if (cells.length === 0) continue
    while (cells.length < columns.length) cells.push('')
    normalized.push(cells)
  }
  return {
    type: 'table',
    title: optionalText(raw.title),
    caption: optionalText(raw.caption),
    columns,
    rows: normalized,
    sortable: raw.sortable !== false,
    search: raw.search === true,
  }
}

function timelineOf(raw: Record<string, unknown>): GenUiComponent | null {
  const items = Array.isArray(raw.items) ? raw.items.slice(0, limits.MAX_TIMELINE) : []
  const normalized: Array<{ title: string; time?: string; description?: string; tone?: TimelineTone }> = []
  for (const item of items) {
    const entry = objectOf(item)
    if (entry === null) continue
    const title = text(entry.title)
    if (title === '') continue
    normalized.push({
      title,
      time: optionalText(entry.time),
      description: optionalText(entry.description),
      tone: enumOf(entry.tone, enums.TIMELINE_TONE),
    })
  }
  return normalized.length === 0 ? null : { type: 'timeline', items: normalized }
}

function calloutOf(raw: Record<string, unknown>): GenUiComponent | null {
  const body = text(raw.text)
  if (body === '') return null
  return {
    type: 'callout',
    tone: enumOf(raw.tone, enums.CALLOUT_TONE),
    title: optionalText(raw.title),
    text: body,
  }
}

function selectOf(raw: Record<string, unknown>, type: 'select' | 'radio'): GenUiComponent | null {
  const label = text(raw.label)
  const stateKey = text(raw.stateKey)
  const options = Array.isArray(raw.options) ? raw.options.slice(0, limits.MAX_OPTIONS) : []
  const normalized: Array<{ value: string; label: string }> = []
  for (const option of options) {
    const entry = objectOf(option)
    if (entry === null) continue
    const value = text(entry.value)
    const optionLabel = text(entry.label, value)
    if (value === '' || optionLabel === '') continue
    normalized.push({ value, label: optionLabel })
  }
  if (stateKey === '' || normalized.length === 0) return null
  return { type, label, stateKey, options: normalized }
}

function sliderOf(raw: Record<string, unknown>): GenUiComponent | null {
  const label = text(raw.label)
  const stateKey = text(raw.stateKey)
  const { min, max } = sliderBounds(raw)
  if (max <= min) return null
  const rawStep = typeof raw.step === 'number' && Number.isFinite(raw.step) ? raw.step : 1
  const step = rawStep > 0 ? rawStep : 1
  if (stateKey === '') return null
  return { type: 'slider', label, stateKey, min, max, step }
}

function checkboxOf(raw: Record<string, unknown>): GenUiComponent | null {
  const label = text(raw.label)
  const stateKey = text(raw.stateKey)
  if (stateKey === '') return null
  return { type: 'checkbox', label, stateKey, defaultChecked: raw.defaultChecked === true }
}

function inputOf(raw: Record<string, unknown>): GenUiComponent | null {
  const stateKey = text(raw.stateKey)
  if (stateKey === '') return null
  return { type: 'input', label: text(raw.label), stateKey, placeholder: optionalText(raw.placeholder) }
}

function chartOf(raw: Record<string, unknown>): GenUiComponent | null {
  const kind = enumOf(raw.kind, enums.CHART_KINDS) ?? 'line'
  const labels = Array.isArray(raw.labels) ? raw.labels.slice(0, limits.MAX_CHART_LABELS).map(item => text(item)) : []
  const rawSeries = Array.isArray(raw.series) ? raw.series.slice(0, limits.MAX_CHART_SERIES) : []
  const series: Extract<GenUiComponent, { type: 'chart' }>['series'] = []
  for (const item of rawSeries) {
    const entry = objectOf(item)
    if (entry === null) continue
    if (typeof entry.formula === 'string' && ['line', 'bar', 'scatter'].includes(kind)) {
      series.push({ name: text(entry.name, `系列 ${series.length + 1}`), formula: entry.formula, values: [] })
      continue
    }
    const values = Array.isArray(entry.values)
      ? entry.values
          .slice(0, labels.length)
          .map(value => (typeof value === 'number' && Number.isFinite(value) ? value : 0))
      : []
    if (values.length === 0) continue
    series.push({ name: text(entry.name, `系列 ${series.length + 1}`), values })
  }
  if (labels.length === 0 || series.length === 0) return null
  const length = Math.min(
    labels.length,
    ...series.map(item => (item.formula === undefined ? item.values.length : labels.length)),
  )
  if (length === 0) return null
  return {
    type: 'chart',
    kind,
    title: optionalText(raw.title),
    labels: labels.slice(0, length),
    series: series.map(item => ({ ...item, values: item.values.slice(0, length) })),
    unit: optionalText(raw.unit),
    donut: raw.donut === true,
    values: raw.values === true,
  }
}

function buttonOf(raw: Record<string, unknown>): GenUiComponent | null {
  const label = text(raw.label)
  const body = text(raw.text)
  if (label === '' || body === '') return null
  const action = enumOf(raw.action, enums.BUTTON_ACTIONS) ?? 'send'
  return { type: 'button', label, action, text: body }
}

function progressOf(raw: Record<string, unknown>): GenUiComponent | null {
  const label = text(raw.label)
  const value = typeof raw.value === 'number' && Number.isFinite(raw.value) ? raw.value : NaN
  if (label === '' || Number.isNaN(value)) return null
  const max = progressMax(raw.max)
  return {
    type: 'progress',
    label,
    value: Math.min(max, Math.max(0, value)),
    max,
    tone: enumOf(raw.tone, enums.CHIP_TONE),
    note: optionalText(raw.note),
  }
}

function tagsOf(raw: Record<string, unknown>): GenUiComponent | null {
  const list = Array.isArray(raw.items) ? raw.items.slice(0, limits.MAX_TAGS) : []
  const items: Array<{ label: string; tone: ChipTone }> = []
  for (const entry of list) {
    if (typeof entry === 'string') {
      const label = text(entry)
      if (label !== '') items.push({ label, tone: 'neutral' })
      continue
    }
    const record = objectOf(entry)
    if (record === null) continue
    const label = text(record.label, text(record.value))
    if (label === '') continue
    items.push({ label, tone: enumOf(record.tone, enums.CHIP_TONE) ?? 'neutral' })
  }
  if (items.length === 0) return null
  return { type: 'tags', title: optionalText(raw.title), items }
}

function kvOf(raw: Record<string, unknown>): GenUiComponent | null {
  const list = Array.isArray(raw.items) ? raw.items.slice(0, limits.MAX_KV_ITEMS) : []
  const items: Array<{ key: string; value: string }> = []
  for (const entry of list) {
    const record = objectOf(entry)
    if (record === null) continue
    const key = text(record.key, text(record.label))
    const value = text(record.value)
    if (key === '' || value === '') continue
    items.push({ key, value })
  }
  if (items.length === 0) return null
  return { type: 'kv', title: optionalText(raw.title), items }
}

function dividerOf(raw: Record<string, unknown>): GenUiComponent {
  return { type: 'divider', label: optionalText(raw.label) }
}

function listOf(raw: Record<string, unknown>): GenUiComponent | null {
  const list = Array.isArray(raw.items) ? raw.items.slice(0, limits.MAX_LIST_ITEMS) : []
  const items: Array<{ text: string; state: ListState; note?: string }> = []
  for (const entry of list) {
    if (typeof entry === 'string') {
      const body = text(entry)
      if (body !== '') items.push({ text: body, state: 'none' })
      continue
    }
    const record = objectOf(entry)
    if (record === null) continue
    const body = text(record.text, text(record.label))
    if (body === '') continue
    const note = optionalText(record.note)
    items.push({
      text: body,
      state: enumOf(record.state, enums.LIST_STATE) ?? 'todo',
      ...(note === undefined ? {} : { note }),
    })
  }
  if (items.length === 0) return null
  return { type: 'list', title: optionalText(raw.title), items }
}

function planTasksOf(raw: unknown): Array<{ text: string; state: ListState }> {
  const list = Array.isArray(raw) ? raw.slice(0, limits.MAX_PLAN_TASKS) : []
  const tasks: Array<{ text: string; state: ListState }> = []
  for (const entry of list) {
    if (typeof entry === 'string') {
      const body = text(entry)
      if (body !== '') tasks.push({ text: body, state: 'todo' })
      continue
    }
    const record = objectOf(entry)
    if (record === null) continue
    const body = text(record.text, text(record.label))
    if (body === '') continue
    tasks.push({ text: body, state: enumOf(record.state, enums.LIST_STATE) ?? 'todo' })
  }
  return tasks
}

function planOf(raw: Record<string, unknown>): GenUiComponent | null {
  const list = Array.isArray(raw.items) ? raw.items.slice(0, limits.MAX_PLAN_ITEMS) : []
  const items: PlanItem[] = []
  for (const entry of list) {
    const record = objectOf(entry)
    if (record === null) continue
    const label = text(record.label, text(record.title))
    if (label === '') continue
    const tasks = planTasksOf(record.tasks)
    items.push({
      label,
      state: enumOf(record.state, enums.STEP_STATE) ?? 'todo',
      time: optionalText(record.time),
      output: optionalText(record.output),
      note: optionalText(record.note),
      owner: optionalText(record.owner),
      ...(tasks.length > 0 ? { tasks } : {}),
    })
  }
  if (items.length === 0) return null
  return {
    type: 'plan',
    title: optionalText(raw.title),
    goal: optionalText(raw.goal),
    deadline: optionalText(raw.deadline),
    items,
  }
}

function markdownOf(raw: Record<string, unknown>): GenUiComponent | null {
  const body = text(raw.text)
  if (body === '') return null
  return { type: 'markdown', text: body, variant: enumOf(raw.variant, enums.MARKDOWN_VARIANTS) ?? 'normal' }
}

function codeOf(raw: Record<string, unknown>): GenUiComponent | null {
  const list = Array.isArray(raw.lines) ? raw.lines.map(line => text(line)) : []
  if (list.length === 0) return null
  const lines = list.slice(0, limits.MAX_CODE_LINES)
  const lineCount = lines.length
  const highlight = Array.isArray(raw.highlight)
    ? [
        ...new Set(
          raw.highlight
            .filter((n): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 1 && n <= lineCount)
            .map(n => Math.round(n)),
        ),
      ].slice(0, limits.MAX_CODE_HIGHLIGHT)
    : []
  const annotations: CodeAnnotation[] = []
  if (Array.isArray(raw.annotations)) {
    for (const entry of raw.annotations) {
      if (annotations.length >= limits.MAX_CODE_ANNOTATIONS) break
      const record = objectOf(entry)
      if (record === null) continue
      const body = text(record.text)
      const line = typeof record.line === 'number' && Number.isFinite(record.line) ? Math.round(record.line) : NaN
      if (body === '' || Number.isNaN(line) || line < 1 || line > lineCount) continue
      annotations.push({ line, text: body })
    }
  }
  return {
    type: 'code',
    language: optionalText(raw.language),
    filename: optionalText(raw.filename),
    lines,
    ...(list.length > limits.MAX_CODE_LINES ? { truncatedFrom: list.length } : {}),
    lineNumbers: raw.lineNumbers !== false,
    highlight,
    annotations,
    wrap: raw.wrap === true,
    copy: raw.copy !== false,
  }
}

function countTreeNodes(list: unknown[]): number {
  let total = 0
  for (const entry of list) {
    const record = objectOf(entry)
    if (record === null) continue
    if (text(record.label, text(record.name)) === '') continue
    total += 1
    if (Array.isArray(record.children)) total += countTreeNodes(record.children)
  }
  return total
}

function treeNodeOf(raw: unknown, depth: number, budget: { left: number }): TreeNode | null {
  const record = objectOf(raw)
  if (record === null || budget.left <= 0) return null
  const label = text(record.label, text(record.name))
  if (label === '') return null
  budget.left -= 1
  let children: TreeNode[] | undefined
  if (Array.isArray(record.children) && depth + 1 < limits.MAX_TREE_DEPTH) {
    const list: TreeNode[] = []
    for (const child of record.children) {
      if (budget.left <= 0) break
      const node = treeNodeOf(child, depth + 1, budget)
      if (node !== null) list.push(node)
    }
    if (list.length > 0) children = list
  }
  const state = enumOf(record.state, enums.TREE_STATE)
  return {
    label,
    note: optionalText(record.note),
    ...(state === undefined ? {} : { state }),
    badge: optionalText(record.badge),
    ...(() => {
      const href = safeHref(record.href)
      return href === undefined ? {} : { href }
    })(),
    ...(children === undefined ? {} : { children }),
    ...(record.open === true ? { open: true } : {}),
  }
}

function treeOf(raw: Record<string, unknown>): GenUiComponent | null {
  const list = Array.isArray(raw.nodes) ? raw.nodes : []
  if (list.length === 0) return null
  const total = countTreeNodes(list)
  const budget = { left: limits.MAX_TREE_NODES }
  const nodes: TreeNode[] = []
  for (const entry of list) {
    if (budget.left <= 0) break
    const node = treeNodeOf(entry, 0, budget)
    if (node !== null) nodes.push(node)
  }
  if (nodes.length === 0) return null
  const depth =
    typeof raw.defaultOpenDepth === 'number' && Number.isFinite(raw.defaultOpenDepth)
      ? Math.max(0, Math.min(limits.MAX_TREE_DEPTH - 1, Math.round(raw.defaultOpenDepth)))
      : 2
  return {
    type: 'tree',
    title: optionalText(raw.title),
    nodes,
    ...(total > limits.MAX_TREE_NODES ? { truncatedFrom: total } : {}),
    defaultOpenDepth: depth,
    mono: raw.mono !== false,
    compact: raw.compact === true,
  }
}

/** Shared bookkeeping for one parse: component budget, control seeds, notices. */
interface ParseEnv {
  budget: { left: number }
  state: Record<string, StateValue>
  unknown: string[]
  limits: string[]
  diagrams: { count: number }
}

/** Give a freshly parsed control its default state entry when absent. */
function seedControlState(component: GenUiComponent, state: Record<string, StateValue>): void {
  if (!('stateKey' in component) || Object.hasOwn(state, component.stateKey)) return
  if (isFormField(component)) {
    state[component.stateKey] = initialFieldValue(component, undefined)
    return
  }
  state[component.stateKey] =
    component.type === 'select' || component.type === 'radio'
      ? (component.options[0]?.value ?? '')
      : component.type === 'slider'
        ? component.min
        : component.type === 'checkbox'
          ? component.defaultChecked
          : ''
}

/**
 * Parse a component list at one nesting depth. Root lists run at depth 0;
 * containers may nest while `depth <= limits.MAX_CONTAINER_DEPTH`. A container found
 * one level deeper loses its shell but its children are lifted into the
 * current list, so a clipped layout keeps its content instead of collapsing
 * the whole chain of parents.
 */
function childComponentsOf(raw: unknown, depth: number, env: ParseEnv): GenUiComponent[] {
  const queue: unknown[] = Array.isArray(raw) ? [...raw] : []
  const out: GenUiComponent[] = []
  while (queue.length > 0) {
    const entry = queue.shift()
    if (env.budget.left <= 0) {
      if (!env.limits.some(item => item.startsWith('组件数超过'))) {
        env.limits.push(`组件数超过 ${limits.MAX_COMPONENTS} 个，多余的没有渲染`)
      }
      break
    }
    const result = componentOf(entry, depth, env)
    if (result === null) continue
    if ('unknown' in result) {
      if (!env.unknown.includes(result.unknown)) env.unknown.push(result.unknown)
      continue
    }
    if ('flatten' in result) {
      queue.unshift(...result.flatten)
      continue
    }
    // Containers already reserved their own seat before parsing children.
    if (!componentRegistry[result.type].container) env.budget.left -= 1
    if (result.type === 'diagram') {
      if (env.diagrams.count >= limits.MAX_DIAGRAMS_PER_CARD) {
        const notice = `一张卡片最多 ${limits.MAX_DIAGRAMS_PER_CARD} 张图，多余的没有渲染`
        if (!env.limits.includes(notice)) env.limits.push(notice)
        env.budget.left += 1
        continue
      }
      env.diagrams.count += 1
    }
    seedControlState(result, env.state)
    out.push(result)
  }
  return out
}

function rowOf(raw: Record<string, unknown>, depth: number, env: ParseEnv): GenUiComponent | null {
  const gap = enumOf(raw.gap, enums.GAP_SIZES)
  const align = enumOf(raw.align, enums.ROW_ALIGNS)
  const components = childComponentsOf(raw.components, depth, env)
  if (components.length === 0) return null
  return {
    type: 'row',
    ...(gap === undefined ? {} : { gap }),
    ...(align === undefined ? {} : { align }),
    wrap: raw.wrap !== false,
    components,
  }
}

function gridOf(raw: Record<string, unknown>, depth: number, env: ParseEnv): GenUiComponent | null {
  const columns =
    typeof raw.columns === 'number' && Number.isFinite(raw.columns)
      ? Math.min(limits.MAX_GRID_COLUMNS, Math.max(limits.MIN_GRID_COLUMNS, Math.round(raw.columns)))
      : limits.MIN_GRID_COLUMNS
  const gap = enumOf(raw.gap, enums.GAP_SIZES)
  const components = childComponentsOf(raw.components, depth, env)
  if (components.length === 0) return null
  return { type: 'grid', columns, ...(gap === undefined ? {} : { gap }), components }
}

function sectionOf(raw: Record<string, unknown>, depth: number, env: ParseEnv): GenUiComponent | null {
  const title = text(raw.title)
  if (title === '') return null
  const components = childComponentsOf(raw.components, depth, env)
  if (components.length === 0) return null
  return { type: 'section', title, description: optionalText(raw.description), components }
}

function tabsOf(raw: Record<string, unknown>, depth: number, env: ParseEnv): GenUiComponent | null {
  const list = Array.isArray(raw.items) ? raw.items.slice(0, limits.MAX_TAB_ITEMS) : []
  const items: Array<{ label: string; components: GenUiComponent[] }> = []
  for (const entry of list) {
    const record = objectOf(entry)
    if (record === null) continue
    const label = text(record.label)
    if (label === '') continue
    const components = childComponentsOf(record.components, depth, env)
    if (components.length === 0) continue
    items.push({ label, components })
  }
  if (items.length < limits.MIN_TAB_ITEMS) return null
  const rawDefault =
    typeof raw.defaultTab === 'number' && Number.isFinite(raw.defaultTab) ? Math.round(raw.defaultTab) : 0
  const defaultTab = Math.max(0, Math.min(items.length - 1, rawDefault))
  return { type: 'tabs', items, defaultTab }
}

function accordionOf(raw: Record<string, unknown>, depth: number, env: ParseEnv): GenUiComponent | null {
  const list = Array.isArray(raw.items) ? raw.items.slice(0, limits.MAX_TAB_ITEMS) : []
  const items: Array<{ label: string; open: boolean; components: GenUiComponent[] }> = []
  for (const entry of list) {
    const record = objectOf(entry)
    if (record === null) continue
    const label = text(record.label)
    if (label === '') continue
    const components = childComponentsOf(record.components, depth, env)
    if (components.length === 0) continue
    items.push({ label, open: record.open === true, components })
  }
  if (items.length === 0) return null
  return { type: 'accordion', multiple: raw.multiple !== false, items }
}

function terminalOf(raw: Record<string, unknown>): GenUiComponent | null {
  const list = Array.isArray(raw.lines) ? raw.lines : []
  if (list.length === 0) return null
  const lines: Array<{ kind: TerminalLineKind; text: string }> = []
  for (const entry of list.slice(0, limits.MAX_TERMINAL_LINES)) {
    const record = objectOf(entry)
    if (record === null) continue
    const body = text(record.text)
    if (body === '') continue
    lines.push({ kind: enumOf(record.kind, enums.TERMINAL_KINDS) ?? 'out', text: body })
  }
  if (lines.length === 0) return null
  return {
    type: 'terminal',
    title: optionalText(raw.title),
    prompt: text(raw.prompt, '$') || '$',
    copy: raw.copy !== false,
    lines,
    ...(list.length > limits.MAX_TERMINAL_LINES ? { truncatedFrom: list.length } : {}),
  }
}

function diagramOf(raw: Record<string, unknown>): GenUiComponent | null {
  const format = text(raw.format, 'mermaid').toLowerCase()
  const source = text(raw.source)
  if (source === '' || format !== 'mermaid') return null
  return { type: 'diagram', format: 'mermaid', title: optionalText(raw.title), source }
}

function diffOf(raw: Record<string, unknown>): GenUiComponent | null {
  const list = Array.isArray(raw.hunks) ? raw.hunks.slice(0, limits.MAX_DIFF_HUNKS) : []
  if (list.length === 0) return null
  let lineBudget = limits.MAX_DIFF_LINES
  let totalLines = 0
  const hunks: Array<{ header?: string; lines: Array<{ kind: DiffLineKind; text: string }> }> = []
  for (const entry of list) {
    const record = objectOf(entry)
    if (record === null) continue
    const rawLines = Array.isArray(record.lines) ? record.lines : []
    totalLines += rawLines.length
    const lines: Array<{ kind: DiffLineKind; text: string }> = []
    for (const lineEntry of rawLines) {
      if (lineBudget <= 0) break
      const lineRecord = objectOf(lineEntry)
      if (lineRecord === null) continue
      const kind = diffLineKind(lineRecord.kind)
      const body = text(lineRecord.text)
      if (kind === null || body === '') continue
      lines.push({ kind, text: body })
      lineBudget -= 1
    }
    if (lines.length === 0) continue
    hunks.push({ ...(optionalText(record.header) === undefined ? {} : { header: optionalText(record.header) }), lines })
  }
  if (hunks.length === 0) return null
  return {
    type: 'diff',
    filename: optionalText(raw.filename),
    language: optionalText(raw.language),
    copy: raw.copy !== false,
    hunks,
    ...(totalLines > limits.MAX_DIFF_LINES ? { truncatedFrom: totalLines } : {}),
  }
}

function finitePositive(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null
}

function rangeMapOf(raw: Record<string, unknown>): GenUiComponent | null {
  const total = finitePositive(raw.total)
  if (total === null) return null
  const list = Array.isArray(raw.segments) ? raw.segments : []
  if (list.length === 0) return null
  const segments: Array<{ offset: number; length: number; label: string; tone?: RangeTone; note?: string }> = []
  for (const entry of list.slice(0, limits.MAX_RANGE_SEGMENTS)) {
    const record = objectOf(entry)
    if (record === null) continue
    const offset =
      typeof record.offset === 'number' && Number.isFinite(record.offset) && record.offset >= 0 ? record.offset : NaN
    const length = finitePositive(record.length)
    const label = text(record.label)
    if (Number.isNaN(offset) || length === null || label === '') continue
    const tone = enumOf(record.tone, enums.CHIP_TONE)
    segments.push({
      offset,
      length,
      label,
      ...(tone === undefined ? {} : { tone }),
      note: optionalText(record.note),
    })
  }
  if (segments.length === 0) return null
  const overlapError = rangeOverlap(segments)
  return {
    type: 'range-map',
    title: optionalText(raw.title),
    total,
    unit: text(raw.unit, 'byte') || 'byte',
    segments,
    ...(overlapError !== undefined ? { overlapError } : {}),
    ...(list.length > limits.MAX_RANGE_SEGMENTS ? { truncatedFrom: list.length } : {}),
  }
}

function flowNodeOf(raw: unknown): FlowNode | null {
  const record = objectOf(raw)
  if (record === null) return null
  const id = text(record.id)
  const label = text(record.label, id)
  if (id === '' || label === '') return null
  const state = enumOf(record.state, enums.TREE_STATE)
  return {
    id,
    label,
    note: optionalText(record.note),
    ...(state === undefined ? {} : { state }),
    badge: optionalText(record.badge),
  }
}

function flowOf(raw: Record<string, unknown>): GenUiComponent | null {
  const rawLayers = Array.isArray(raw.layers) ? raw.layers.slice(0, limits.MAX_FLOW_LAYERS) : []
  if (rawLayers.length === 0) return null
  const layers: FlowNode[][] = []
  const seen = new Set<string>()
  let nodeCount = 0
  let structureError: string | undefined
  for (const rawLayer of rawLayers) {
    const rawNodes = Array.isArray(rawLayer) ? rawLayer.slice(0, limits.MAX_FLOW_NODES_PER_LAYER) : []
    const nodes: FlowNode[] = []
    for (const rawNode of rawNodes) {
      if (nodeCount >= limits.MAX_FLOW_NODES) break
      const node = flowNodeOf(rawNode)
      if (node === null) continue
      if (seen.has(node.id)) {
        structureError ??= `节点 id「${node.id}」重复`
        continue
      }
      seen.add(node.id)
      nodes.push(node)
      nodeCount += 1
    }
    if (nodes.length === 0) structureError ??= '有空层'
    layers.push(nodes)
  }
  if (nodeCount === 0) return null
  const rawEdges = Array.isArray(raw.edges) ? raw.edges.slice(0, limits.MAX_FLOW_EDGES) : []
  const edges: FlowEdge[] = []
  for (const rawEdge of rawEdges) {
    const record = objectOf(rawEdge)
    if (record === null) continue
    const from = text(record.from)
    const to = text(record.to)
    if (from === '' || to === '') continue
    if (!seen.has(from) || !seen.has(to)) {
      structureError ??= `边「${from} → ${to}」指向不存在的节点`
      continue
    }
    const kind = enumOf(record.kind, enums.EDGE_KINDS) ?? 'solid'
    edges.push({ from, to, label: optionalText(record.label), kind })
  }
  const direction = enumOf(raw.direction, enums.FLOW_DIRECTIONS) ?? 'LR'
  return {
    type: 'flow',
    title: optionalText(raw.title),
    direction,
    layers,
    edges,
    ...(structureError !== undefined ? { structureError } : {}),
  }
}

function imageOf(raw: Record<string, unknown>): GenUiComponent | null {
  const src = safeImageSrc(raw.src)
  if (src === undefined) return null
  const alt = text(raw.alt)
  const width = typeof raw.width === 'string' && WIDTH_PATTERN.test(raw.width.trim()) ? raw.width.trim() : undefined
  return {
    type: 'image',
    src,
    alt,
    caption: optionalText(raw.caption),
    ...(width === undefined ? {} : { width }),
  }
}

function quoteOf(raw: Record<string, unknown>): GenUiComponent | null {
  const body = text(raw.text)
  if (body === '') return null
  return {
    type: 'quote',
    text: body,
    source: optionalText(raw.source),
    ...(() => {
      const href = safeHref(raw.href)
      return href === undefined ? {} : { href }
    })(),
  }
}

function mathOf(raw: Record<string, unknown>): GenUiComponent | null {
  const tex = text(raw.tex)
  if (tex === '') return null
  return { type: 'math', tex, display: raw.display !== false }
}

function previewOf(raw: Record<string, unknown>): GenUiComponent | null {
  const source = text(raw.source, text(raw.html))
  if (source === '') return null
  const rawHeight =
    typeof raw.height === 'number' && Number.isFinite(raw.height)
      ? Math.round(raw.height)
      : limits.DEFAULT_PREVIEW_HEIGHT
  const clamped = rawHeight < limits.MIN_PREVIEW_HEIGHT || rawHeight > limits.MAX_PREVIEW_HEIGHT
  const height = clamped
    ? Math.max(limits.MIN_PREVIEW_HEIGHT, Math.min(limits.MAX_PREVIEW_HEIGHT, rawHeight))
    : rawHeight
  return {
    type: 'preview',
    title: optionalText(raw.title),
    source,
    ...(clamped ? { clampedHeight: { from: rawHeight, to: height } } : {}),
    height,
    // The default is alive: static markup belongs in `code`. The sandbox
    // keeps scripts away from the page either way.
    interactive: raw.interactive !== false,
  }
}

/** The only component dispatch table. Both walks use the same keys and accepted input fields. */
export const componentRegistry: ComponentDefinitions<ParseEnv> = {
  stat: { fields: ['label', 'value', 'delta', 'tone', 'note', 'spark'], parse: statOf, lint: lintStat },
  table: { fields: ['title', 'caption', 'columns', 'rows', 'sortable', 'search'], parse: tableOf, lint: lintTable },
  timeline: { fields: ['items'], parse: timelineOf, lint: lintTimeline },
  callout: { fields: ['tone', 'title', 'text'], parse: calloutOf, lint: lintCallout },
  markdown: { fields: ['text', 'variant'], parse: markdownOf, lint: lintMarkdown },
  code: {
    fields: ['language', 'filename', 'lines', 'lineNumbers', 'highlight', 'annotations', 'wrap', 'copy'],
    parse: codeOf,
    lint: lintCode,
  },
  tree: { fields: ['title', 'nodes', 'defaultOpenDepth', 'mono', 'compact'], parse: treeOf, lint: lintTree },
  select: {
    fields: ['label', 'stateKey', 'options'],
    parse: raw => selectOf(raw, 'select'),
    lint: (raw, path, run) => lintSelect(raw, path, run, 'select'),
  },
  radio: {
    fields: ['label', 'stateKey', 'options'],
    parse: raw => selectOf(raw, 'radio'),
    lint: (raw, path, run) => lintSelect(raw, path, run, 'radio'),
  },
  slider: { fields: ['label', 'stateKey', 'min', 'max', 'step'], parse: sliderOf, lint: lintSlider },
  checkbox: { fields: ['label', 'stateKey', 'defaultChecked'], parse: checkboxOf, lint: lintCheckbox },
  input: { fields: ['label', 'stateKey', 'placeholder'], parse: inputOf, lint: lintInput },
  button: { fields: ['label', 'action', 'text'], parse: buttonOf, lint: lintButton },
  chart: { fields: ['kind', 'title', 'labels', 'series', 'unit', 'donut', 'values'], parse: chartOf, lint: lintChart },
  progress: { fields: ['label', 'value', 'max', 'tone', 'note'], parse: progressOf, lint: lintProgress },
  tags: { fields: ['title', 'items'], parse: tagsOf, lint: lintTags },
  kv: { fields: ['title', 'items'], parse: kvOf, lint: lintKv },
  steps: { fields: ['title', 'items'], parse: stepsOf, lint: lintSteps },
  divider: { fields: ['label'], parse: dividerOf, lint: () => true },
  list: { fields: ['title', 'items'], parse: listOf, lint: lintList },
  plan: { fields: ['title', 'goal', 'deadline', 'items'], parse: planOf, lint: lintPlan },
  row: { fields: ['gap', 'align', 'wrap', 'components'], container: 'row', parse: rowOf },
  grid: { fields: ['columns', 'gap', 'components'], container: 'grid', parse: gridOf },
  section: { fields: ['title', 'description', 'components'], container: 'section', parse: sectionOf },
  tabs: { fields: ['items', 'defaultTab'], container: 'tabs', parse: tabsOf },
  accordion: { fields: ['items', 'multiple'], container: 'accordion', parse: accordionOf },
  terminal: { fields: ['title', 'prompt', 'copy', 'lines'], parse: terminalOf, lint: lintTerminal },
  diagram: { fields: ['format', 'title', 'source'], parse: diagramOf, lint: lintDiagram },
  diff: { fields: ['filename', 'language', 'copy', 'hunks'], parse: diffOf, lint: lintDiff },
  'range-map': { fields: ['title', 'total', 'unit', 'segments'], parse: rangeMapOf, lint: lintRangeMap },
  flow: { fields: ['title', 'direction', 'layers', 'edges'], parse: flowOf, lint: lintFlow },
  image: { fields: ['src', 'alt', 'caption', 'width'], parse: imageOf, lint: lintImage },
  quote: { fields: ['text', 'source', 'href'], parse: quoteOf, lint: lintQuote },
  math: { fields: ['tex', 'display'], parse: mathOf, lint: lintMath },
  preview: { fields: ['title', 'source', 'html', 'height', 'interactive'], parse: previewOf, lint: lintPreview },
  ...schemaLeaves,
}

export function isComponentType(type: string): type is GenUiComponent['type'] {
  return Object.hasOwn(componentRegistry, type)
}

function componentOf(
  raw: unknown,
  depth: number,
  env: ParseEnv,
): GenUiComponent | { unknown: string } | { flatten: unknown[] } | null {
  const entry = objectOf(raw)
  if (entry === null) return null
  const type = text(entry.type, '').toLowerCase()
  if (!isComponentType(type)) return type === '' ? null : { unknown: type }
  const definition = componentRegistry[type]
  if (!definition.container) return definition.parse(entry)
  if (depth > limits.MAX_CONTAINER_DEPTH) {
    const notice = `布局容器嵌套超过 ${limits.MAX_CONTAINER_DEPTH + 1} 层，更深的内容改为平铺`
    if (!env.limits.includes(notice)) env.limits.push(notice)
    const lifted: unknown[] = []
    if (Array.isArray(entry.components)) lifted.push(...entry.components)
    if (Array.isArray(entry.items)) {
      for (const item of entry.items) {
        const record = objectOf(item)
        if (record !== null && Array.isArray(record.components)) lifted.push(...record.components)
      }
    }
    return { flatten: lifted }
  }
  if (env.budget.left <= 0) return null
  // Reserve the container's own seat first so children see the real rest.
  env.budget.left -= 1
  const container = definition.parse(entry, depth + 1, env)
  if (container === null) env.budget.left += 1
  return container
}

/**
 * Parse one fence body.
 *
 * @param source - the raw JSON written by the model.
 * @returns the normalised block, or a human-readable error for the card.
 */
export function parseGenUi(source: string): ParseResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(source)
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : String(cause)
    return { ok: false, error: message }
  }
  return normalizeGenUi(parsed)
}

/** Validate the shape of an already decoded value. Never parse nested JSON strings. */
export function normalizeGenUi(parsed: unknown): ParseResult {
  const list = componentList(parsed)
  if (list === null) return { ok: false, error: '需要 { "components": [...] } 这样的结构' }

  const state: Record<string, StateValue> = {}
  const rawState = objectOf(objectOf(parsed)?.state)
  if (rawState !== null) {
    for (const [key, value] of Object.entries(rawState)) {
      const normalized = stateValue(value)
      if (normalized !== undefined) state[key] = normalized
    }
  }

  const env: ParseEnv = {
    budget: { left: limits.MAX_COMPONENTS },
    state,
    unknown: [],
    limits: [],
    diagrams: { count: 0 },
  }
  const components = childComponentsOf(list, 0, env)
  const block: GenUiBlock = { components, state, unknown: env.unknown, limits: env.limits }
  const rawComputed = objectOf(parsed)?.computed
  if (rawComputed !== undefined) {
    try {
      block.computed = orderComputed(rawComputed, state)
    } catch (error) {
      return { ok: false, error: `computed：${errorText(error)}` }
    }
  }
  return { ok: true, block }
}
