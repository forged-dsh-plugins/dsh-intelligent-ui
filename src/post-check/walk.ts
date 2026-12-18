import * as limits from '../protocol/limits.js'
import * as enums from '../protocol/enums.js'
import { componentRegistry, isComponentType } from '../protocol/schema.js'
import { type ContainerType, isFiniteNumber, isObject, text } from '../protocol/values.js'
import { type Unknown, type LintRun, typeName, quoteList } from './diagnostics.js'
import {
  checkUnknownFields,
  checkEnum,
  checkOptionalText,
  checkBool,
  collectDeep,
  itemsOf,
  checkItemFields,
} from './validators/common.js'

const COMPONENT_TYPES = Object.keys(componentRegistry)

/** Verdict for one component: fine, dropped, not a component, or a flattened shell. */
type ComponentVerdict = 'alive' | 'dead' | 'skip' | 'lifted'

/**
 * Lint one component. 'alive' predicts the renderer keeps it, 'dead' that it
 * vanishes (diagnostics already reported), 'skip' that it is not a component
 * at all, 'lifted' that an over-deep container shell disappears while its
 * children stay. Mirrors `componentOf` seat by seat.
 */
function lintComponent(entry: unknown, path: string, run: LintRun, depth: number): ComponentVerdict {
  const first = run.errors.length
  const verdict = checkComponent(entry, path, run, depth)
  if (isObject(entry) && typeof entry.type === 'string') {
    for (let index = first; index < run.errors.length; index++) {
      const error = run.errors[index]
      if (error) error.component ??= entry.type.slice(0, 40)
    }
  }
  return verdict
}

function checkComponent(entry: unknown, path: string, run: LintRun, depth: number): ComponentVerdict {
  if (!isObject(entry)) {
    run.error(path, `组件是${typeName(entry)}，需要 { type: ... } 对象，会被忽略`)
    return 'skip'
  }
  const rawType = entry.type
  const type = typeof rawType === 'string' ? rawType.toLowerCase() : ''
  if (type === '') {
    run.error(
      `${path}.type`,
      `type 是${typeName(rawType)}，组件没有类型，会被忽略。支持的类型：${quoteList(COMPONENT_TYPES)}`,
    )
    return 'skip'
  }
  if (!isComponentType(type)) {
    run.error(
      `${path}.type`,
      `不认识组件类型 "${type.slice(0, 40)}"。支持的类型：${quoteList(COMPONENT_TYPES)}`,
      'UNKNOWN_COMPONENT',
    )
    return 'skip'
  }
  run.components += 1
  const definition = componentRegistry[type]
  checkUnknownFields(entry, type, definition.fields, path, run)

  if (definition.container) {
    const verdict = lintContainer(entry, definition.container, path, run, depth)
    if (verdict === 'alive') run.alive += 1
    return verdict
  }

  collectDeep(entry, path, run)
  // Mirrors the parser: a seat is spent only on a component that survives.
  // Failed components and unknown types spend nothing.
  if (!definition.lint(entry, path, run)) return 'dead'
  if (type === 'diagram') {
    if (run.diagrams >= limits.MAX_DIAGRAMS_PER_CARD) {
      run.warn(path, `一张卡片最多 ${limits.MAX_DIAGRAMS_PER_CARD} 张 diagram，这个不会被渲染`)
      return 'dead'
    }
    run.diagrams += 1
  }
  run.budget -= 1
  run.alive += 1
  return 'alive'
}

function lintContainer(
  entry: Unknown,
  type: ContainerType,
  path: string,
  run: LintRun,
  depth: number,
): ComponentVerdict {
  // Mirrors the parser: a container nested too deep loses its shell and its
  // children are lifted into the current list, processed at the same depth.
  // A shell that will not exist reserves no seat.
  if (depth > limits.MAX_CONTAINER_DEPTH) {
    if (!run.warnedFlatten) {
      run.warn(path, `布局容器嵌套超过 ${limits.MAX_CONTAINER_DEPTH + 1} 层，深处的容器会去掉外壳，内容按顺序平铺`)
      run.warnedFlatten = true
    }
    let liftedAlive = 0
    if (Array.isArray(entry.components)) {
      liftedAlive += walkChildList(entry.components, `${path}.components`, run, depth)
    }
    if (Array.isArray(entry.items)) {
      entry.items.forEach((panel, index) => {
        if (isObject(panel) && Array.isArray(panel.components)) {
          liftedAlive += walkChildList(panel.components, `${path}.items[${index}].components`, run, depth)
        }
      })
    }
    return liftedAlive > 0 ? 'lifted' : 'dead'
  }

  // Mirrors the parser: containers reserve their own seat before children,
  // and get the seat back when the container fails to parse.
  if (run.budget <= 0) {
    warnBudget(run, path)
    return 'dead'
  }
  run.budget -= 1
  let aliveChildren = 0
  if (type === 'tabs' || type === 'accordion') {
    const aliveBefore = run.alive
    const items = itemsOf(entry, 'items', limits.MAX_TAB_ITEMS, path, run)
    items.forEach((panel, index) => {
      const panelPath = `${path}.items[${index}]`
      if (!isObject(panel)) {
        run.error(panelPath, `面板是${typeName(panel)}，需要对象，会被丢弃`)
        return
      }
      checkItemFields(
        panel,
        type === 'tabs' ? ['label', 'components'] : ['label', 'open', 'components'],
        `${type} 面板`,
        panelPath,
        run,
      )
      if (type === 'accordion' && panel.open !== undefined && typeof panel.open !== 'boolean') {
        run.warn(`${panelPath}.open`, `open 是${typeName(panel.open)}，按 false 处理`)
      }
      if (text(panel.label) === '') {
        run.error(`${panelPath}.label`, `label 是${typeName(panel.label)}，为空，这个面板会被丢弃`)
        return
      }
      if (!Array.isArray(panel.components) || panel.components.length === 0) {
        run.error(
          `${panelPath}.components`,
          `components 是${typeName(panel.components)}，需要非空数组，这个面板会被丢弃`,
        )
        return
      }
      collectDeep(panel.label, `${panelPath}.label`, run)
      const count = walkChildList(panel.components, `${panelPath}.components`, run, depth + 1)
      if (count > 0) aliveChildren += 1
    })
    if (type === 'tabs' && aliveChildren < limits.MIN_TAB_ITEMS) {
      run.error(
        path,
        `tabs 至少要 ${limits.MIN_TAB_ITEMS} 个可用面板，现在只有 ${aliveChildren} 个，整个 tabs 会被丢弃`,
      )
      // Like the parser, refund the shell but not its already parsed children.
      run.alive = aliveBefore
      run.budget += 1
      return 'dead'
    }
    if (type === 'accordion' && aliveChildren === 0) {
      run.error(path, 'accordion 没有任何可用面板，整个组件会被丢弃')
      run.budget += 1
      return 'dead'
    }
    if (type === 'tabs' && entry.defaultTab !== undefined) {
      if (!isFiniteNumber(entry.defaultTab)) {
        run.warn(`${path}.defaultTab`, `defaultTab 是${typeName(entry.defaultTab)}，需要数字下标，按 0 处理`)
      } else if (Math.round(entry.defaultTab) < 0 || Math.round(entry.defaultTab) >= aliveChildren) {
        run.warn(
          `${path}.defaultTab`,
          `defaultTab 是 ${entry.defaultTab}，超出面板范围，会被夹回 0–${aliveChildren - 1}`,
        )
      }
    }
    if (type === 'accordion') {
      checkBool(entry, 'multiple', path, run, '各面板独立展开（默认）', '同时只展开一个')
    }
  } else {
    if (type === 'section') {
      if (text(entry.title) === '') {
        run.error(`${path}.title`, `title 是${typeName(entry.title)}，为空，整个 section 会被丢弃`)
        run.budget += 1
        return 'dead'
      }
      checkOptionalText(entry, 'description', path, run)
      collectDeep(entry.title, `${path}.title`, run)
      collectDeep(entry.description, `${path}.description`, run)
    }
    if (type === 'row') {
      checkEnum(entry, 'gap', enums.GAP_SIZES, path, run)
      checkEnum(entry, 'align', enums.ROW_ALIGNS, path, run)
      checkBool(entry, 'wrap', path, run, '放不下时换行（默认）', '保持一行')
    }
    if (type === 'grid') {
      const { MIN_GRID_COLUMNS: min, MAX_GRID_COLUMNS: max } = limits
      if (entry.columns !== undefined && !isFiniteNumber(entry.columns)) {
        run.warn(`${path}.columns`, `columns 是${typeName(entry.columns)}，需要 ${min}–${max} 的数字，按 ${min} 处理`)
      } else if (isFiniteNumber(entry.columns) && (entry.columns < min || entry.columns > max)) {
        run.warn(`${path}.columns`, `columns 是 ${entry.columns}，会被夹到 ${min}–${max} 范围`)
      }
      checkEnum(entry, 'gap', enums.GAP_SIZES, path, run)
    }
    if (!Array.isArray(entry.components)) {
      run.error(`${path}.components`, `components 是${typeName(entry.components)}，需要数组，整个 ${type} 会被丢弃`)
      run.budget += 1
      return 'dead'
    }
    aliveChildren = walkChildList(entry.components, `${path}.components`, run, depth + 1)
  }
  if (aliveChildren === 0) {
    run.error(path, `${type} 里没有任何可渲染的子组件，整个容器会被丢弃`)
    run.budget += 1
    return 'dead'
  }
  return 'alive'
}

/** One budget notice per card, mirroring the parser's deduplicated notice. */
function warnBudget(run: LintRun, path: string): void {
  if (run.warnedBudget) return
  run.warnedBudget = true
  run.warn(path, `卡片组件总数超过 ${limits.MAX_COMPONENTS}，从这里往后（含兄弟子树）不会再渲染`)
}

/** Walk a child list in parse order; mirrors the parser's per-entry budget gate. */
function walkChildList(list: unknown[], label: string, run: LintRun, depth: number): number {
  let alive = 0
  for (let index = 0; index < list.length; index += 1) {
    const entry = list[index]
    if (entry === undefined) continue
    if (run.budget <= 0) {
      warnBudget(run, `${label}[${index}]`)
      break
    }
    const verdict = lintComponent(entry, `${label}[${index}]`, run, depth)
    if (verdict === 'alive' || verdict === 'lifted') alive += 1
  }
  return alive
}

/** Lint a card's top-level component list in parse order. */
export function lintComponentList(list: unknown[], path: string, run: LintRun): number {
  return walkChildList(list, path, run, 0)
}
