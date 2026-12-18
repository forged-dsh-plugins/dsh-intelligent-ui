import * as limits from '../../protocol/limits.js'
import * as enums from '../../protocol/enums.js'
import { isFiniteNumber, isObject, isText, progressMax, text } from '../../protocol/values.js'
import { enumOf } from '../../protocol/enums.js'
import { compileFormula, errorText, isNumericLabel } from '../../protocol/formula.js'
import { type Unknown, type LintRun, typeName } from '../diagnostics.js'
import { checkEnum, checkOptionalText, checkTextLength, checkBool, itemsOf, checkItemFields } from './common.js'

export function lintChart(raw: Unknown, path: string, run: LintRun): boolean {
  checkOptionalText(raw, 'title', path, run)
  checkOptionalText(raw, 'unit', path, run)
  checkEnum(raw, 'kind', enums.CHART_KINDS, path, run)
  checkBool(raw, 'donut', path, run, '画成甜甜圈', '实心（默认）')
  checkBool(raw, 'values', path, run, '标出数值', '不标（默认）')
  const kind = enumOf(raw.kind, enums.CHART_KINDS) ?? 'line'

  if (!Array.isArray(raw.labels)) {
    run.error(`${path}.labels`, `labels 是${typeName(raw.labels)}，需要字符串数组，整个 chart 会被丢弃`)
    return false
  }
  if (raw.labels.length === 0) {
    run.error(`${path}.labels`, 'labels 是空数组，整个 chart 会被丢弃')
    return false
  }
  if (raw.labels.length > limits.MAX_CHART_LABELS) {
    run.warn(`${path}.labels`, `labels 有 ${raw.labels.length} 个，最多保留前 ${limits.MAX_CHART_LABELS} 个`)
  }
  const labelCount = Math.min(raw.labels.length, limits.MAX_CHART_LABELS)

  if (!Array.isArray(raw.series) || raw.series.length === 0) {
    run.error(`${path}.series`, `series 是${typeName(raw.series)}，需要 [{ name, values }] 数组，整个 chart 会被丢弃`)
    return false
  }
  if (raw.series.length > limits.MAX_CHART_SERIES) {
    run.warn(`${path}.series`, `series 有 ${raw.series.length} 个，最多保留前 ${limits.MAX_CHART_SERIES} 个`)
  }
  const strict = kind !== 'line' && kind !== 'bar' && kind !== 'pie'
  const labels = raw.labels
  if (kind === 'box' && raw.series.length !== 5) {
    run.error(`${path}.series`, '箱线图需要 5 个系列，依次是最小值、下四分位数、中位数、上四分位数、最大值')
  }
  if (kind === 'radar' && (labels.length < 3 || labels.length > 12)) {
    run.error(`${path}.labels`, '雷达图需要 3 到 12 个维度', 'INVALID_RANGE')
  }
  if (kind === 'histogram' && raw.series.length !== 1) {
    run.error(`${path}.series`, '直方图只接受一个频数系列，请先按等宽区间统计数量')
  }
  if (kind === 'scatter' || kind === 'histogram') {
    const decimal = String.raw`[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][+-]?\d+)?`
    const numeric = new RegExp(`^${decimal}$`)
    const interval = new RegExp(`^(${decimal})\\s*[-–—~至]\\s*(${decimal})$`)
    const halfOpen = new RegExp(`^\\[\\s*(${decimal})\\s*,\\s*(${decimal})\\s*\\)$`)
    let previousEnd: number | undefined
    let binWidth: number | undefined
    labels.slice(0, labelCount).forEach((label, index) => {
      const field = `${path}.labels[${index}]`
      const value = text(label).trim()
      if (kind === 'scatter') {
        if (!numeric.test(value) || !Number.isFinite(Number(value))) {
          run.error(field, '散点图的横坐标需要有限数字，例如 1.5 或 "-2"')
        }
        return
      }
      const match = interval.exec(value) ?? halfOpen.exec(value)
      const start = Number(match?.[1])
      const end = Number(match?.[2])
      const width = end - start
      if (!Number.isFinite(width) || width <= 0) {
        run.error(field, '直方图标签需要从小到大的区间，例如 "0-10" 或 "[0,10)"', 'INVALID_RANGE')
        return
      }
      binWidth ??= width
      if ((previousEnd !== undefined && start !== previousEnd) || Math.abs(width - binWidth) > binWidth * 1e-9) {
        run.error(field, '直方图的区间必须递增、连续且等宽，例如 ["0-10", "10-20"]', 'INVALID_RANGE')
      }
      previousEnd = end
    })
  }
  let previousBox: unknown[] | undefined
  let aliveSeries = 0
  raw.series.slice(0, limits.MAX_CHART_SERIES).forEach((entry, index) => {
    const seriesPath = `${path}.series[${index}]`
    if (!isObject(entry)) {
      run.error(seriesPath, `系列是${typeName(entry)}，需要 { name, values }，会被丢弃`)
      return
    }
    checkItemFields(entry, ['name', 'values', 'formula'], '系列', seriesPath, run)
    if (entry.formula !== undefined) {
      const field = `${seriesPath}.formula`
      if (entry.values !== undefined || !['line', 'bar', 'scatter'].includes(kind)) {
        run.error(field, '只有 line、bar 和 scatter 支持 formula，同一系列不能再写 values')
        return
      }
      try {
        const { names } = compileFormula(entry.formula)
        if (names.has('x') && labels.slice(0, labelCount).some(label => !isNumericLabel(text(label))))
          run.error(field, '公式里的 x 需要数字横轴，按下标计算请用 i')
        for (const key of names) if (key !== 'x' && key !== 'i') run.formulaRefs.push({ key, path: field })
        aliveSeries++
      } catch (error) {
        run.error(field, errorText(error))
      }
      return
    }
    if (!Array.isArray(entry.values) || entry.values.length === 0) {
      run.error(`${seriesPath}.values`, `values 是${typeName(entry.values)}，为空，这个系列会被丢弃`)
      return
    }
    aliveSeries += 1
    if (strict) {
      if (entry.values.length !== labels.length) {
        run.error(`${seriesPath}.values`, `${kind} 的每个系列都需要与 labels 等长，请提供 ${labels.length} 个数字`)
      }
      entry.values.slice(0, labelCount).forEach((value, column) => {
        const field = `${seriesPath}.values[${column}]`
        const previous = previousBox?.[column]
        if (!isFiniteNumber(value)) {
          run.error(field, '图表数据必须是有限数字')
        } else if (kind === 'histogram' && (value < 0 || !Number.isSafeInteger(value))) {
          run.error(field, '直方图的频数必须是非负安全整数', 'INVALID_RANGE')
        } else if (kind === 'radar' && value < 0) {
          run.error(field, '雷达图从零开始，各维度的值不能为负数', 'INVALID_RANGE')
        } else if (kind === 'box' && isFiniteNumber(previous) && value < previous) {
          run.error(field, '箱线图每列必须满足最小值 ≤ 下四分位数 ≤ 中位数 ≤ 上四分位数 ≤ 最大值', 'INVALID_RANGE')
        }
      })
      if (kind === 'box') previousBox = entry.values
    } else {
      const bad = entry.values.filter(v => !isFiniteNumber(v)).length
      if (bad > 0) run.warn(`${seriesPath}.values`, `有 ${bad} 个值不是数字，渲染时按 0 画`)
    }
    if (!strict && entry.values.length > labelCount) {
      run.warn(
        `${seriesPath}.values`,
        `values 有 ${entry.values.length} 个，超过 labels 的 ${labelCount} 个，多出的被丢弃`,
      )
    } else if (!strict && entry.values.length < labelCount) {
      run.warn(
        `${seriesPath}.values`,
        `values 只有 ${entry.values.length} 个，少于 labels 的 ${labelCount} 个，图例只画前面的`,
      )
    }
    if (entry.name !== undefined && !isText(entry.name)) {
      run.warn(`${seriesPath}.name`, `name 是${typeName(entry.name)}，会显示成“系列 ${index + 1}”`)
    }
  })
  if (aliveSeries === 0) {
    run.error(path, '没有任何可用系列，整个 chart 会被丢弃')
    return false
  }
  if (kind === 'pie' && aliveSeries > 1) {
    run.warn(path, '饼图只画第一个系列，多出的系列不显示。份额图请只写一个系列')
  }
  return true
}

export function lintProgress(raw: Unknown, path: string, run: LintRun): boolean {
  const hasLabel = text(raw.label) !== ''
  if (!hasLabel) run.error(`${path}.label`, 'label 为空，整个 progress 会被丢弃')
  checkTextLength(raw.label, `${path}.label`, run)
  checkOptionalText(raw, 'note', path, run)
  checkEnum(raw, 'tone', enums.CHIP_TONE, path, run)
  if (!isFiniteNumber(raw.value)) {
    run.error(`${path}.value`, `value 是${typeName(raw.value)}，必须是数字（字符串也不行），整个 progress 会被丢弃`)
    return false
  }
  const bound = progressMax(raw.max)
  if (raw.value < 0 || raw.value > bound) {
    run.warn(`${path}.value`, `value（${raw.value}）超出 0–${bound}，渲染时会被夹到边界`)
  }
  if (raw.max !== undefined && (!isFiniteNumber(raw.max) || raw.max <= 0)) {
    run.warn(`${path}.max`, `max 是${typeName(raw.max)}，必须大于 0，渲染时按 ${bound} 处理`)
  } else if (isFiniteNumber(raw.max) && raw.max !== bound) {
    run.warn(`${path}.max`, `max 小于 ${bound}，渲染时按 ${bound} 处理`)
  }
  return hasLabel
}

export function lintTags(raw: Unknown, path: string, run: LintRun): boolean {
  checkOptionalText(raw, 'title', path, run)
  const items = itemsOf(raw, 'items', limits.MAX_TAGS, path, run)
  let alive = 0
  items.forEach((entry, index) => {
    const itemPath = `${path}.items[${index}]`
    if (typeof entry === 'string') {
      if (entry === '') {
        run.warn(itemPath, '空字符串标签，会被丢弃')
        return
      }
      alive += 1
      return
    }
    if (!isObject(entry)) {
      run.error(itemPath, `标签是${typeName(entry)}，需要字符串或 { label, tone }，会被丢弃`)
      return
    }
    checkItemFields(entry, ['label', 'value', 'tone'], '标签', itemPath, run)
    if (text(entry.label, text(entry.value)) === '') {
      run.error(itemPath, 'label 为空（value 别名也为空），这个标签会被丢弃')
      return
    }
    checkEnum(entry, 'tone', enums.CHIP_TONE, itemPath, run)
    alive += 1
  })
  if (alive === 0 && items.length > 0) {
    run.error(path, 'tags 没有任何可用项，整个组件会被丢弃')
    return false
  }
  return items.length > 0
}

export function lintKv(raw: Unknown, path: string, run: LintRun): boolean {
  checkOptionalText(raw, 'title', path, run)
  const items = itemsOf(raw, 'items', limits.MAX_KV_ITEMS, path, run)
  let alive = 0
  items.forEach((entry, index) => {
    const itemPath = `${path}.items[${index}]`
    if (!isObject(entry)) {
      run.error(itemPath, `这一项是${typeName(entry)}，需要 { key, value }，会被丢弃`)
      return
    }
    checkItemFields(entry, ['key', 'label', 'value'], 'kv 项', itemPath, run)
    if (text(entry.key, text(entry.label)) === '') {
      run.error(itemPath, 'key 为空（label 别名也为空），这一项会被丢弃')
      return
    }
    if (text(entry.value) === '') {
      run.error(`${itemPath}.value`, `value 是${typeName(entry.value)}，为空，这一项会被丢弃`)
      return
    }
    alive += 1
  })
  if (alive === 0 && items.length > 0) {
    run.error(path, 'kv 没有任何可用项，整个组件会被丢弃')
    return false
  }
  return items.length > 0
}

export function lintSteps(raw: Unknown, path: string, run: LintRun): boolean {
  checkOptionalText(raw, 'title', path, run)
  const items = itemsOf(raw, 'items', limits.MAX_STEPS, path, run)
  let alive = 0
  items.forEach((entry, index) => {
    const itemPath = `${path}.items[${index}]`
    if (!isObject(entry)) {
      run.error(itemPath, `这一项是${typeName(entry)}，需要对象，会被丢弃`)
      return
    }
    checkItemFields(entry, ['label', 'title', 'state', 'note'], '步骤', itemPath, run)
    if (text(entry.label, text(entry.title)) === '') {
      run.error(itemPath, 'label 为空（title 别名也为空），这一步会被丢弃')
      return
    }
    checkEnum(entry, 'state', enums.STEP_STATE, itemPath, run)
    alive += 1
  })
  if (alive === 0 && items.length > 0) {
    run.error(path, 'steps 没有任何可用项，整个组件会被丢弃')
    return false
  }
  return items.length > 0
}

export function lintList(raw: Unknown, path: string, run: LintRun): boolean {
  checkOptionalText(raw, 'title', path, run)
  const items = itemsOf(raw, 'items', limits.MAX_LIST_ITEMS, path, run)
  let alive = 0
  items.forEach((entry, index) => {
    const itemPath = `${path}.items[${index}]`
    if (typeof entry === 'string') {
      if (entry === '') {
        run.warn(itemPath, '空字符串项，会被丢弃')
        return
      }
      alive += 1
      return
    }
    if (!isObject(entry)) {
      run.error(itemPath, `这一项是${typeName(entry)}，需要字符串或 { text, state, note }，会被丢弃`)
      return
    }
    checkItemFields(entry, ['text', 'label', 'state', 'note'], 'list 项', itemPath, run)
    if (text(entry.text, text(entry.label)) === '') {
      run.error(itemPath, 'text 为空（label 别名也为空），这一项会被丢弃')
      return
    }
    checkEnum(entry, 'state', enums.LIST_STATE, itemPath, run)
    alive += 1
  })
  if (alive === 0 && items.length > 0) {
    run.error(path, 'list 没有任何可用项，整个组件会被丢弃')
    return false
  }
  return items.length > 0
}

export function lintPlan(raw: Unknown, path: string, run: LintRun): boolean {
  for (const field of ['title', 'goal', 'deadline'] as const) {
    checkOptionalText(raw, field, path, run)
  }
  const items = itemsOf(raw, 'items', limits.MAX_PLAN_ITEMS, path, run)
  let alive = 0
  items.forEach((entry, index) => {
    const itemPath = `${path}.items[${index}]`
    if (!isObject(entry)) {
      run.error(itemPath, `阶段是${typeName(entry)}，需要对象，会被丢弃`)
      return
    }
    checkItemFields(
      entry,
      ['label', 'title', 'state', 'time', 'output', 'note', 'owner', 'tasks'],
      '阶段',
      itemPath,
      run,
    )
    if (text(entry.label, text(entry.title)) === '') {
      run.error(itemPath, 'label 为空（title 别名也为空），这个阶段会被丢弃')
      return
    }
    checkEnum(entry, 'state', enums.STEP_STATE, itemPath, run)
    if (entry.tasks !== undefined) {
      if (!Array.isArray(entry.tasks)) {
        run.warn(`${itemPath}.tasks`, `tasks 是${typeName(entry.tasks)}，需要数组，子任务不渲染`)
      } else {
        if (entry.tasks.length > limits.MAX_PLAN_TASKS)
          run.warn(`${itemPath}.tasks`, `tasks 有 ${entry.tasks.length} 条，最多保留 ${limits.MAX_PLAN_TASKS} 条`)
        entry.tasks.slice(0, limits.MAX_PLAN_TASKS).forEach((task, taskIndex) => {
          const taskPath = `${itemPath}.tasks[${taskIndex}]`
          if (typeof task === 'string') {
            return
          }
          if (!isObject(task)) {
            run.error(taskPath, `子任务是${typeName(task)}，需要字符串或 { text, state }，会被丢弃`)
            return
          }
          checkItemFields(task, ['text', 'label', 'state'], '子任务', taskPath, run)
          if (text(task.text, text(task.label)) === '') {
            run.error(taskPath, 'text 为空（label 别名也为空），这条子任务会被丢弃')
            return
          }
          checkEnum(task, 'state', enums.LIST_STATE, taskPath, run)
        })
      }
    }
    alive += 1
  })
  if (alive === 0 && items.length > 0) {
    run.error(path, 'plan 没有任何可用阶段，整个组件会被丢弃')
    return false
  }
  return items.length > 0
}
