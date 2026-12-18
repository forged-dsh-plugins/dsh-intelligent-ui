import * as limits from '../../protocol/limits.js'
import * as enums from '../../protocol/enums.js'
import { MAX_SEND_CHARS } from '../../config/endpoints.js'
import { isFiniteNumber, isObject, isText, sliderBounds, text } from '../../protocol/values.js'
import { enumOf } from '../../protocol/enums.js'
import { type Unknown, type LintRun, typeName } from '../diagnostics.js'
import { checkOptionalText, checkTextLength, checkBool, itemsOf, checkItemFields } from './common.js'

function lintOptions(raw: Unknown, path: string, run: LintRun): number {
  const options = itemsOf(raw, 'options', limits.MAX_OPTIONS, path, run)
  let alive = 0
  options.forEach((entry, index) => {
    const optionPath = `${path}.options[${index}]`
    if (!isObject(entry)) {
      run.error(optionPath, `选项是${typeName(entry)}，需要 { value, label }，会被丢弃`)
      return
    }
    checkItemFields(entry, ['value', 'label'], '选项', optionPath, run)
    if (text(entry.value) === '') {
      run.error(`${optionPath}.value`, `value 是${typeName(entry.value)}，为空，这个选项会被丢弃`)
      return
    }
    if (entry.label === '') {
      run.error(`${optionPath}.label`, 'label 是空字符串，这个选项会被丢弃')
      return
    }
    if (entry.label !== undefined && !isText(entry.label)) {
      run.warn(`${optionPath}.label`, `label 是${typeName(entry.label)}，会被当成空并直接用 value 显示`)
    }
    alive += 1
  })
  return alive
}

export function lintSelect(raw: Unknown, path: string, run: LintRun, type: string): boolean {
  checkOptionalText(raw, 'label', path, run)
  const stateKeyAlive = checkStateKey(raw, path, type, run)
  const aliveOptions = lintOptions(raw, path, run)
  if (!stateKeyAlive || aliveOptions === 0) {
    run.error(path, `${type} ${!stateKeyAlive ? '缺少可用的 stateKey' : '没有任何可用选项'}，整个组件会被丢弃`)
    return false
  }
  return true
}

function checkStateKey(raw: Unknown, path: string, type: string, run: LintRun): boolean {
  const value = raw.stateKey
  if (text(value) === '') {
    run.error(`${path}.stateKey`, `stateKey 是${typeName(value)}，请为 ${type} 指定非空的状态键`, 'INVALID_STATE_KEY')
    return false
  }
  return true
}

export function lintSlider(raw: Unknown, path: string, run: LintRun): boolean {
  checkOptionalText(raw, 'label', path, run)
  const stateKeyAlive = checkStateKey(raw, path, 'slider', run)
  for (const field of ['min', 'max', 'step'] as const) {
    if (raw[field] !== undefined && !isFiniteNumber(raw[field])) {
      run.warn(`${path}.${field}`, `${field} 是${typeName(raw[field])}，不是数字，会按默认值处理`)
    }
  }
  const { min, max } = sliderBounds(raw)
  if (max <= min) {
    run.error(`${path}.max`, `slider 的 max（${max}）必须大于 min（${min}），请调整上下限`, 'INVALID_RANGE')
    return false
  }
  if (isFiniteNumber(raw.step) && raw.step <= 0) {
    run.warn(`${path}.step`, `step 是 ${raw.step}，必须大于 0，渲染时按 1 处理`)
  }
  return stateKeyAlive
}

export function lintCheckbox(raw: Unknown, path: string, run: LintRun): boolean {
  checkOptionalText(raw, 'label', path, run)
  const alive = checkStateKey(raw, path, 'checkbox', run)
  checkBool(raw, 'defaultChecked', path, run, '默认勾上', '默认不勾')
  return alive
}

export function lintInput(raw: Unknown, path: string, run: LintRun): boolean {
  checkOptionalText(raw, 'label', path, run)
  checkOptionalText(raw, 'placeholder', path, run)
  return checkStateKey(raw, path, 'input', run)
}

export function lintButton(raw: Unknown, path: string, run: LintRun): boolean {
  const labelEmpty = text(raw.label) === ''
  const textEmpty = text(raw.text) === ''
  if (labelEmpty || textEmpty) {
    const which = labelEmpty && textEmpty ? 'label 和 text 都' : labelEmpty ? 'label' : 'text'
    run.error(path, `${which}为空，整个 button 会被丢弃`)
    return false
  }
  if (raw.action !== undefined && enumOf(raw.action, enums.BUTTON_ACTIONS) === undefined) {
    run.error(`${path}.action`, `action 是${typeName(raw.action)}，只认 copy 和 send，其他值会被当成 send`)
  }
  if (raw.action === 'copy') {
    checkTextLength(raw.text, `${path}.text`, run)
  } else if (typeof raw.text === 'string' && raw.text.length > MAX_SEND_CHARS) {
    run.warn(`${path}.text`, `text 有 ${raw.text.length} 字符，send 的上限是 ${MAX_SEND_CHARS}，超出部分会被截断`)
  }
  return true
}
