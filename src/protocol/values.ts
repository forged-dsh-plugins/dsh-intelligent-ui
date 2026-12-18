import { DIFF_KINDS, enumOf } from './enums.js'
import { MAX_TEXT } from './limits.js'
import type { DiffLineKind, GenUiComponent, StateValue } from './types.js'

export type ContainerType = Extract<
  GenUiComponent,
  { components: GenUiComponent[] } | { items: { components: GenUiComponent[] }[] }
>['type']

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isText(value: unknown): value is string | number {
  return typeof value === 'string' || isFiniteNumber(value)
}

export function text(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value.slice(0, MAX_TEXT)
  if (isFiniteNumber(value)) return String(value)
  return fallback
}

export function optionalText(value: unknown): string | undefined {
  const result = text(value, '')
  return result === '' ? undefined : result
}

export function objectOf(value: unknown): Record<string, unknown> | null {
  return isObject(value) ? value : null
}

/** The canonical card, a bare list, and a single component are all accepted. */
export function componentList(value: unknown): unknown[] | null {
  if (Array.isArray(value)) return value
  if (!isObject(value)) return null
  if (Array.isArray(value.components)) return value.components
  return typeof value.type === 'string' ? [value] : null
}

export function stateValue(value: unknown): StateValue | undefined {
  if (typeof value === 'string') return value.slice(0, MAX_TEXT)
  if (isFiniteNumber(value)) return value
  if (typeof value === 'boolean') return value
  return undefined
}

/**
 * Link whitelist for everything a card may render as clickable: http(s),
 * mailto and in-app paths. Anything else (javascript:, data:, vbscript:,
 * relative trickery) comes back undefined and the text stays plain.
 */
export function safeHref(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  if (trimmed === '') return undefined
  if (/^https?:\/\//i.test(trimmed) || /^mailto:/i.test(trimmed)) return trimmed
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) return trimmed
  return undefined
}

/** Column widths must be a plain length or percentage to reach the DOM. */
export const WIDTH_PATTERN = /^\d+(?:\.\d+)?(?:px|%)$/

/** Image sources: absolute http(s), or in-app paths. No data:, no protocol tricks. */
export function safeImageSrc(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  if (trimmed === '') return undefined
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (trimmed.startsWith('/') || trimmed.startsWith('./')) return trimmed
  return undefined
}

export const INTERP_PATTERN = /\{\{\s*([\w.-]+)\s*\}\}/g

/** Replace `{{key}}` with the current state value, leaving unknown keys literal. */
export function interpolate(template: string, state: Record<string, StateValue>): string {
  return template.replace(INTERP_PATTERN, (whole, key: string) => {
    if (!Object.hasOwn(state, key)) return whole
    const value = state[key]
    if (typeof value === 'boolean') return value ? '开' : '关'
    return String(value)
  })
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

export function sliderBounds(raw: Record<string, unknown>): { min: number; max: number } {
  return {
    min: isFiniteNumber(raw.min) ? raw.min : 0,
    max: isFiniteNumber(raw.max) ? raw.max : 100,
  }
}

export function progressMax(value: unknown): number {
  return isFiniteNumber(value) && value > 0 ? Math.max(1, value) : 100
}

export function diffLineKind(value: unknown): DiffLineKind | null {
  return value === 'context' ? 'ctx' : (enumOf(value, DIFF_KINDS) ?? null)
}

export function rangeOverlap(
  segments: readonly { offset: number; length: number; label: string }[],
): string | undefined {
  const sorted = [...segments].sort((a, b) => a.offset - b.offset)
  for (let index = 1; index < sorted.length; index += 1) {
    const previous = sorted[index - 1]
    const current = sorted[index]
    if (current === undefined || previous === undefined) continue
    if (current.offset < previous.offset + previous.length) {
      return `「${previous.label}」和「${current.label}」重叠`
    }
  }
  return undefined
}
