import type { GenUiBlock, GenUiComponent, StateValue } from './types.js'
import { isObject } from './values.js'

type State = Record<string, StateValue>
type Lookup = (name: string) => number
type Evaluate = (lookup: Lookup) => number
type Formula = { names: Set<string>; evaluate: Evaluate }
type Chart = Extract<GenUiComponent, { type: 'chart' }>

// Only arithmetic and fixed-arity numeric functions. No property access, JS,
// assignment, loops, strings, or coercion of a user's input into source code.
const functions: Record<string, (...args: number[]) => number> = {
  abs: Math.abs,
  ceil: Math.ceil,
  floor: Math.floor,
  round: Math.round,
  sqrt: Math.sqrt,
  exp: Math.exp,
  log: Math.log,
  log10: Math.log10,
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  pow: Math.pow,
  min: (a, b) => Math.min(a, b),
  max: (a, b) => Math.max(a, b),
}
const operators: Record<string, (left: number, right: number) => number> = {
  '+': (a, b) => a + b,
  '-': (a, b) => a - b,
  '*': (a, b) => a * b,
  '/': (a, b) => a / b,
  '%': (a, b) => a % b,
  '^': (a, b) => a ** b,
}
const identifier = /^[A-Za-z_][A-Za-z_0-9]{0,63}$/
const decimal = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/
export function isNumericLabel(value: string): boolean {
  return decimal.test(value.trim()) && Number.isFinite(Number(value))
}
function finite(n: number): number {
  if (!Number.isFinite(n)) throw new Error('结果不是有限数，请检查除数和函数的取值范围')
  return n
}

export function compileFormula(source: unknown): Formula {
  if (typeof source !== 'string' || !source.trim() || source.length > 256) throw new Error('公式需要 1–256 个字符')
  const tokens = source.match(/(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z_]\w*|\S/g) ?? []
  if (tokens.length > 96) throw new Error('公式最多 96 个符号，请分成几项 computed')
  const names = new Set<string>()
  let at = 0
  function expect(token: string): void {
    if (tokens[at++] !== token) throw new Error(`公式需要 ${token}`)
  }
  function atom(): Evaluate {
    const token = tokens[at++] ?? ''
    if (token === '+' || token === '-') {
      const operand = expression(3)
      return lookup => (token === '-' ? -operand(lookup) : operand(lookup))
    }
    if (token === '(') {
      const inner = expression(0)
      expect(')')
      return inner
    }
    if (decimal.test(token)) {
      const n = finite(Number(token))
      return () => n
    }
    if (!identifier.test(token)) throw new Error(`公式第 ${at} 项需要数字、变量或左括号`)
    if (tokens[at] === '(') {
      const fn = functions[token]
      if (!Object.hasOwn(functions, token) || !fn) throw new Error(`不支持函数 ${token}`)
      at++
      const arg = expression(0)
      if (fn.length === 2) {
        expect(',')
        const second = expression(0)
        expect(')')
        return lookup => finite(fn(arg(lookup), second(lookup)))
      }
      expect(')')
      return lookup => finite(fn(arg(lookup)))
    }
    if (token === 'pi') return () => Math.PI
    names.add(token)
    return lookup => finite(lookup(token))
  }
  function expression(min: number): Evaluate {
    let current = atom()
    while (at < tokens.length) {
      const op = tokens[at] ?? ''
      const operation = operators[op]
      if (!Object.hasOwn(operators, op) || !operation) break
      const precedence = op === '^' ? 3 : op === '+' || op === '-' ? 1 : 2
      if (precedence < min) break
      at++
      const left = current
      const right = expression(precedence + (op === '^' ? 0 : 1))
      current = lookup => finite(operation(left(lookup), right(lookup)))
    }
    return current
  }
  const evaluate = expression(0)
  if (at !== tokens.length) throw new Error(`公式第 ${at + 1} 项多余或缺少运算符`)
  return { names, evaluate }
}

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : '公式无效'
}

/** Resolve forward references once. Never store executable closures in a card. */
export function orderComputed(raw: unknown, state: State): Record<string, string> {
  if (!isObject(raw) || Object.keys(raw).length > 24) throw new Error('computed 必须是对象，最多 24 项')
  const ordered: Record<string, string> = {}
  const sources = raw
  const visiting = new Set<string>()
  function visit(key: string): void {
    if (Object.hasOwn(ordered, key)) return
    if (
      !identifier.test(key) ||
      ['__proto__', 'prototype', 'constructor', 'pi'].includes(key) ||
      Object.hasOwn(state, key)
    )
      throw new Error(`计算结果名称 ${key.slice(0, 64)} 无效或与控件、初始值重复`)
    if (visiting.has(key)) throw new Error(`${key} 的计算存在循环引用`)
    visiting.add(key)
    const formula = sources[key]
    if (typeof formula !== 'string') throw new Error(`${key} 需要公式字符串`)
    for (const name of compileFormula(formula).names) {
      if (Object.hasOwn(sources, name)) visit(name)
      else if (!Object.hasOwn(state, name)) throw new Error(`${key} 引用了不存在的变量 ${name}`)
    }
    ordered[key] = formula
    visiting.delete(key)
  }
  Object.keys(raw).forEach(visit)
  return ordered
}

function readNumber(state: State, key: string): number {
  const value = state[key]
  if (Object.hasOwn(state, key)) {
    if (typeof value === 'number' || typeof value === 'boolean') return Number(value)
    if (typeof value === 'string' && decimal.test(value.trim())) return Number(value)
  }
  throw new Error(`${key} 需要数字`)
}

export function computeState(inputs: State, computed: GenUiBlock['computed']): { state: State; errors: string[] } {
  if (!computed) return { state: inputs, errors: [] }
  const state = { ...inputs }
  const errors: string[] = []
  for (const [key, source] of Object.entries(computed)) {
    try {
      state[key] = compileFormula(source).evaluate(name => readNumber(state, name))
    } catch (error) {
      state[key] = '—'
      errors.push(`${key}：${errorText(error)}`)
    }
  }
  return { state, errors }
}

export function computeChart(item: Chart, state: State): Chart {
  if (!item.series.some(line => line.formula !== undefined)) return item
  return {
    ...item,
    series: item.series.map(line => {
      if (line.formula === undefined) return line
      const { evaluate } = compileFormula(line.formula)
      const values = item.labels.map((label, i) =>
        evaluate(key => {
          if (key === 'i') return i
          if (key === 'x') {
            if (!isNumericLabel(label)) throw new Error('使用 x 时，横轴标签应为数字')
            return Number(label)
          }
          return readNumber(state, key)
        }),
      )
      return { name: line.name, values }
    }),
  }
}
