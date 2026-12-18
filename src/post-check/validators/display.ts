import * as limits from '../../protocol/limits.js'
import * as enums from '../../protocol/enums.js'
import { isFiniteNumber, isObject, text, WIDTH_PATTERN } from '../../protocol/values.js'
import { enumOf } from '../../protocol/enums.js'
import { type Unknown, type LintRun, typeName } from '../diagnostics.js'
import {
  checkEnum,
  checkOptionalText,
  checkTextLength,
  checkBool,
  checkHref,
  itemsOf,
  checkItemFields,
} from './common.js'

export function lintStat(raw: Unknown, path: string, run: LintRun): boolean {
  const labelEmpty = text(raw.label) === ''
  const valueEmpty = text(raw.value) === ''
  if (labelEmpty && raw.label !== undefined)
    run.warn(`${path}.label`, `label 是${typeName(raw.label)}，会被当成空字符串`)
  if (valueEmpty && raw.value !== undefined)
    run.warn(`${path}.value`, `value 是${typeName(raw.value)}，会被当成空字符串`)
  if (labelEmpty && valueEmpty) {
    run.error(path, 'label 和 value 都是空，整个 stat 会被丢弃')
    return false
  }
  checkOptionalText(raw, 'delta', path, run)
  checkOptionalText(raw, 'note', path, run)
  checkEnum(raw, 'tone', enums.STAT_TONE, path, run)
  const spark = raw.spark
  if (spark !== undefined) {
    if (!Array.isArray(spark)) {
      run.warn(`${path}.spark`, `spark 是${typeName(spark)}，需要数字数组，趋势线不会画`)
    } else {
      const points = spark.slice(0, limits.MAX_SPARK_POINTS)
      if (spark.length > points.length)
        run.warn(`${path}.spark`, `spark 有 ${spark.length} 个数，最多保留前 ${limits.MAX_SPARK_POINTS} 个`)
      if (points.length < limits.MIN_SPARK_POINTS)
        run.warn(`${path}.spark`, `spark 不到 ${limits.MIN_SPARK_POINTS} 个点，趋势线不会画`)
      const bad = points.filter(point => !isFiniteNumber(point)).length
      if (bad > 0) run.warn(`${path}.spark`, `spark 里有 ${bad} 个非数字，渲染时按 0 画`)
    }
  }
  return true
}

export function lintTable(raw: Unknown, path: string, run: LintRun): boolean {
  checkOptionalText(raw, 'title', path, run)
  checkOptionalText(raw, 'caption', path, run)
  checkBool(raw, 'sortable', path, run, '可排序（默认开）', '关闭排序')
  checkBool(raw, 'search', path, run, '开启搜索框', '不显示（默认）')

  const rawColumns = raw.columns
  if (!Array.isArray(rawColumns)) {
    run.error(`${path}.columns`, `columns 是${typeName(rawColumns)}，需要数组，整个 table 会被丢弃`)
    return false
  }
  if (rawColumns.length === 0) {
    run.error(`${path}.columns`, 'columns 是空数组，整个 table 会被丢弃')
    return false
  }
  if (rawColumns.length > limits.MAX_COLUMNS) {
    run.warn(
      `${path}.columns`,
      `columns 有 ${rawColumns.length} 列，最多保留前 ${limits.MAX_COLUMNS} 列，多出的列连同对应单元格一起丢失`,
    )
  }
  let validColumns = 0
  rawColumns.slice(0, limits.MAX_COLUMNS).forEach((column, index) => {
    const columnPath = `${path}.columns[${index}]`
    if (typeof column === 'string') {
      if (column === '') {
        run.error(columnPath, '空字符串列名，这一列会被丢弃，后面的单元格会整体左移错位')
        return
      }
      validColumns += 1
      return
    }
    if (!isObject(column)) {
      run.error(
        columnPath,
        `${typeName(column)} 不是合法的列（字符串或 { label, align, width, mono }），这一列会被丢弃`,
      )
      return
    }
    checkItemFields(column, ['label', 'title', 'align', 'width', 'mono'], '列', columnPath, run)
    if (text(column.label, text(column.title)) === '') {
      run.error(columnPath, 'label 为空（title 别名也为空），这一列会被丢弃，后面的单元格会整体左移错位')
      return
    }
    validColumns += 1
    checkEnum(column, 'align', enums.COLUMN_ALIGN, columnPath, run)
    if (column.width !== undefined && (typeof column.width !== 'string' || !WIDTH_PATTERN.test(column.width.trim()))) {
      run.warn(`${columnPath}.width`, `width 是${typeName(column.width)}，只接受 "120px" 或 "28%" 这样的写法，否则忽略`)
    }
  })
  if (validColumns === 0) {
    run.error(path, '没有任何可用列，整个 table 会被丢弃')
    return false
  }

  const rawRows = raw.rows
  if (!Array.isArray(rawRows)) {
    run.error(`${path}.rows`, `rows 是${typeName(rawRows)}，需要二维数组`)
    return false
  }
  if (rawRows.length > limits.MAX_ROWS) {
    run.warn(`${path}.rows`, `rows 有 ${rawRows.length} 行，最多保留前 ${limits.MAX_ROWS} 行`)
  }
  rawRows.slice(0, limits.MAX_ROWS).forEach((row, index) => {
    const rowPath = `${path}.rows[${index}]`
    if (!Array.isArray(row)) {
      run.error(rowPath, `这一行是${typeName(row)}，需要数组，整行会被丢弃`)
      return
    }
    if (row.length > validColumns) {
      run.warn(rowPath, `这一行有 ${row.length} 个单元格，超过列数 ${validColumns}，多出的会被丢弃`)
    }
    row.slice(0, validColumns).forEach((cell, cellIndex) => {
      const cellPath = `${rowPath}[${cellIndex}]`
      if (typeof cell === 'string' || typeof cell === 'number') {
        return
      }
      if (!isObject(cell)) {
        run.warn(cellPath, `单元格是${typeName(cell)}，会渲染成空`)
        return
      }
      checkItemFields(cell, ['text', 'value', 'tone', 'code', 'href', 'align'], '单元格', cellPath, run)
      if (text(cell.text, text(cell.value)) === '') {
        run.warn(cellPath, 'text 为空（value 别名也为空），单元格渲染成空')
      }
      checkEnum(cell, 'tone', enums.CHIP_TONE, cellPath, run)
      checkEnum(cell, 'align', enums.COLUMN_ALIGN, cellPath, run)
      checkHref(cell, 'href', cellPath, run)
    })
  })
  return true
}

export function lintTimeline(raw: Unknown, path: string, run: LintRun): boolean {
  const items = itemsOf(raw, 'items', limits.MAX_TIMELINE, path, run)
  let alive = 0
  items.forEach((entry, index) => {
    const itemPath = `${path}.items[${index}]`
    if (!isObject(entry)) {
      run.error(itemPath, `这一项是${typeName(entry)}，需要对象，会被丢弃`)
      return
    }
    checkItemFields(entry, ['title', 'time', 'description', 'tone'], 'timeline 项', itemPath, run)
    if (text(entry.title) === '') {
      run.error(`${itemPath}.title`, `title 是${typeName(entry.title)}，为空，这一项会被丢弃`)
      return
    }
    checkEnum(entry, 'tone', enums.TIMELINE_TONE, itemPath, run)
    alive += 1
  })
  if (alive === 0 && items.length > 0) {
    run.error(path, 'timeline 没有任何可用项，整个组件会被丢弃')
    return false
  }
  return items.length > 0
}

export function lintCallout(raw: Unknown, path: string, run: LintRun): boolean {
  checkOptionalText(raw, 'title', path, run)
  if (text(raw.text) === '') {
    run.error(`${path}.text`, `text 是${typeName(raw.text)}，为空，整个 callout 会被丢弃`)
    return false
  }
  checkTextLength(raw.text, `${path}.text`, run)
  checkEnum(raw, 'tone', enums.CALLOUT_TONE, path, run)
  return true
}

export function lintMarkdown(raw: Unknown, path: string, run: LintRun): boolean {
  if (text(raw.text) === '') {
    run.error(`${path}.text`, `text 是${typeName(raw.text)}，为空，整个 markdown 会被丢弃`)
    return false
  }
  checkTextLength(raw.text, `${path}.text`, run)
  if (raw.variant !== undefined && enumOf(raw.variant, enums.MARKDOWN_VARIANTS) === undefined) {
    run.warn(`${path}.variant`, `variant 是${typeName(raw.variant)}，只接受 "compact"，否则按 normal 渲染`)
  }
  return true
}
