export const USAGE_MODES = ['active', 'moderate', 'off'] as const
export type UsageMode = (typeof USAGE_MODES)[number]
export const DEFAULT_USAGE_MODE: UsageMode = 'active'

export function isUsageMode(value: unknown): value is UsageMode {
  return USAGE_MODES.some(mode => mode === value)
}

/** Readers tolerate extra fields. The PUT handler rejects them before writing. */
export function isUsageSettings(value: unknown): value is { mode: UsageMode } {
  return typeof value === 'object' && value !== null && 'mode' in value && isUsageMode(value.mode)
}
